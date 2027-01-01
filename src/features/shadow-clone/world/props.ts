import { shadeHex } from "../core/math";
import type { Surface, SurfaceKind } from "../core/types";
import type { MapBuilder } from "./MapBuilder";

/** Bề mặt nguỵ trang: hai màu lấy đúng từ màu vật thể để nhân vật "hoà" vào được. */
export const S = {
  custom: (kind: SurfaceKind, label: string, a: number, b: number): Surface => ({ kind, label, a, b }),
  wood: (a = 0xb8824a, b = 0x8f5f32, label = "Gỗ") => S.custom("wood", label, a, b),
  grass: (a = 0x6fc04e, b = 0x4f9a3a, label = "Cỏ") => S.custom("grass", label, a, b),
  stone: (a = 0x9aa0a8, b = 0x7c828c, label = "Đá") => S.custom("stone", label, a, b),
  brick: (a = 0xb5523f, b = 0xd8bfa5, label = "Gạch") => S.custom("brick", label, a, b),
  tree: (a = 0x57aa44, b = 0x7a5232, label = "Cây") => S.custom("tree", label, a, b),
  metal: (a = 0xa3adb8, b = 0x6d7885, label = "Kim loại") => S.custom("metal", label, a, b),
  sand: (a = 0xecd7a5, b = 0xd6bb80, label = "Cát") => S.custom("sand", label, a, b),
  plaster: (a: number, b = 0xf3ead8, label = "Tường") => S.custom("plaster", label, a, b),
  fabric: (a: number, b = 0xfdf6e3, label = "Vải bạt") => S.custom("fabric", label, a, b),
  plastic: (a: number, b: number = shadeHex(a, 0.3), label = "Nhựa") => S.custom("plastic", label, a, b),
  neon: (a: number, b = 0x1b1b2f, label = "Đèn neon") => S.custom("neon", label, a, b),
  concrete: (a = 0x8e939b, b = 0x72767e, label = "Bê tông") => S.custom("concrete", label, a, b),
  hay: (a = 0xe3c45c, b = 0xc9a23f, label = "Rơm") => S.custom("hay", label, a, b),
};

export const C = {
  trunk: 0x7a5232,
  trunkDark: 0x5e3d24,
  leaf: 0x5fb548,
  leafDark: 0x3f8f3a,
  leafLight: 0x8fd45a,
  wood: 0xb8824a,
  woodDark: 0x8f5f32,
  woodLight: 0xd9a86c,
  stone: 0x9aa0a8,
  stoneDark: 0x7c828c,
  metal: 0xa3adb8,
  metalDark: 0x5b6470,
  white: 0xfaf6ec,
  cream: 0xf3e6c8,
  black: 0x24232b,
  glassBlue: 0x9fd8f5,
  lampWarm: 0xffe7a3,
};

// ------------------------------------------------------------------ cây cối

export interface TreeOpts {
  s?: number;
  kind?: "round" | "pine" | "tall" | "blossom";
  leaf?: number;
  trunk?: number;
}

export function tree(b: MapBuilder, x: number, z: number, o: TreeOpts = {}) {
  const s = o.s ?? 1;
  const kind = o.kind ?? "round";
  const leaf = o.leaf ?? (kind === "blossom" ? 0xf7a8c4 : b.rng.pick([C.leaf, 0x6cc24f, 0x52a847]));
  const trunk = o.trunk ?? C.trunk;
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    if (kind === "pine") {
      b.taper(0, 0, 0, 0.5, 1.5, trunk);
      b.cone(0, 1.1, 0, 2.6, 2.1, shadeHex(leaf, -0.12));
      b.cone(0, 2.2, 0, 2.1, 1.9, leaf);
      b.cone(0, 3.2, 0, 1.5, 1.7, shadeHex(leaf, 0.1));
      b.solidCyl(0, 0, 0.6, 4.4, S.tree(leaf, trunk));
      b.solidCyl(0, 0, 1.6, 2.6, null, { y0: 1.4, solid: false });
    } else if (kind === "tall") {
      b.taper(0, 0, 0, 0.6, 3.4, trunk);
      b.blob(0, 4.6, 0, 3, 2.8, 3, leaf);
      b.blob(0.8, 3.9, 0.5, 1.9, 1.6, 1.9, shadeHex(leaf, -0.1));
      b.blob(-0.7, 4.1, -0.6, 2, 1.7, 2, shadeHex(leaf, 0.1));
      b.solidCyl(0, 0, 0.7, 5.6, S.tree(leaf, trunk));
      b.solidCyl(0, 0, 2.1, 2.6, null, { y0: 3.3, solid: false });
    } else {
      b.taper(0, 0, 0, 0.55, 1.9, trunk);
      b.blob(0, 2.9, 0, 2.9, 2.5, 2.9, leaf);
      b.blob(0.9, 2.4, 0.4, 1.8, 1.5, 1.8, shadeHex(leaf, -0.1));
      b.blob(-0.8, 2.5, -0.5, 1.9, 1.6, 1.9, shadeHex(leaf, 0.12));
      b.blob(0.1, 3.7, -0.2, 1.7, 1.4, 1.7, shadeHex(leaf, 0.18));
      b.solidCyl(0, 0, 0.66, 4.2, S.tree(leaf, trunk));
      b.solidCyl(0, 0, 2, 2.3, null, { y0: 1.8, solid: false });
    }
  }, s);
}

