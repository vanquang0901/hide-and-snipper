import type { Surface } from "../core/types";

/**
 * Va chạm tĩnh của bản đồ: hộp xoay quanh trục Y hoặc trụ đứng, có khoảng cao [y0, y1].
 * Thuần logic (không đụng tới three.js) nên dùng chung cho di chuyển, đặt phân thân,
 * tầm nhìn của AI và đường đạn.
 */
export interface Collider {
  id: number;
  shape: "box" | "cyl";
  x: number;
  z: number;
  hx: number;
  hz: number;
  r: number;
  rot: number;
  cos: number;
  sin: number;
  y0: number;
  y1: number;
  /** Chặn di chuyển. */
  solid: boolean;
  /** Chặn tầm nhìn và đạn. */
  vision: boolean;
  surface: Surface | null;
  propId: number;
}

export interface RayHit {
  t: number;
  collider: Collider;
}

export interface SurfaceProbe {
  surface: Surface;
  dist: number;
  collider: Collider | null;
}

/** Khoảng cách ngang từ điểm tới mép collider (0 nếu nằm trong). */
export function distToCollider(c: Collider, x: number, z: number) {
  const dx = x - c.x;
  const dz = z - c.z;
  if (c.shape === "cyl") return Math.max(0, Math.sqrt(dx * dx + dz * dz) - c.r);
  const lx = Math.abs(dx * c.cos - dz * c.sin) - c.hx;
  const lz = Math.abs(dx * c.sin + dz * c.cos) - c.hz;
  const ox = Math.max(lx, 0);
  const oz = Math.max(lz, 0);
  return Math.sqrt(ox * ox + oz * oz);
}

export function containsXZ(c: Collider, x: number, z: number, inflate = 0) {
  const dx = x - c.x;
  const dz = z - c.z;
  if (c.shape === "cyl") {
    const r = c.r + inflate;
    return dx * dx + dz * dz <= r * r;
  }
  const lx = dx * c.cos - dz * c.sin;
  const lz = dx * c.sin + dz * c.cos;
  return Math.abs(lx) <= c.hx + inflate && Math.abs(lz) <= c.hz + inflate;
}

const _push = { x: 0, z: 0 };

/** Đẩy một hình tròn bán kính `radius` ra khỏi collider. Trả về null nếu không chạm. */
export function pushOut(c: Collider, x: number, z: number, radius: number): { x: number; z: number } | null {
  const dx = x - c.x;
  const dz = z - c.z;
  if (c.shape === "cyl") {
    const d = Math.sqrt(dx * dx + dz * dz);
    const min = c.r + radius;
    if (d >= min) return null;
    if (d < 1e-5) {
      _push.x = x + min;
      _push.z = z;
      return _push;
    }
    _push.x = c.x + (dx / d) * min;
    _push.z = c.z + (dz / d) * min;
    return _push;
  }
  const lx = dx * c.cos - dz * c.sin;
  const lz = dx * c.sin + dz * c.cos;
  const cx = Math.max(-c.hx, Math.min(c.hx, lx));
  const cz = Math.max(-c.hz, Math.min(c.hz, lz));
  let nx = lx - cx;
  let nz = lz - cz;
  const d2 = nx * nx + nz * nz;
  let outX: number;
  let outZ: number;
  if (d2 > 1e-10) {
    if (d2 >= radius * radius) return null;
    const d = Math.sqrt(d2);
    nx /= d;
    nz /= d;
    outX = cx + nx * radius;
    outZ = cz + nz * radius;
  } else {
    // Tâm nằm trong hộp: đẩy theo trục gần mép nhất.
    const px = c.hx - Math.abs(lx);
    const pz = c.hz - Math.abs(lz);
    if (px < pz) {
      outX = (lx >= 0 ? 1 : -1) * (c.hx + radius);
      outZ = lz;
    } else {
      outX = lx;
      outZ = (lz >= 0 ? 1 : -1) * (c.hz + radius);
    }
  }
  _push.x = c.x + outX * c.cos + outZ * c.sin;
  _push.z = c.z - outX * c.sin + outZ * c.cos;
  return _push;
}

