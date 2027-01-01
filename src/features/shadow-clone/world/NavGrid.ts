import type { Rng } from "../core/math";
import type { Vec2 } from "../core/types";
import { distToCollider, type ColliderWorld } from "./Colliders";

/**
 * Lưới đi lại 2D của bản đồ. Dùng để: kiểm tra vị trí đặt phân thân, tìm đường cho AI
 * và phân thân, và biết vùng nào tới được từ điểm xuất phát.
 */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly blocked: Uint8Array;
  readonly reachable: Uint8Array;
  private readonly minX: number;
  private readonly minZ: number;
  private reachableCells: number[] = [];

  // Bộ nhớ dùng lại cho A*.
  private g: Float32Array;
  private f: Float32Array;
  private parent: Int32Array;
  private state: Uint8Array;
  private heap: number[] = [];

  constructor(
    readonly hx: number,
    readonly hz: number,
    readonly cell: number,
  ) {
    this.cols = Math.ceil((hx * 2) / cell);
    this.rows = Math.ceil((hz * 2) / cell);
    this.minX = -hx;
    this.minZ = -hz;
    const n = this.cols * this.rows;
    this.blocked = new Uint8Array(n);
    this.reachable = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.f = new Float32Array(n);
    this.parent = new Int32Array(n);
    this.state = new Uint8Array(n);
  }

  build(colliders: ColliderWorld, agentRadius: number, stepHeight: number, spawn: Vec2) {
    this.blocked.fill(0);
    for (const c of colliders.list) {
      if (!c.solid) continue;
      if (c.y1 <= stepHeight || c.y0 >= 1.2) continue;
      const reach = c.r + agentRadius + this.cell;
      const c0 = Math.max(0, this.col(c.x - reach));
      const c1 = Math.min(this.cols - 1, this.col(c.x + reach));
      const r0 = Math.max(0, this.row(c.z - reach));
      const r1 = Math.min(this.rows - 1, this.row(c.z + reach));
      for (let r = r0; r <= r1; r++) {
        for (let q = c0; q <= c1; q++) {
          if (distToCollider(c, this.cx(q), this.cz(r)) < agentRadius) {
            this.blocked[r * this.cols + q] = 1;
          }
        }
      }
    }
    // Viền ngoài cùng luôn bị chặn để nhân vật không áp sát mép bản đồ.
    for (let q = 0; q < this.cols; q++) {
      this.blocked[q] = 1;
      this.blocked[(this.rows - 1) * this.cols + q] = 1;
    }
    for (let r = 0; r < this.rows; r++) {
      this.blocked[r * this.cols] = 1;
      this.blocked[r * this.cols + this.cols - 1] = 1;
    }
    this.flood(spawn);
  }

  private flood(spawn: Vec2) {
    this.reachable.fill(0);
    this.reachableCells = [];
    let start = this.index(spawn.x, spawn.z);
    if (start < 0 || this.blocked[start]) start = this.nearestFree(spawn.x, spawn.z);
    if (start < 0) return;
    const stack = [start];
    this.reachable[start] = 1;
    while (stack.length) {
      const i = stack.pop() as number;
      this.reachableCells.push(i);
      const q = i % this.cols;
      const r = (i - q) / this.cols;
      if (q > 0) this.visit(i - 1, stack);
      if (q < this.cols - 1) this.visit(i + 1, stack);
      if (r > 0) this.visit(i - this.cols, stack);
      if (r < this.rows - 1) this.visit(i + this.cols, stack);
    }
  }

  private visit(i: number, stack: number[]) {
    if (this.blocked[i] || this.reachable[i]) return;
    this.reachable[i] = 1;
    stack.push(i);
  }

  private nearestFree(x: number, z: number) {
    const q0 = this.col(x);
    const r0 = this.row(z);
    for (let d = 1; d < 40; d++) {
      for (let r = r0 - d; r <= r0 + d; r++) {
        for (let q = q0 - d; q <= q0 + d; q++) {
          if (q < 0 || r < 0 || q >= this.cols || r >= this.rows) continue;
          const i = r * this.cols + q;
          if (!this.blocked[i]) return i;
        }
      }
    }
    return -1;
  }

  col(x: number) {
    return Math.floor((x - this.minX) / this.cell);
  }
  row(z: number) {
    return Math.floor((z - this.minZ) / this.cell);
  }
  cx(q: number) {
    return this.minX + (q + 0.5) * this.cell;
  }
  cz(r: number) {
    return this.minZ + (r + 0.5) * this.cell;
  }

  index(x: number, z: number) {
    const q = this.col(x);
    const r = this.row(z);
    if (q < 0 || r < 0 || q >= this.cols || r >= this.rows) return -1;
    return r * this.cols + q;
  }

  isWalkable(x: number, z: number) {
    const i = this.index(x, z);
    return i >= 0 && !this.blocked[i];
  }

  isReachable(x: number, z: number) {
    const i = this.index(x, z);
    return i >= 0 && this.reachable[i] === 1;
  }

  get reachableCount() {
    return this.reachableCells.length;
  }

  /** Điểm ngẫu nhiên tới được; nếu có `near` thì chỉ lấy trong bán kính đó. */
  randomReachable(rng: Rng, near?: { x: number; z: number; r: number; minR?: number }): Vec2 | null {
    if (!this.reachableCells.length) return null;
    for (let tries = 0; tries < 60; tries++) {
      let i: number;
      if (near) {
        const ang = rng.range(0, Math.PI * 2);
        const rad = rng.range(near.minR ?? 0, near.r);
        i = this.index(near.x + Math.cos(ang) * rad, near.z + Math.sin(ang) * rad);
        if (i < 0 || !this.reachable[i]) continue;
      } else {
        i = this.reachableCells[Math.floor(rng.next() * this.reachableCells.length)];
      }
      const q = i % this.cols;
      return { x: this.cx(q), z: this.cz((i - q) / this.cols) };
    }
    return null;
  }

  /** Đoạn thẳng có đi qua ô bị chặn không (lấy mẫu dày hơn kích thước ô). */
  lineClear(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(d / (this.cell * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (!this.isWalkable(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  /** A* 8 hướng, không cắt góc; kết quả đã được rút gọn bằng kiểm tra đường thẳng. */
  findPath(ax: number, az: number, bx: number, bz: number): Vec2[] | null {
    let start = this.index(ax, az);
    let goal = this.index(bx, bz);
    if (start < 0 || goal < 0) return null;
    if (this.blocked[start]) start = this.nearestFree(ax, az);
    if (this.blocked[goal]) goal = this.nearestFree(bx, bz);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: bx, z: bz }];

    const cols = this.cols;
    const gq = goal % cols;
    const gr = (goal - gq) / cols;
    this.state.fill(0);
    this.heap.length = 0;
    this.g[start] = 0;
    this.f[start] = 0;
    this.parent[start] = -1;
    this.state[start] = 1;
    this.heapPush(start);
    let expanded = 0;

    while (this.heap.length) {
      const cur = this.heapPop();
      if (cur === goal) break;
      if (this.state[cur] === 2) continue;
      this.state[cur] = 2;
      if (++expanded > 24000) return null;
      const q = cur % cols;
      const r = (cur - q) / cols;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dq = -1; dq <= 1; dq++) {
          if (!dr && !dq) continue;
          const nq = q + dq;
          const nr = r + dr;
          if (nq < 0 || nr < 0 || nq >= cols || nr >= this.rows) continue;
          const ni = nr * cols + nq;
          if (this.blocked[ni] || this.state[ni] === 2) continue;
          if (dr && dq && (this.blocked[r * cols + nq] || this.blocked[nr * cols + q])) continue;
          const ng = this.g[cur] + (dr && dq ? 1.4142 : 1);
          if (this.state[ni] === 1 && ng >= this.g[ni]) continue;
          this.g[ni] = ng;
          const hx = Math.abs(nq - gq);
          const hz = Math.abs(nr - gr);
          this.f[ni] = ng + Math.max(hx, hz) + 0.4142 * Math.min(hx, hz);
          this.parent[ni] = cur;
          this.state[ni] = 1;
          this.heapPush(ni);
        }
      }
    }
    if (this.state[goal] === 0) return null;

    const raw: Vec2[] = [];
    for (let i = goal; i !== -1; i = this.parent[i]) {
      const q = i % cols;
      raw.push({ x: this.cx(q), z: this.cz((i - q) / cols) });
      if (raw.length > 4000) break;
    }
    raw.reverse();
    raw[raw.length - 1] = this.isWalkable(bx, bz) ? { x: bx, z: bz } : raw[raw.length - 1];

    // Rút gọn: bỏ các điểm trung gian khi có thể đi thẳng.
    const out: Vec2[] = [];
    let anchor = { x: ax, z: az };
    let i = 0;
    while (i < raw.length) {
      let j = raw.length - 1;
      while (j > i && !this.lineClear(anchor.x, anchor.z, raw[j].x, raw[j].z)) j--;
      out.push(raw[j]);
      anchor = raw[j];
      i = j + 1;
    }
    return out;
  }

  private heapPush(i: number) {
    const h = this.heap;
    h.push(i);
    let k = h.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (this.f[h[p]] <= this.f[h[k]]) break;
      [h[p], h[k]] = [h[k], h[p]];
      k = p;
    }
  }

  private heapPop() {
    const h = this.heap;
    const top = h[0];
    const last = h.pop() as number;
    if (h.length) {
      h[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < h.length && this.f[h[l]] < this.f[h[m]]) m = l;
        if (r < h.length && this.f[h[r]] < this.f[h[m]]) m = r;
        if (m === k) break;
        [h[m], h[k]] = [h[k], h[m]];
        k = m;
      }
    }
    return top;
  }
}