export function bush(b: MapBuilder, x: number, z: number, s = 1, color?: number) {
  const c = color ?? b.rng.pick([0x58ad45, 0x66bb4c, 0x4c9f40]);
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    b.blob(0, 0.55, 0, 1.5, 1.15, 1.4, c);
    b.blob(0.55, 0.45, 0.2, 1, 0.85, 1, shadeHex(c, 0.1));
    b.blob(-0.5, 0.42, -0.25, 0.95, 0.8, 1, shadeHex(c, -0.1));
    b.solidCyl(0, 0, 1.35, 1.1, S.grass(c, shadeHex(c, -0.15), "Bụi cây"));
  }, s);
}

export function rock(b: MapBuilder, x: number, z: number, s = 1, color: number = C.stone, moss = false) {
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    b.stone(0, 0, 0, 1.7, 1.2, 1.4, color);
    b.stone(0.7, 0, 0.35, 0.9, 0.65, 0.8, shadeHex(color, -0.08));
    if (moss) b.blob(-0.1, 1.05, 0, 1, 0.3, 0.85, 0x6aae4a, { shadow: false });
    b.solidCyl(0, 0, 1.5, 1.1, S.stone(color, moss ? 0x6aae4a : shadeHex(color, -0.18)));
  }, s);
}

/** Cụm cỏ/hoa nhỏ trang trí, không va chạm. */
export function tuft(b: MapBuilder, x: number, z: number, color = 0x7fcf55, flower?: number) {
  b.cone(x, 0, z, 0.22, 0.34, color, { shadow: false });
  b.cone(x + 0.13, 0, z + 0.06, 0.18, 0.26, shadeHex(color, -0.1), { shadow: false, rz: -0.2 });
  b.cone(x - 0.1, 0, z - 0.09, 0.18, 0.28, shadeHex(color, 0.12), { shadow: false, rz: 0.2 });
  if (flower !== undefined) {
    b.ball(x, 0.4, z, 0.16, flower, { shadow: false, m: "soft" });
    b.ball(x, 0.42, z, 0.08, 0xfff1a8, { shadow: false });
  }
}

export function scatter(b: MapBuilder, count: number, x: number, z: number, w: number, d: number, fn: (px: number, pz: number) => void) {
  for (let i = 0; i < count; i++) fn(x + b.rng.range(-w / 2, w / 2), z + b.rng.range(-d / 2, d / 2));
}

// ------------------------------------------------------------------ đồ gỗ

export function crate(b: MapBuilder, x: number, z: number, size = 1.05, ry = 0, y = 0, color: number = C.wood) {
  const dark = shadeHex(color, -0.22);
  b.at(x, z, ry, () => {
    b.rbox(0, y, 0, size, size, size, color);
    b.box(0, y + 0.02, 0, size + 0.05, 0.1, size + 0.05, dark);
    b.box(0, y + size - 0.12, 0, size + 0.05, 0.1, size + 0.05, dark);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.box((sx * size) / 2, y, (sz * size) / 2, 0.1, size, 0.1, dark);
    }
    b.solid(0, 0, size, size, size, S.wood(color, dark, "Thùng gỗ"), { y0: y });
  });
}

/** Chồng thùng gỗ: hai thùng dưới, một thùng trên. */
export function crateStack(b: MapBuilder, x: number, z: number, ry = 0) {
  b.prop();
  b.at(x, z, ry, () => {
    crate(b, -0.58, 0, 1.1, 0.06);
    crate(b, 0.6, 0.08, 1.0, -0.1, 0, C.woodLight);
    crate(b, 0.02, 0.04, 0.9, 0.35, 1.1, 0xa8733d);
  });
}

