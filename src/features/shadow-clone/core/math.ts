/** Toán học dùng chung. Không phụ thuộc three.js để test được bằng Vitest. */

export const TAU = Math.PI * 2;

export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Làm mượt không phụ thuộc tốc độ khung hình. */
export function damp(cur: number, target: number, lambda: number, dt: number) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

export function wrapAngle(a: number) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export function dampAngle(cur: number, target: number, lambda: number, dt: number) {
  return cur + wrapAngle(target - cur) * (1 - Math.exp(-lambda * dt));
}

export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function dist2(ax: number, az: number, bx: number, bz: number) {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Bộ sinh số ngẫu nhiên có seed (mulberry32), để bản đồ luôn dựng giống nhau. */
export class Rng {
  private s: number;
  constructor(seed = 1) {
    this.s = seed >>> 0 || 1;
  }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p: number) {
    return this.next() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length) % arr.length];
  }
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
}

function hash1(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** Nhiễu 1 chiều mượt, giá trị -1..1. Dùng cho cử động "người thật" không lặp đều. */
export function noise1(t: number, seed = 0) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
}

export function hexToRgb(hex: number) {
  return { r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 };
}

export function mixHex(a: number, b: number, t: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const r = Math.round(lerp(A.r, B.r, t) * 255);
  const g = Math.round(lerp(A.g, B.g, t) * 255);
  const bl = Math.round(lerp(A.b, B.b, t) * 255);
  return (r << 16) | (g << 8) | bl;
}

export function shadeHex(hex: number, amount: number) {
  return amount >= 0 ? mixHex(hex, 0xffffff, amount) : mixHex(hex, 0x000000, -amount);
}

/**
 * Khoảng cách màu cảm nhận (công thức "redmean"), chuẩn hoá về 0..1.
 * 0 = trùng màu, ~1 = đen so với trắng.
 */
export function colorDistance(a: number, b: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const rm = (A.r + B.r) / 2;
  const dr = A.r - B.r;
  const dg = A.g - B.g;
  const db = A.b - B.b;
  return Math.sqrt(((2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db) / 9);
}

export function hexCss(hex: number) {
  return `#${hex.toString(16).padStart(6, "0")}`;
}

export function formatTime(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
