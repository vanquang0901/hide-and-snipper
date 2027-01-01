import * as THREE from "three";

/**
 * Lớp sơn vẽ tay trên nhân vật. Màu được lưu trong một khối 3D nhỏ bao quanh nhân vật ở
 * *dáng nghỉ* (toạ độ gốc của mô hình), nên nét vẽ bám theo từng bộ phận khi nhân vật cử động.
 * Mỗi ô lưu màu sRGB đã nhân sẵn alpha để nội suy giữa các ô không bị viền đen.
 */
export const PAINT_MIN = [-0.68, -0.06, -0.7] as const;
export const PAINT_SIZE = [1.36, 1.68, 1.36] as const;
export const PAINT_RES = [60, 76, 60] as const;

const [NX, NY, NZ] = PAINT_RES;
const CELL = [PAINT_SIZE[0] / NX, PAINT_SIZE[1] / NY, PAINT_SIZE[2] / NZ] as const;
const MAX_UNDO = 8;

export interface PaintColor {
  hex: number;
  /** Tỉ trọng trong phần đã sơn (0..1). */
  weight: number;
}

export interface PaintStats {
  /** Phần bề mặt cơ thể đã được sơn (0..1). */
  coverage: number;
  /** Những màu chiếm nhiều diện tích nhất. */
  colors: PaintColor[];
}

let empty: THREE.Data3DTexture | null = null;

/** Kết cấu rỗng dùng cho nhân vật chưa có nét vẽ nào. */
export function emptyPaintTexture() {
  if (!empty) {
    empty = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
    empty.format = THREE.RGBAFormat;
    empty.type = THREE.UnsignedByteType;
    empty.needsUpdate = true;
  }
  return empty;
}

export function disposePaintShared() {
  empty?.dispose();
  empty = null;
}

/** Chỉ số ô chứa một điểm ở dáng nghỉ; -1 nếu nằm ngoài khối. */
export function paintVoxel(x: number, y: number, z: number) {
  const ix = Math.floor((x - PAINT_MIN[0]) / CELL[0]);
  const iy = Math.floor((y - PAINT_MIN[1]) / CELL[1]);
  const iz = Math.floor((z - PAINT_MIN[2]) / CELL[2]);
  if (ix < 0 || iy < 0 || iz < 0 || ix >= NX || iy >= NY || iz >= NZ) return -1;
  return ix + NX * (iy + NY * iz);
}

export class PaintLayer {
  readonly data: Uint8Array;
  readonly texture: THREE.Data3DTexture;
  /** Tăng mỗi lần nội dung đổi, để bên ngoài biết khi nào cần tính lại thống kê. */
  version = 0;
  private undo: Uint8Array[] = [];
  private statsVersion = -1;
  private cached: PaintStats = { coverage: 0, colors: [] };

  constructor(source?: PaintLayer) {
    this.data = source ? source.data.slice() : new Uint8Array(NX * NY * NZ * 4);
    const t = new THREE.Data3DTexture(this.data, NX, NY, NZ);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    this.texture = t;
    if (source) this.version = 1;
  }

  private touch() {
    this.version++;
    this.texture.needsUpdate = true;
  }

  /** Ghi nhớ trạng thái hiện tại để hoàn tác (gọi khi bắt đầu một nét vẽ). */
  checkpoint() {
    this.undo.push(this.data.slice());
    if (this.undo.length > MAX_UNDO) this.undo.shift();
  }

  get canUndo() {
    return this.undo.length > 0;
  }

  undoLast() {
    const prev = this.undo.pop();
    if (!prev) return false;
    this.data.set(prev);
    this.touch();
    return true;
  }