export function barrel(b: MapBuilder, x: number, z: number, color = 0xa8693a, prop = true) {
  if (prop) b.prop();
  b.at(x, z, 0, () => {
    b.cyl(0, 0, 0, 0.78, 1.05, color);
    b.cyl(0, 0.16, 0, 0.86, 0.07, C.metalDark, { m: "metal" });
    b.cyl(0, 0.8, 0, 0.86, 0.07, C.metalDark, { m: "metal" });
    b.cyl(0, 0.46, 0, 0.9, 0.13, shadeHex(color, 0.08));
    b.cyl(0, 1.03, 0, 0.66, 0.04, shadeHex(color, -0.25));
    b.solidCyl(0, 0, 0.84, 1.07, S.wood(color, C.metalDark, "Thùng rượu"));
  });
}

export function fence(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, color: number = C.woodLight, h = 0.95) {
  b.prop();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 1.5));
  const dark = shadeHex(color, -0.15);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x1 + (x2 - x1) * t;
    const pz = z1 + (z2 - z1) * t;
    b.rbox(px, 0, pz, 0.16, h + 0.12, 0.16, dark);
    b.pyramid(px, h + 0.12, pz, 0.18, 0.12, 0.18, dark, { shadow: false });
  }
  b.beam(x1, z1, x2, z2, h * 0.32, 0.07, 0.11, color);
  b.beam(x1, z1, x2, z2, h * 0.72, 0.07, 0.11, color);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  b.solid((x1 + x2) / 2, (z1 + z2) / 2, len, 0.18, h, S.wood(color, dark, "Hàng rào"), { ry, vision: false });
}

export function hedge(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, h = 1.25, color = 0x4f9f41, w = 0.95) {
  b.prop();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  b.pillow(cx, 0, cz, len, h, w, color, { ry });
  const n = Math.round(len / 1.1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.blob(x1 + (x2 - x1) * t, h - 0.05, z1 + (z2 - z1) * t, 1.25, 0.6, w * 1.06, shadeHex(color, b.rng.range(-0.08, 0.14)));
  }
  b.solid(cx, cz, len, w, h + 0.1, S.grass(color, shadeHex(color, -0.15), "Hàng rào cây"), { ry });
}

export function haybale(b: MapBuilder, x: number, z: number, ry = 0) {
  b.prop();
  b.at(x, z, ry, () => {
    b.cyl(0, 0.03, 0, 1.15, 1.35, 0xe3c45c, { rz: Math.PI / 2 });
    b.torus(-0.42, 0.6, 0, 1.19, 0xb58a2f, { rz: Math.PI / 2, shadow: false });
    b.torus(0.42, 0.6, 0, 1.19, 0xb58a2f, { rz: Math.PI / 2, shadow: false });
    b.solid(0, 0, 1.35, 1.1, 1.15, S.hay());
  });
}

export function bench(b: MapBuilder, x: number, z: number, ry = 0, color: number = C.wood) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.42, 0, 1.9, 0.1, 0.55, color);
    b.rbox(0, 0.62, -0.26, 1.9, 0.5, 0.09, color, { rx: -0.16 });
    for (const sx of [-0.78, 0.78]) {
      b.box(sx, 0, 0.16, 0.09, 0.44, 0.09, C.metalDark, { m: "metal" });
      b.box(sx, 0, -0.22, 0.09, 1.05, 0.09, C.metalDark, { m: "metal" });
    }
    b.solid(0, -0.02, 1.9, 0.62, 1.05, S.wood(color, C.metalDark, "Ghế băng"));
  });
}

export function lamp(b: MapBuilder, x: number, z: number, o: { h?: number; color?: number; pole?: number; glow?: boolean } = {}) {
  const h = o.h ?? 3.2;
  const pole = o.pole ?? 0x3d4250;
  const color = o.color ?? C.lampWarm;
  b.prop();
  b.cyl(x, 0, z, 0.32, 0.22, pole, { m: "metal" });
  b.cyl(x, 0.2, z, 0.12, h - 0.2, pole, { m: "metal" });
  b.cyl(x, h, z, 0.42, 0.06, pole, { m: "metal" });
  b.ball(x, h + 0.24, z, 0.44, color, { m: o.glow === false ? "soft" : "glow", shadow: false });
  b.cone(x, h + 0.42, z, 0.5, 0.2, pole, { m: "metal", shadow: false });
  b.solidCyl(x, z, 0.3, h, null, { vision: false });
}