/** Giao tia với collider. Trả về t (>=0) hoặc -1. Hướng tia không cần chuẩn hoá. */
export function rayCollider(
  c: Collider,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxT: number,
) {
  if (c.shape === "box") {
    const px = ox - c.x;
    const pz = oz - c.z;
    const lox = px * c.cos - pz * c.sin;
    const loz = px * c.sin + pz * c.cos;
    const ldx = dx * c.cos - dz * c.sin;
    const ldz = dx * c.sin + dz * c.cos;
    let t0 = 0;
    let t1 = maxT;
    // x
    if (Math.abs(ldx) < 1e-9) {
      if (lox < -c.hx || lox > c.hx) return -1;
    } else {
      let a = (-c.hx - lox) / ldx;
      let b = (c.hx - lox) / ldx;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
    // y
    if (Math.abs(dy) < 1e-9) {
      if (oy < c.y0 || oy > c.y1) return -1;
    } else {
      let a = (c.y0 - oy) / dy;
      let b = (c.y1 - oy) / dy;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
    // z
    if (Math.abs(ldz) < 1e-9) {
      if (loz < -c.hz || loz > c.hz) return -1;
    } else {
      let a = (-c.hz - loz) / ldz;
      let b = (c.hz - loz) / ldz;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
    return t0;
  }
  // Trụ đứng: mặt bên rồi tới nắp trên.
  const px = ox - c.x;
  const pz = oz - c.z;
  const a = dx * dx + dz * dz;
  let best = -1;
  if (a > 1e-9) {
    const b = 2 * (px * dx + pz * dz);
    const cc = px * px + pz * pz - c.r * c.r;
    const disc = b * b - 4 * a * cc;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      const t = (-b - sq) / (2 * a);
      if (t >= 0 && t <= maxT) {
        const y = oy + dy * t;
        if (y >= c.y0 && y <= c.y1) best = t;
      }
    }
  }
  if (Math.abs(dy) > 1e-9) {
    const capY = dy < 0 ? c.y1 : c.y0;
    const t = (capY - oy) / dy;
    if (t >= 0 && t <= maxT && (best < 0 || t < best)) {
      const hx = px + dx * t;
      const hz = pz + dz * t;
      if (hx * hx + hz * hz <= c.r * c.r) best = t;
    }
  }
  return best;
}

export class ColliderWorld {
  readonly list: Collider[] = [];
  private grid = new Map<number, Collider[]>();
  private readonly cell = 4;
  private nextId = 1;

  addBox(
    x: number,
    z: number,
    hx: number,
    hz: number,
    rot: number,
    y0: number,
    y1: number,
    surface: Surface | null,
    propId: number,
    solid = true,
    vision = true,
  ) {
    const c: Collider = {
      id: this.nextId++,
      shape: "box",
      x,
      z,
      hx,
      hz,
      r: Math.sqrt(hx * hx + hz * hz),
      rot,
      cos: Math.cos(rot),
      sin: Math.sin(rot),
      y0,
      y1,
      solid,
      vision,
      surface,
      propId,
    };
    this.list.push(c);
    return c;
  }

  addCyl(
    x: number,
    z: number,
    r: number,
    y0: number,
    y1: number,
    surface: Surface | null,
    propId: number,
    solid = true,
    vision = true,
  ) {
    const c: Collider = {
      id: this.nextId++,
      shape: "cyl",
      x,
      z,
      hx: r,
      hz: r,
      r,
      rot: 0,
      cos: 1,
      sin: 0,
      y0,
      y1,
      solid,
      vision,
      surface,
      propId,
    };
    this.list.push(c);
    return c;
  }

  private key(cx: number, cz: number) {
    return (cx + 512) * 2048 + (cz + 512);
  }

  /** Gọi một lần sau khi thêm xong collider. */
  build() {
    this.grid.clear();
    for (const c of this.list) {
      const x0 = Math.floor((c.x - c.r) / this.cell);
      const x1 = Math.floor((c.x + c.r) / this.cell);
      const z0 = Math.floor((c.z - c.r) / this.cell);
      const z1 = Math.floor((c.z + c.r) / this.cell);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = this.key(cx, cz);
          let bucket = this.grid.get(k);
          if (!bucket) this.grid.set(k, (bucket = []));
          bucket.push(c);
        }
      }
    }
  }

  /** Collider có thể chạm vào vòng tròn (x, z, radius). Kết quả ghi vào `out`. */
  query(x: number, z: number, radius: number, out: Collider[]) {
    out.length = 0;
    if (!this.grid.size) {
      // Chưa build lưới (đang dựng bản đồ): duyệt toàn bộ.
      for (const c of this.list) {
        if (Math.abs(c.x - x) <= c.r + radius && Math.abs(c.z - z) <= c.r + radius) out.push(c);
      }
      return out;
    }
    const x0 = Math.floor((x - radius) / this.cell);
    const x1 = Math.floor((x + radius) / this.cell);
    const z0 = Math.floor((z - radius) / this.cell);
    const z1 = Math.floor((z + radius) / this.cell);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const bucket = this.grid.get(this.key(cx, cz));
        if (!bucket) continue;
        for (const c of bucket) if (!out.includes(c)) out.push(c);
      }
    }
    return out;
  }

  /** Tia gần nhất chạm collider chặn tầm nhìn. */
  raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
  ): RayHit | null {
    let best: RayHit | null = null;
    let bestT = maxT;
    for (const c of this.list) {
      if (!c.vision) continue;
      const t = rayCollider(c, ox, oy, oz, dx, dy, dz, bestT);
      if (t >= 0 && t < bestT) {
        bestT = t;
        best = { t, collider: c };
      }
    }
    return best;
  }

  /** Có đường nhìn thẳng giữa hai điểm không. */
  lineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    for (const c of this.list) {
      if (!c.vision) continue;
      const t = rayCollider(c, ax, ay, az, dx, dy, dz, 0.985);
      if (t >= 0 && t < 0.985) return false;
    }
    return true;
  }

  private scratch: Collider[] = [];

  /** Bề mặt vật thể gần nhất trong tầm `range` (chỉ xét vật đủ cao để nấp cạnh). */
  nearestSurface(x: number, z: number, range: number): SurfaceProbe | null {
    let best: SurfaceProbe | null = null;
    for (const c of this.query(x, z, range + 0.5, this.scratch)) {
      if (!c.surface) continue;
      const d = distToCollider(c, x, z);
      if (d > range) continue;
      if (!best || d < best.dist) best = { surface: c.surface, dist: d, collider: c };
    }
    return best;
  }
}