  /**
   * Chấm một nét cọ hình cầu tại điểm (x, y, z) ở dáng nghỉ.
   * @param hex màu sRGB; null = tẩy
   * @param radius bán kính cọ (m)
   */
  stamp(x: number, y: number, z: number, radius: number, hex: number | null, strength = 1) {
    const d = this.data;
    const r = Math.max(radius, CELL[0] * 1.2);
    const x0 = Math.max(0, Math.floor((x - r - PAINT_MIN[0]) / CELL[0]));
    const x1 = Math.min(NX - 1, Math.floor((x + r - PAINT_MIN[0]) / CELL[0]));
    const y0 = Math.max(0, Math.floor((y - r - PAINT_MIN[1]) / CELL[1]));
    const y1 = Math.min(NY - 1, Math.floor((y + r - PAINT_MIN[1]) / CELL[1]));
    const z0 = Math.max(0, Math.floor((z - r - PAINT_MIN[2]) / CELL[2]));
    const z1 = Math.min(NZ - 1, Math.floor((z + r - PAINT_MIN[2]) / CELL[2]));
    if (x0 > x1 || y0 > y1 || z0 > z1) return;
    const cr = hex === null ? 0 : (hex >> 16) & 255;
    const cg = hex === null ? 0 : (hex >> 8) & 255;
    const cb = hex === null ? 0 : hex & 255;
    const inner = r * 0.55;
    for (let iz = z0; iz <= z1; iz++) {
      const dz = PAINT_MIN[2] + (iz + 0.5) * CELL[2] - z;
      for (let iy = y0; iy <= y1; iy++) {
        const dy = PAINT_MIN[1] + (iy + 0.5) * CELL[1] - y;
        for (let ix = x0; ix <= x1; ix++) {
          const dx = PAINT_MIN[0] + (ix + 0.5) * CELL[0] - x;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist >= r) continue;
          const a = strength * (dist <= inner ? 1 : 1 - (dist - inner) / (r - inner));
          const k = (ix + NX * (iy + NY * iz)) * 4;
          const keep = 1 - a;
          if (hex === null) {
            d[k] = d[k] * keep;
            d[k + 1] = d[k + 1] * keep;
            d[k + 2] = d[k + 2] * keep;
            d[k + 3] = d[k + 3] * keep;
          } else {
            d[k] = Math.min(255, cr * a + d[k] * keep + 0.5);
            d[k + 1] = Math.min(255, cg * a + d[k + 1] * keep + 0.5);
            d[k + 2] = Math.min(255, cb * a + d[k + 2] * keep + 0.5);
            d[k + 3] = Math.min(255, 255 * a + d[k + 3] * keep + 0.5);
          }
        }
      }
    }
    this.touch();
  }

  /** Phủ một màu lên toàn bộ cơ thể. */
  fill(hex: number) {
    const d = this.data;
    const r = (hex >> 16) & 255;
    const g = (hex >> 8) & 255;
    const b = hex & 255;
    for (let k = 0; k < d.length; k += 4) {
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = 255;
    }
    this.touch();
  }

  clear() {
    this.data.fill(0);
    this.touch();
  }

  /** Thống kê trên các ô thuộc bề mặt cơ thể (`mask`), có nhớ đệm theo `version`. */
  stats(mask: Uint32Array): PaintStats {
    if (this.statsVersion === this.version) return this.cached;
    this.statsVersion = this.version;
    const d = this.data;
    const bins = new Map<number, { r: number; g: number; b: number; n: number }>();
    let painted = 0;
    for (let i = 0; i < mask.length; i++) {
      const k = mask[i] * 4;
      const a = d[k + 3];
      if (a < 110) continue;
      painted++;
      const r = (d[k] * 255) / a;
      const g = (d[k + 1] * 255) / a;
      const b = (d[k + 2] * 255) / a;
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const bin = bins.get(key);
      if (bin) {
        bin.r += r;
        bin.g += g;
        bin.b += b;
        bin.n++;
      } else {
        bins.set(key, { r, g, b, n: 1 });
      }
    }
    const top = [...bins.values()].sort((a, b) => b.n - a.n).slice(0, 5);
    const total = top.reduce((s, b) => s + b.n, 0) || 1;
    this.cached = {
      coverage: mask.length ? painted / mask.length : 0,
      colors: top.map((b) => ({
        hex: (Math.min(255, Math.round(b.r / b.n)) << 16) | (Math.min(255, Math.round(b.g / b.n)) << 8) | Math.min(255, Math.round(b.b / b.n)),
        weight: b.n / total,
      })),
    };
    return this.cached;
  }

  dispose() {
    this.texture.dispose();
    this.undo.length = 0;
  }
}