export function signpost(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.at(x, z, ry, () => {
    b.cyl(0, 0, 0, 0.12, 1.9, C.woodDark);
    b.rbox(0.28, 1.45, 0, 1, 0.3, 0.08, color);
    b.rbox(-0.22, 1.08, 0, 0.85, 0.26, 0.08, shadeHex(color, 0.25));
  });
}

// ------------------------------------------------------------------ nhà & công trình

export interface HouseOpts {
  w?: number;
  d?: number;
  h?: number;
  wall?: number;
  roof?: number;
  trim?: number;
  chimney?: boolean;
  shutters?: number;
}

/** Nhà nhỏ mái dốc. Cửa quay về +Z cục bộ. */
export function house(b: MapBuilder, x: number, z: number, ry: number, o: HouseOpts = {}) {
  const w = o.w ?? 5.2;
  const d = o.d ?? 4.6;
  const h = o.h ?? 3;
  const wall = o.wall ?? 0xf7e4c6;
  const roof = o.roof ?? 0xd9573f;
  const trim = o.trim ?? C.white;
  const shutters = o.shutters ?? shadeHex(roof, -0.1);
  const roofH = w * 0.44;
  b.prop();
  b.at(x, z, ry, () => {
    b.box(0, 0, 0, w + 0.16, 0.4, d + 0.16, C.stoneDark);
    b.rbox(0, 0.3, 0, w, h, d, wall, { m: "soft" });
    b.prism(0, h + 0.18, 0, w + 0.9, roofH, d + 0.9, roof);
    b.box(0, h + 0.12, 0, w + 0.5, 0.16, d + 0.5, shadeHex(roof, -0.2));
    b.box(0, h + roofH + 0.1, 0, 0.26, 0.14, d + 1, shadeHex(roof, -0.25));
    if (o.chimney !== false) {
      b.rbox(w * 0.26, h + roofH * 0.35, -d * 0.18, 0.62, roofH * 0.75, 0.62, 0xb5523f);
      b.box(w * 0.26, h + roofH * 1.08, -d * 0.18, 0.76, 0.14, 0.76, C.stoneDark);
    }
    // cửa chính + bậc thềm
    b.rbox(0, 0.4, d / 2 + 0.02, 1.05, 1.85, 0.12, 0x8f5f32);
    b.arch(0, 2.22, d / 2 + 0.03, 1.15, 0.32, trim, { depth: 0.16, shadow: false });
    b.ball(0.32, 1.25, d / 2 + 0.1, 0.1, 0xf2c14e, { m: "metal", shadow: false });
    b.rbox(0, 0.16, d / 2 + 0.46, 1.5, 0.24, 0.7, C.stone);
    // cửa sổ
    const win = (wx: number, wz: number, rot: number) => {
      b.at(wx, wz, rot, () => {
        b.rbox(0, 1.35, 0, 1.0, 1.05, 0.12, trim, { shadow: false });
        b.box(0, 1.43, 0.04, 0.8, 0.88, 0.08, C.glassBlue, { m: "gloss", shadow: false });
        b.box(0, 1.43, 0.06, 0.06, 0.88, 0.08, trim, { shadow: false });
        b.box(0, 1.84, 0.06, 0.8, 0.06, 0.08, trim, { shadow: false });
        b.rbox(-0.68, 1.38, 0.02, 0.3, 0.98, 0.07, shutters, { shadow: false });
        b.rbox(0.68, 1.38, 0.02, 0.3, 0.98, 0.07, shutters, { shadow: false });
        b.rbox(0, 1.12, 0.16, 1, 0.2, 0.26, 0x8f5f32, { shadow: false });
        for (const fx of [-0.3, 0, 0.3]) b.ball(fx, 1.4, 0.18, 0.2, b.rng.pick([0xff7b9c, 0xffd23f, 0xf25f5c, 0xffffff]), { shadow: false, m: "soft" });
      });
    };
    win(-w * 0.31, d / 2 + 0.02, 0);
    win(w * 0.31, d / 2 + 0.02, 0);
    win(w / 2 + 0.02, 0, Math.PI / 2);
    win(-w / 2 - 0.02, 0, -Math.PI / 2);
    win(0, -d / 2 - 0.02, Math.PI);
    b.solid(0, 0, w, d, h + roofH * 0.55, S.plaster(wall, shadeHex(wall, -0.12), "Tường nhà"));
  });
}

/** Sạp hàng mái bạt sọc. */
export function stall(b: MapBuilder, x: number, z: number, ry: number, colorA: number, colorB: number = C.white, goods: number[] = [0xf25f5c, 0xffd23f, 0x7bd06a]) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, 2.5, 0.95, 1.05, C.wood);
    b.box(0, 0.95, 0, 2.66, 0.08, 1.2, C.woodLight);
    for (const sx of [-1.18, 1.18]) {
      b.cyl(sx, 0, 0.5, 0.1, 2.5, C.woodDark);
      b.cyl(sx, 0, -0.5, 0.1, 2.25, C.woodDark);
    }
    for (let i = 0; i < 6; i++) {
      b.box(-1.16 + i * 0.465, 2.3, 0, 0.47, 0.09, 1.55, i % 2 ? colorB : colorA, { rx: 0.19, m: "soft" });
      b.ball(-1.16 + i * 0.465, 2.42, 0.76, 0.3, i % 2 ? colorB : colorA, { shadow: false, m: "soft" });
    }
    for (let i = 0; i < 3; i++) {
      b.rbox(-0.8 + i * 0.8, 1.02, 0.05, 0.62, 0.2, 0.7, C.woodDark, { shadow: false });
      for (let k = 0; k < 4; k++) {
        b.ball(-0.98 + i * 0.8 + (k % 2) * 0.32, 1.3, -0.1 + Math.floor(k / 2) * 0.3, 0.28, goods[i % goods.length], { m: "soft", shadow: false });
      }
    }
    b.solid(0, 0, 2.6, 1.15, 1.1, S.fabric(colorA, colorB, "Sạp hàng"));
    b.solid(0, 0, 2.8, 1.6, 0.3, null, { y0: 2.15, solid: false });
  });
}

export function well(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.at(x, z, 0, () => {
    b.cyl(0, 0, 0, 2, 0.85, C.stone, { sides: 8 });
    b.cyl(0, 0.82, 0, 2.16, 0.12, C.stoneDark, { sides: 8 });
    b.cyl(0, 0.8, 0, 1.5, 0.08, 0x3f6f8f, { m: "gloss", shadow: false });
    for (const sx of [-0.88, 0.88]) b.box(sx, 0.8, 0, 0.15, 1.7, 0.15, C.woodDark);
    b.rod(-0.9, 2.2, 0, 0.9, 2.2, 0, 0.12, C.woodDark);
    b.prism(0, 2.45, 0, 2.5, 0.8, 1.5, 0xc65a3f);
    b.rod(0, 2.2, 0, 0, 1.35, 0, 0.03, C.black, { shadow: false });
    b.taper(0, 1.05, 0, 0.36, 0.32, C.woodLight, { rz: Math.PI });
    b.solidCyl(0, 0, 2.1, 0.95, S.stone(C.stone, C.stoneDark, "Giếng đá"));
  });
}

export function cart(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.55, 0, 2.1, 0.16, 1.2, C.wood);
    for (const sz of [-0.58, 0.58]) b.rbox(0, 0.68, sz, 2.1, 0.42, 0.08, C.woodLight);
    b.rbox(-1.03, 0.68, 0, 0.08, 0.42, 1.2, C.woodLight);
    for (const sz of [-0.68, 0.68]) {
      b.torus(0.25, 0.48, sz, 0.96, C.woodDark, { rx: Math.PI / 2, fat: true, thick: 0.45 });
      b.cyl(0.25, 0.42, sz, 0.18, 0.12, C.metalDark, { rx: Math.PI / 2 });
    }
    b.rod(1.0, 0.62, 0.4, 2.1, 0.32, 0.4, 0.08, C.woodDark);
    b.rod(1.0, 0.62, -0.4, 2.1, 0.32, -0.4, 0.08, C.woodDark);
    b.ell(-0.35, 0.95, 0.1, 0.8, 0.55, 0.7, 0xe7dcc0, { m: "soft" });
    b.ell(0.35, 0.9, -0.15, 0.7, 0.5, 0.6, 0xd8c9a3, { m: "soft" });
    b.solid(0, 0, 2.2, 1.35, 1.2, S.wood(C.wood, C.woodLight, "Xe kéo"));
  });
}

/** Tháp quan sát của Seeker: sàn gỗ trên bốn chân, có mái. `deckY` là cao độ sàn. */
export function watchtower(
  b: MapBuilder,
  name: string,
  x: number,
  z: number,
  deckY: number,
  o: { leg?: number; deck?: number; roof?: number; ry?: number; metal?: boolean; flag?: number } = {},
) {
  const leg = o.leg ?? C.woodDark;
  const deck = o.deck ?? C.wood;
  const roof = o.roof ?? 0xd9573f;
  const m = o.metal ? "metal" : "matte";
  b.at(x, z, o.ry ?? 0, () => {
    const r = 1.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.rod(sx * (r + 0.7), 0, sz * (r + 0.7), sx * r, deckY, sz * r, 0.26, leg, { m });
        b.rod(sx * r, deckY, sz * r, sx * r, deckY + 2.5, sz * r, 0.16, leg, { m });
      }
    }
    for (let k = 1; k <= Math.floor(deckY / 3.2); k++) {
      const yy = k * 3.2 * (deckY / (Math.floor(deckY / 3.2) * 3.2 + 1.5));
      const rr = r + 0.7 * (1 - yy / deckY);
      b.rod(-rr, yy, -rr, rr, yy, -rr, 0.12, leg, { m, shadow: false });
      b.rod(-rr, yy, rr, rr, yy, rr, 0.12, leg, { m, shadow: false });
      b.rod(-rr, yy, -rr, -rr, yy, rr, 0.12, leg, { m, shadow: false });
      b.rod(rr, yy, -rr, rr, yy, rr, 0.12, leg, { m, shadow: false });
    }
    b.rbox(0, deckY - 0.22, 0, r * 2 + 0.7, 0.22, r * 2 + 0.7, deck);
    for (const s of [-1, 1]) {
      b.box(s * (r + 0.2), deckY + 0.75, 0, 0.08, 0.1, r * 2 + 0.4, deck, { shadow: false });
      b.box(0, deckY + 0.75, s * (r + 0.2), r * 2 + 0.4, 0.1, 0.08, deck, { shadow: false });
      b.box(s * (r + 0.2), deckY + 0.36, 0, 0.06, 0.08, r * 2 + 0.4, deck, { shadow: false });
      b.box(0, deckY + 0.36, s * (r + 0.2), r * 2 + 0.4, 0.08, 0.06, deck, { shadow: false });
    }
    b.pyramid(0, deckY + 2.5, 0, r * 2 + 1.3, 1.3, r * 2 + 1.3, roof);
    if (o.flag !== undefined) {
      b.cyl(0, deckY + 3.7, 0, 0.06, 1.3, C.black, { shadow: false });
      b.box(0.38, deckY + 4.5, 0, 0.72, 0.42, 0.04, o.flag, { shadow: false, m: "soft" });
    }
    b.tower(name, 0, deckY, 0);
  });
}

/** Mây bồng bềnh xa xa. */
export function clouds(b: MapBuilder, count: number, radius: number, yMin: number, yMax: number, tint = 0xffffff) {
  const g = b.group(0, 0, 0, () => {
    for (let i = 0; i < count; i++) {
      const a = b.rng.range(0, Math.PI * 2);
      const r = radius * b.rng.range(0.55, 1.15);
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      const cy = b.rng.range(yMin, yMax);
      const s = b.rng.range(9, 20);
      const o = { m: "cloud" as const, shadow: false };
      b.ell(cx, cy, cz, s * 1.7, s * 0.55, s, tint, o);
      b.ell(cx + s * 0.55, cy + s * 0.18, cz + s * 0.1, s, s * 0.6, s * 0.8, tint, o);
      b.ell(cx - s * 0.5, cy + s * 0.12, cz - s * 0.1, s * 0.9, s * 0.5, s * 0.8, tint, o);
      b.ell(cx + s * 0.05, cy + s * 0.3, cz, s * 0.85, s * 0.55, s * 0.75, tint, o);
    }
  });
  b.animate((t) => {
    g.rotation.y = t * 0.004;
  });
}

/** Đồi tròn thoải ở ngoài rìa để đóng khung bản đồ. */
export function hills(b: MapBuilder, count: number, radius: number, color: number, yScale = 1) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + b.rng.range(-0.15, 0.15);
    const r = radius * b.rng.range(0.95, 1.35);
    const s = b.rng.range(40, 85);
    b.ell(Math.cos(a) * r, -s * 0.12, Math.sin(a) * r, s * 1.4, s * 0.5 * yScale, s * 1.1, shadeHex(color, b.rng.range(-0.1, 0.1)), { shadow: false });
  }
}
