import { shadeHex } from "../../core/math";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { crate, S } from "../props";

const ROOF = S.concrete(0x4b516b, 0x3f4560, "Mái bê tông");
const DECK = S.wood(0x8b6a4c, 0x6f5239, "Sàn gỗ sân thượng");
const TURF = S.grass(0x3fae6a, 0x2f9257, "Cỏ nhân tạo");
const COURT = S.custom("plastic", "Sân bóng rổ", 0xd8693f, 0xf3e9d8);
const GRATE = S.metal(0x6b748c, 0x505872, "Cầu thép");
const CYAN = 0x3df5ff;
const PINK = 0xff4fd8;
const GOLD = 0xffd84a;
const LIME = 0x8dff6a;
const VIOLET = 0x9d7bff;
const NEON = [CYAN, PINK, GOLD, LIME, VIOLET, 0xff7a4a];
const DEPTH = 46;

interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
const A: Rect = { x0: -34, x1: -2, z0: -26, z1: 8 };
const B: Rect = { x0: 4, x1: 34, z0: -28, z1: 2 };
const Cc: Rect = { x0: -26, x1: 30, z0: 14, z1: 28 };

/** Lan can mái có viền neon. */
function parapet(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, glow: number) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < 0.2) return;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const sx = alongX ? len : 0.4;
  const sz = alongX ? 0.4 : len;
  b.prop();
  b.box(cx, 0, cz, sx, 0.82, sz, 0x596080);
  b.box(cx, 0.82, cz, sx + 0.1, 0.1, sz + 0.1, 0x6e769a);
  b.box(cx, 0.92, cz, alongX ? len : 0.1, 0.05, alongX ? 0.1 : len, glow, { m: "glow", shadow: false });
  // Tường đặc: che được tầm nhìn và đạn. Muốn soi phía sau, Seeker phải đổi đài quan sát.
  b.solid(cx, cz, sx, sz, 0.95, S.concrete(0x596080, 0x6e769a, "Lan can mái"));
}

function building(b: MapBuilder, r: Rect, color: number, glow: number) {
  const w = r.x1 - r.x0;
  const d = r.z1 - r.z0;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  b.box(cx, -DEPTH, cz, w - 0.1, DEPTH - 0.04, d - 0.1, color, { shadow: false });
  // hàng cửa sổ sáng đèn
  for (let lvl = 0; lvl < 9; lvl++) {
    const y = -3.4 - lvl * 4.6;
    for (let i = 0; i < Math.floor(w / 3.4); i++) {
      const px = r.x0 + 1.9 + i * 3.4;
      if ((i * 7 + lvl * 3) % 5 !== 0) b.box(px, y, r.z1 - 0.04, 1.9, 1.5, 0.1, (i + lvl) % 4 === 0 ? glow : 0xffe3a3, { m: "glow", shadow: false });
      if ((i * 5 + lvl * 2) % 4 !== 0) b.box(px, y, r.z0 + 0.04, 1.9, 1.5, 0.1, (i + lvl) % 3 === 0 ? glow : 0xcfe4ff, { m: "glow", shadow: false });
    }
    for (let i = 0; i < Math.floor(d / 3.4); i++) {
      const pz = r.z0 + 1.9 + i * 3.4;
      if ((i * 3 + lvl * 5) % 4 !== 0) b.box(r.x1 - 0.04, y, pz, 0.1, 1.5, 1.9, (i + lvl) % 4 === 1 ? glow : 0xffe3a3, { m: "glow", shadow: false });
      if ((i * 7 + lvl) % 5 !== 0) b.box(r.x0 + 0.04, y, pz, 0.1, 1.5, 1.9, (i + lvl) % 3 === 1 ? glow : 0xcfe4ff, { m: "glow", shadow: false });
    }
  }
}

function acUnit(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.12, 0, 2.1, 1.3, 1.2, 0xaab2c6, { m: "soft" });
    b.box(0, 0, 0, 1.9, 0.14, 1, 0x3b4058);
    b.cyl(-0.45, 0.42, 0.62, 0.9, 0.06, 0x3b4058, { rx: Math.PI / 2, shadow: false });
    b.torus(-0.45, 0.87, 0.66, 0.92, 0x6e769a, { rx: Math.PI / 2, shadow: false });
    for (let i = 0; i < 4; i++) b.box(0.62, 0.42 + i * 0.22, 0.61, 0.66, 0.06, 0.04, 0x3b4058, { shadow: false });
    b.ball(0.88, 1.28, 0.5, 0.1, LIME, { m: "glow", shadow: false });
    b.solid(0, 0, 2.1, 1.2, 1.42, S.metal(0xaab2c6, 0x6e769a, "Dàn lạnh"));
  });
}

function waterTank(b: MapBuilder, x: number, z: number, color = 0x9b6b4a) {
  b.prop();
  b.at(x, z, 0, () => {
    for (const a of [0.8, 2.4, 3.9, 5.5]) b.rod(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, Math.cos(a) * 1.1, 1.5, Math.sin(a) * 1.1, 0.16, 0x3b4058, { m: "metal" });
    b.cyl(0, 1.4, 0, 3.1, 0.16, 0x3b4058);
    b.cyl(0, 1.55, 0, 2.9, 2.7, color);
    for (const y of [1.9, 2.9, 3.9]) b.cyl(0, y, 0, 2.98, 0.1, 0x3b4058, { m: "metal", shadow: false });
    b.cone(0, 4.25, 0, 3.3, 1.2, shadeHex(color, -0.2));
    b.solidCyl(0, 0, 2.9, 4.4, S.wood(color, 0x3b4058, "Bồn nước"));
  });
}

function stairHut(b: MapBuilder, x: number, z: number, ry: number, sign: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, 4.2, 3, 3.4, 0x8a4f52, { m: "soft" });
    for (let i = 0; i < 5; i++) b.box(0, 0.45 + i * 0.55, 0, 4.24, 0.05, 3.44, 0x6f3e44, { shadow: false });
    b.box(0, 3, 0, 4.6, 0.22, 3.8, 0x3b4058);
    b.rbox(0.6, 0, 1.72, 1.2, 2.2, 0.08, 0x2a2e44, { shadow: false });
    b.box(0.6, 2.28, 1.74, 1.3, 0.12, 0.06, sign, { m: "glow", shadow: false });
    b.ball(1.02, 1.1, 1.78, 0.1, GOLD, { m: "glow", shadow: false });
    b.box(-1.1, 1.5, 1.73, 0.9, 0.7, 0.06, 0xffe3a3, { m: "glow", shadow: false });
    b.solid(0, 0, 4.2, 3.4, 3.2, S.brick(0x8a4f52, 0x6f3e44, "Chòi cầu thang"));
  });
}

/** Biển neon đứng: khung tối + hình phát sáng. `kind` chọn hình. */
function neonSign(b: MapBuilder, x: number, z: number, ry: number, color: number, kind: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-1.7, 1.7]) b.box(sx, 0, 0, 0.16, 3.6, 0.16, 0x2a2e44, { m: "metal" });
    b.box(0, 1.1, 0, 3.7, 2.5, 0.14, 0x1b1d33);
    const o = { m: "glow" as const, shadow: false };
    for (const side of [-1, 1]) {
      const f = side * 0.09;
      b.box(0, 1.1, f, 3.5, 0.08, 0.04, color, o);
      b.box(0, 3.5, f, 3.5, 0.08, 0.04, color, o);
      for (const sx of [-1.72, 1.72]) b.box(sx, 1.1, f, 0.08, 2.48, 0.04, color, o);
      if (kind === 0) {
        // trái tim
        b.ball(-0.42, 2.6, f, 0.95, PINK, o);
        b.ball(0.42, 2.6, f, 0.95, PINK, o);
        b.pyramid(0, 1.45, f, 1.5, 1, 0.5, PINK, { ...o, rz: Math.PI });
      } else if (kind === 1) {
        // ly nước
        b.taper(0, 1.7, f, 1.2, 1.3, color, { ...o, rz: Math.PI });
        b.rod(0.2, 2.8, f, 0.75, 3.35, f, 0.1, GOLD, o);
        b.ball(-0.3, 3.05, f, 0.4, GOLD, o);
      } else if (kind === 2) {
        // mũi tên
        b.box(-0.35, 2.15, f, 1.9, 0.42, 0.05, color, o);
        b.pyramid(1.1, 1.86, f, 1, 1, 0.3, GOLD, { ...o, rz: -Math.PI / 2 });
      } else if (kind === 3) {
        // mặt mèo
        b.ball(0, 2.2, f, 1.5, color, o);
        b.pyramid(-0.5, 2.75, f, 0.6, 0.7, 0.3, color, o);
        b.pyramid(0.5, 2.75, f, 0.6, 0.7, 0.3, color, o);
        b.ball(-0.3, 2.3, f + side * 0.75, 0.2, 0x1b1d33, o);
        b.ball(0.3, 2.3, f + side * 0.75, 0.2, 0x1b1d33, o);
      } else {
        // sóng nhạc
        for (let i = 0; i < 7; i++) {
          const h = 0.5 + Math.abs(Math.sin(i * 1.3 + kind)) * 1.4;
          b.box(-1.2 + i * 0.4, 2.3 - h / 2, f, 0.22, h, 0.05, NEON[i % NEON.length], o);
        }
      }
    }
    b.solid(0, 0, 3.8, 0.4, 3.7, S.neon(color, 0x1b1d33, "Biển neon"));
  });
}

function planter(b: MapBuilder, x: number, z: number, ry: number, len = 3.4) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, len, 0.8, 1.2, 0x6e769a);
    b.box(0, 0.72, 0, len - 0.25, 0.1, 0.95, 0x3b2a22, { shadow: false });
    for (let i = 0; i < Math.round(len / 0.9); i++) {
      const px = -len / 2 + 0.55 + i * 0.9;
      b.blob(px, 1.15, 0, 1, 0.95, 0.95, i % 2 ? 0x2f9257 : 0x3fae6a);
      if (i % 2 === 0) b.ball(px + 0.2, 1.55, 0.2, 0.2, NEON[(i / 2) % NEON.length], { m: "glow", shadow: false });
    }
    b.solid(0, 0, len, 1.2, 1.55, S.grass(0x3fae6a, 0x6e769a, "Bồn cây"));
  });
}

function vending(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, 1.3, 2.3, 1, color, { m: "soft" });
    b.box(-0.15, 0.75, 0.51, 0.8, 1.3, 0.04, 0xeaf6ff, { m: "glow", shadow: false });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) b.cyl(-0.4 + c * 0.25, 0.85 + r * 0.4, 0.54, 0.16, 0.26, NEON[(r + c) % NEON.length], { shadow: false });
    b.box(0.45, 1.2, 0.51, 0.22, 0.5, 0.04, 0x1b1d33, { shadow: false });
    b.box(0, 0.22, 0.51, 0.9, 0.24, 0.04, 0x1b1d33, { shadow: false });
    b.box(0, 2.3, 0, 1.36, 0.1, 1.06, shadeHex(color, -0.25));
    b.solid(0, 0, 1.3, 1, 2.4, S.plastic(color, 0xeaf6ff, "Máy bán nước"));
  });
}

function solar(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-1.3, 1.3]) {
      b.box(sx, 0, 0.55, 0.1, 0.45, 0.1, 0x3b4058, { m: "metal" });
      b.box(sx, 0, -0.55, 0.1, 1.35, 0.1, 0x3b4058, { m: "metal" });
    }
    b.box(0, 0.78, 0, 3.1, 0.1, 1.9, 0x24406f, { rx: 0.62, m: "gloss" });
    for (let i = -1; i <= 1; i++) b.box(i * 1.02, 0.82, 0, 0.04, 0.1, 1.86, 0x9fc4ff, { rx: 0.62, shadow: false });
    b.solid(0, 0, 3.1, 1.6, 1.5, S.metal(0x24406f, 0x3b4058, "Pin mặt trời"));
  });
}

function skylight(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.rbox(x, 0, z, 3.4, 0.5, 3.4, 0x6e769a);
  b.pyramid(x, 0.5, z, 3, 1.3, 3, 0x9fe8ff, { m: "glass", shadow: false });
  b.pyramid(x, 0.45, z, 2.5, 0.9, 2.5, 0xffe3a3, { m: "glow", shadow: false });
  b.solid(x, z, 3.4, 3.4, 1.6, S.custom("metal", "Giếng trời", 0xcfe8ef, 0x6e769a));
}

function vent(b: MapBuilder, x: number, z: number, h = 1.7) {
  b.prop();
  b.cyl(x, 0, z, 0.9, h, 0x9aa3ba, { m: "metal" });
  b.cyl(x, h, z, 1.3, 0.12, 0x6e769a, { m: "metal" });
  b.dome(x, h + 0.1, z, 1.25, 0.5, 0x9aa3ba, { m: "metal" });
  b.solidCyl(x, z, 1, h + 0.5, S.metal(0x9aa3ba, 0x6e769a, "Ống thông gió"));
}

function sofa(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.pillow(0, 0.1, 0, 2.6, 0.55, 1.1, color, { m: "soft" });
    b.pillow(0, 0.5, -0.42, 2.6, 0.75, 0.35, shadeHex(color, -0.12), { m: "soft" });
    for (const sx of [-1.25, 1.25]) b.pillow(sx, 0.3, 0, 0.32, 0.6, 1.1, shadeHex(color, -0.12), { m: "soft" });
    b.pillow(-0.6, 0.62, 0.05, 0.6, 0.45, 0.3, NEON[1], { rx: -0.3, shadow: false, m: "soft" });
    b.solid(0, 0, 2.7, 1.15, 1.25, S.fabric(color, shadeHex(color, -0.12), "Ghế sofa"));
  });
}

function billboard(b: MapBuilder, x: number, z: number, ry: number, c1: number, c2: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-2.4, 2.4]) {
      b.box(sx, 0, 0, 0.24, 6.6, 0.24, 0x2a2e44, { m: "metal" });
      b.rod(sx, 0, -1.2, sx, 2.8, 0, 0.12, 0x2a2e44, { m: "metal", shadow: false });
      b.solid(sx, 0, 0.4, 0.4, 3.2, null, { vision: false });
    }
    b.box(0, 3.2, 0, 6.4, 3.4, 0.24, 0x1b1d33);
    const o = { m: "glow" as const, shadow: false };
    b.box(0, 3.35, 0.13, 6.1, 3.1, 0.03, c1, o);
    b.ball(-1.5, 4.9, 0.12, 1.9, c2, o);
    b.box(1.3, 5.5, 0.16, 2.6, 0.4, 0.03, 0x1b1d33, o);
    b.box(1.3, 4.7, 0.16, 2, 0.4, 0.03, 0x1b1d33, o);
    b.box(1.3, 3.9, 0.16, 2.4, 0.4, 0.03, 0x1b1d33, o);
    b.solid(0, 0, 6.4, 0.3, 3.5, null, { y0: 3.2, solid: false });
  });
}

function drum(b: MapBuilder, x: number, z: number, color: number) {
  b.prop();
  b.cyl(x, 0, z, 0.9, 1.2, color, { m: "metal" });
  b.cyl(x, 0.35, z, 0.95, 0.07, shadeHex(color, -0.3), { shadow: false });
  b.cyl(x, 0.85, z, 0.95, 0.07, shadeHex(color, -0.3), { shadow: false });
  b.solidCyl(x, z, 0.92, 1.22, S.metal(color, shadeHex(color, -0.3), "Thùng phuy"));
}

function stringLights(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, h = 3.1) {
  for (const [px, pz] of [
    [x1, z1],
    [x2, z2],
  ]) {
    b.prop();
    b.cyl(px, 0, pz, 0.12, h, 0x2a2e44, { m: "metal" });
    b.solidCyl(px, pz, 0.3, h, null, { vision: false });
  }
  const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.8);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const sag = Math.sin(t * Math.PI) * 0.6;
    b.ball(x1 + (x2 - x1) * t, h - sag - 0.1, z1 + (z2 - z1) * t, 0.2, NEON[i % NEON.length], { m: "glow", shadow: false });
  }
  b.rod(x1, h, z1, (x1 + x2) / 2, h - 0.6, (z1 + z2) / 2, 0.025, 0x1b1d33, { shadow: false });
  b.rod((x1 + x2) / 2, h - 0.6, (z1 + z2) / 2, x2, h, z2, 0.025, 0x1b1d33, { shadow: false });
}

function bridge(b: MapBuilder, cx: number, cz: number, len: number, w: number, alongX: boolean, glow: number) {
  const g = b.ground;
  g.rect(cx, cz, alongX ? len + 0.4 : w, alongX ? w : len + 0.4, GRATE.a, { surface: GRATE });
  g.stripes(cx, cz, alongX ? len + 0.4 : w - 0.5, alongX ? w - 0.5 : len + 0.4, GRATE.a, GRATE.b, 0.5, alongX ? 0 : Math.PI / 2);
  b.prop();
  b.at(cx, cz, alongX ? 0 : Math.PI / 2, () => {
    b.box(0, -0.5, 0, len + 0.6, 0.44, w, 0x505872, { m: "metal", shadow: false });
    for (const s of [-1, 1]) {
      const rz = (s * w) / 2;
      b.box(0, -0.7, rz, len + 0.6, 0.7, 0.18, 0x3b4058, { shadow: false });
      for (let i = 0; i <= 4; i++) b.cyl(-len / 2 + (i * len) / 4, 0, rz, 0.1, 1.05, 0x9aa3ba, { m: "metal", shadow: false });
      b.rod(-len / 2, 1.02, rz, len / 2, 1.02, rz, 0.09, 0x9aa3ba, { m: "metal", shadow: false });
      b.rod(-len / 2, 0.55, rz, len / 2, 0.55, rz, 0.05, glow, { m: "glow", shadow: false });
      b.solid(0, rz, len, 0.2, 1.1, S.metal(0x9aa3ba, 0x505872, "Lan can cầu"), { vision: false });
    }
  });
}

function tower(b: MapBuilder, x: number, z: number, w: number, d: number, top: number, color: number, glow: number, sign = false) {
  const h = top + DEPTH;
  b.box(x, -DEPTH, z, w, h, d, color, { shadow: false });
  const rows = Math.floor(h / 4.4);
  for (let r = 1; r < rows; r++) {
    const y = -DEPTH + r * 4.4;
    if (y < -30) continue;
    for (let i = 0; i < Math.floor(w / 3); i++) {
      if ((i * 5 + r * 3 + Math.round(x)) % 3 === 0) continue;
      const px = x - w / 2 + 1.6 + i * 3;
      const col = (i + r) % 5 === 0 ? glow : (i + r) % 2 ? 0xffe3a3 : 0xcfe4ff;
      b.box(px, y, z + d / 2, 1.6, 1.8, 0.1, col, { m: "glow", shadow: false });
      b.box(px, y, z - d / 2, 1.6, 1.8, 0.1, col, { m: "glow", shadow: false });
    }
    for (let i = 0; i < Math.floor(d / 3); i++) {
      if ((i * 7 + r + Math.round(z)) % 3 === 0) continue;
      const pz = z - d / 2 + 1.6 + i * 3;
      const col = (i + r) % 4 === 0 ? glow : 0xffe3a3;
      b.box(x + w / 2, y, pz, 0.1, 1.8, 1.6, col, { m: "glow", shadow: false });
      b.box(x - w / 2, y, pz, 0.1, 1.8, 1.6, col, { m: "glow", shadow: false });
    }
  }
  b.box(x, top, z, w + 0.4, 0.5, d + 0.4, shadeHex(color, 0.12), { shadow: false });
  b.box(x, top + 0.5, z, w + 0.5, 0.12, d + 0.5, glow, { m: "glow", shadow: false });
  if (sign) {
    b.cyl(x, top + 0.5, z, 0.3, 7, 0x2a2e44, { shadow: false });
    b.ball(x, top + 7.8, z, 0.7, 0xff4a4a, { m: "glow", shadow: false });
  }
}

export const NEON_CITY: MapDefinition = {
  id: "neon",
  name: "Neon City",
  subtitle: "Thành phố neon",
  description:
    "Ba sân thượng nối nhau bằng cầu thép giữa đêm thành phố. Bóng tối giúp nguỵ trang hiệu quả hơn, nhưng mỗi cây cầu là một nút thắt chết người.",
  difficulty: 5,
  features: ["Dàn lạnh, bồn nước, ống gió", "Biển neon & máy bán nước", "Lan can mái viền sáng"],
  icon: "🌃",
  swatch: [0x3df5ff, 0xff4fd8, 0x2a2e55],
  hx: 36,
  hz: 30,
  groundHalf: 40,
  base: ROOF,
  apron: 0x10122a,
  apronY: -DEPTH,
  lighting: {
    sky: { top: 0x070920, horizon: 0x4a1f6e, bottom: 0x1a1236 },
    sun: { color: 0xa9baff, intensity: 1.7, dir: [0.35, 0.82, 0.32] },
    hemi: { sky: 0x7d78e6, ground: 0x6a3a8a, intensity: 1.45 },
    fog: { color: 0x1c1640, near: 70, far: 420 },
    exposure: 1.2,
    env: 0.3,
    stars: true,
    dark: true,
  },
  ambient: { kind: "sparks", color: 0xff8be0, count: 70 },
  seed: 606,
  build(b) {
    const g = b.ground;
    b.spawn = { x: -18, z: -6 };

    // ---- mặt mái
    g.speckle(-40, -40, 80, 80, 0x565d7a, 700, 0.3, 1.1, 0.3);
    g.speckle(-40, -40, 80, 80, 0x383d55, 500, 0.4, 1.5, 0.3);
    g.tiles(-18, -9, 32, 34, 2, 0x3a3f58, 0.6);
    g.tiles(19, -13, 30, 30, 2.5, 0x3a3f58, 0.6);
    g.tiles(2, 21, 56, 14, 2, 0x3a3f58, 0.6);
    // sân bóng rổ (mái A)
    g.rect(-24, -16, 14, 16, 0xf3e9d8, { radius: 0.3 });
    g.rect(-24, -16, 13.4, 15.4, COURT.a, { radius: 0.2, surface: COURT });
    g.ring(-24, -16, 2.2, 0.16, 0xf3e9d8);
    g.rect(-24, -21.4, 5, 4.4, 0xc2552f);
    g.ring(-24, -19.2, 2.5, 0.16, 0xf3e9d8);
    g.rect(-24, -16, 13.4, 0.16, 0xf3e9d8);
    // góc thư giãn lát gỗ (mái A)
    g.rect(-10.5, 0.5, 14, 12, DECK.b, { radius: 0.5 });
    g.rect(-10.5, 0.5, 13.4, 11.4, DECK.a, { radius: 0.4, surface: DECK });
    g.tiles(-10.5, 0.5, 13.4, 11.4, 0.7, DECK.b, 0.5);
    // sân đỗ trực thăng (mái B)
    g.circle(22, -16, 7.6, GOLD);
    g.circle(22, -16, 7.2, 0x3a3f58, { surface: S.concrete(0x3a3f58, 0xffd84a, "Sân đỗ trực thăng") });
    g.ring(22, -16, 5.4, 0.3, 0xf3e9d8);
    g.text(22, -16, "H", 6.4, 0xf3e9d8);
    // vườn cỏ nhân tạo (mái C)
    g.rect(-14, 21, 20, 10, 0x2f9257, { radius: 1 });
    g.rect(-14, 21, 19.2, 9.2, TURF.a, { radius: 0.8, surface: TURF });
    g.speckle(-23.6, 16.4, 19.2, 9.2, 0x56c47f, 260, 0.15, 0.5, 0.4);
    // vạch neon sơn trên sàn
    g.path([{ x: -33, z: 4 }, { x: -20, z: 4 }, { x: -17, z: 7 }], 0.18, CYAN, { alpha: 0.85 });
    g.path([{ x: 5, z: -1 }, { x: 14, z: -1 }, { x: 18, z: 1.5 }], 0.18, PINK, { alpha: 0.85 });
    g.path([{ x: -3, z: -18 }, { x: -10, z: -18 }], 0.18, GOLD, { alpha: 0.85 });
    g.path([{ x: 5, z: -4 }, { x: 10, z: -4 }], 0.18, GOLD, { alpha: 0.85 });
    g.stripes(19, 16.2, 26, 0.8, GOLD, 0x24232b, 0.7);

    // ---- thân toà nhà, cầu, lan can
    building(b, A, 0x2c3050, CYAN);
    building(b, B, 0x322a52, PINK);
    building(b, Cc, 0x2a3348, GOLD);
    bridge(b, 1, -18, 6, 3, true, CYAN);
    bridge(b, 1, -4, 6, 3, true, PINK);
    bridge(b, -14, 11, 6, 3, false, GOLD);
    bridge(b, 18, 8, 12, 3.2, false, LIME);

    parapet(b, A.x0, A.z0, A.x1, A.z0, CYAN);
    parapet(b, A.x0, A.z0, A.x0, A.z1, CYAN);
    parapet(b, A.x1, A.z0, A.x1, -19.5, CYAN);
    parapet(b, A.x1, -16.5, A.x1, -5.5, CYAN);
    parapet(b, A.x1, -2.5, A.x1, A.z1, CYAN);
    parapet(b, A.x0, A.z1, -15.5, A.z1, CYAN);
    parapet(b, -12.5, A.z1, A.x1, A.z1, CYAN);
    parapet(b, B.x0, B.z0, B.x1, B.z0, PINK);
    parapet(b, B.x1, B.z0, B.x1, B.z1, PINK);
    parapet(b, B.x0, B.z0, B.x0, -19.5, PINK);
    parapet(b, B.x0, -16.5, B.x0, -5.5, PINK);
    parapet(b, B.x0, -2.5, B.x0, B.z1, PINK);
    parapet(b, B.x0, B.z1, 16.4, B.z1, PINK);
    parapet(b, 19.6, B.z1, B.x1, B.z1, PINK);
    parapet(b, Cc.x0, Cc.z0, -15.5, Cc.z0, GOLD);
    parapet(b, -12.5, Cc.z0, 16.4, Cc.z0, GOLD);
    parapet(b, 19.6, Cc.z0, Cc.x1, Cc.z0, GOLD);
    parapet(b, Cc.x0, Cc.z1, Cc.x1, Cc.z1, GOLD);
    parapet(b, Cc.x0, Cc.z0, Cc.x0, Cc.z1, GOLD);
    parapet(b, Cc.x1, Cc.z0, Cc.x1, Cc.z1, GOLD);

    // vùng trống giữa các toà nhà: không đi được
    const voids: [number, number, number, number][] = [
      [-35, 0, 2, 60], [35, 0, 2, 60], [-18, -28, 32, 4], [19, -29, 30, 2], [0, 29, 72, 2],
      [1, -24.75, 5.6, 10.5], [1, -11, 5.6, 11], [1, 5.75, 5.6, 16.5],
      [-25.75, 11, 20.5, 5.6], [-7.25, 11, 10.5, 5.6], [10.2, 8, 12.4, 11.6], [27.8, 8, 16.4, 11.6],
      [-31, 22, 10, 16], [33, 22, 6, 16],
    ];
    for (const [vx, vz, vw, vd] of voids) b.blocker(vx, vz, vw, vd);

    // ---- mái A: sân bóng, góc thư giãn
    b.prop();
    b.cyl(-24, 0, -24.6, 0.2, 3.6, 0x9aa3ba, { m: "metal" });
    b.rod(-24, 3.5, -24.6, -24, 3.5, -23.6, 0.12, 0x9aa3ba, { m: "metal", shadow: false });
    b.box(-24, 2.9, -23.55, 1.9, 1.3, 0.08, 0xeaf6ff, { m: "glass", shadow: false });
    b.box(-24, 3.1, -23.5, 0.7, 0.55, 0.04, PINK, { m: "glow", shadow: false });
    b.torus(-24, 3.05, -23.1, 0.6, 0xff7a4a, { thick: 1.4, shadow: false });
    b.solidCyl(-24, -24.6, 0.5, 3.6, null, { vision: false });
    b.prop();
    b.ball(-20.5, 0.32, -12.5, 0.64, 0xe8763a, { m: "soft" });
    b.solidCyl(-20.5, -12.5, 0.6, 0.64, S.custom("plastic", "Bóng rổ", 0xe8763a, 0x24232b));
    sofa(b, -13.5, -3.2, 0.2, 0x5b6ad8);
    sofa(b, -6.8, -2.8, -0.3, 0xd85b9b);
    sofa(b, -15.6, 2.4, Math.PI / 2, 0x3fae9a);
    b.prop();
    b.cyl(-10.4, 0, 1.2, 1.9, 0.5, 0x2a2e44);
    b.cyl(-10.4, 0.5, 1.2, 2.1, 0.08, CYAN, { m: "glow", shadow: false });
    b.ball(-10.4, 0.85, 1.2, 0.5, GOLD, { m: "glow", shadow: false });
    b.solidCyl(-10.4, 1.2, 2, 0.8, S.neon(CYAN, 0x2a2e44, "Bàn đèn"));
    stringLights(b, -16.8, -4.8, -4.2, -4.8);
    stringLights(b, -16.8, 5.6, -4.2, 5.6);
    vending(b, -3.4, 4.5, -Math.PI / 2, 0xd8453f);
    vending(b, -3.4, 6, -Math.PI / 2, 0x3f7fd8);
    stairHut(b, -29.5, 3.5, Math.PI / 2, CYAN);
    waterTank(b, -30.5, -5.5);
    acUnit(b, -12.5, -23.5, 0);
    acUnit(b, -9.8, -23.5, 0);
    acUnit(b, -5, -12, Math.PI / 2);
    acUnit(b, -31.8, -12.5, Math.PI / 2);
    vent(b, -8.5, -17.5);
    vent(b, -14.5, -11);
    vent(b, -31, -23, 1.3);
    neonSign(b, -15.5, -16.5, Math.PI / 2, CYAN, 3);
    neonSign(b, -6.5, -8.2, 0.2, PINK, 0);
    planter(b, -21.5, -6.6, 0);
    planter(b, -27.5, 6.6, 0);
    crate(b, -18.8, 6.4, 1.05, 0.2, 0, 0x6f7aa0);
    b.prop();
    crate(b, -4.4, -22, 1.1, 0.4, 0, 0x8b6a4c);
    drum(b, -3.6, -24.2, 0x3f7fd8);
    drum(b, -18.2, -24.5, 0xd8a13f);
    solar(b, -25.5, -3, Math.PI);

    // ---- mái B: sân đỗ trực thăng, khu kỹ thuật
    b.prop();
    b.at(22, -16, 0.5, () => {
      // trực thăng đồ chơi đỗ trên sân
      b.ell(0, 1.5, 0, 2.2, 1.9, 3.8, 0xeaf0ff, { m: "gloss" });
      b.ell(0, 1.75, 1, 1.7, 1.2, 1.6, 0x3df5ff, { m: "glass", shadow: false });
      b.rod(0, 1.6, -1.6, 0, 2, -4.6, 0.4, 0xeaf0ff, { m: "gloss" });
      b.box(0, 1.8, -4.8, 0.1, 1.2, 0.7, PINK, { m: "soft" });
      b.cyl(0, 2.4, 0, 0.24, 0.5, 0x2a2e44);
      for (const sx of [-0.95, 0.95]) {
        b.rod(sx, 0.12, -1.5, sx, 0.12, 1.7, 0.1, 0x2a2e44, { shadow: false });
        b.rod(sx, 0.12, -0.8, sx * 0.7, 0.8, -0.6, 0.07, 0x2a2e44, { shadow: false });
        b.rod(sx, 0.12, 0.9, sx * 0.7, 0.8, 0.7, 0.07, 0x2a2e44, { shadow: false });
      }
      b.ball(0, 1.1, 1.85, 0.16, LIME, { m: "glow", shadow: false });
      b.solid(0, -0.4, 2.3, 5.4, 2.7, S.metal(0xeaf0ff, 0x3df5ff, "Trực thăng"));
    });
    const rotor = b.at(22, -16, 0.5, () =>
      b.group(0, 2.95, 0, () => {
        b.box(0, 0, 0, 7.4, 0.05, 0.3, 0x2a2e44, { shadow: false });
        b.box(0, 0, 0, 0.3, 0.05, 7.4, 0x2a2e44, { shadow: false });
      }),
    );
    b.animate((t) => {
      rotor.rotation.y = t * 1.4;
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.ball(22 + Math.cos(a) * 7.4, 0.12, -16 + Math.sin(a) * 7.4, 0.3, i % 2 ? LIME : GOLD, { m: "glow", shadow: false });
    }
    stairHut(b, 29.5, -3.6, Math.PI, PINK);
    waterTank(b, 9, -24, 0x7a5a8a);
    waterTank(b, 30.5, -25, 0x9b6b4a);
    acUnit(b, 8, -9, Math.PI / 2);
    acUnit(b, 8, -12, Math.PI / 2);
    acUnit(b, 31.5, -10.5, -Math.PI / 2);
    acUnit(b, 14.5, -1.2, Math.PI);
    skylight(b, 11.5, -16);
    skylight(b, 26, -1.5);
    vent(b, 14, -25.5);
    vent(b, 31.2, -17.5, 1.4);
    vent(b, 11, -4.5, 1.2);
    neonSign(b, 21.5, -5.5, -0.15, GOLD, 1);
    neonSign(b, 16, -24.5, 0.1, VIOLET, 4);
    solar(b, 21, -26, 0);
    solar(b, 25, -26, 0);
    planter(b, 24, -7.6, 0.1, 2.6);
    drum(b, 6.4, -1.4, 0xd8453f);
    drum(b, 7.5, -0.8, 0x3fae6a);
    b.prop();
    crate(b, 32, -21.5, 1.1, 0.3, 0, 0x6f7aa0);
    vending(b, 5.4, -20.8, Math.PI / 2, 0x8e5bd8);

    // ---- mái C: vườn, quầy bar, biển quảng cáo
    planter(b, -23.8, 17.8, Math.PI / 2, 4.4);
    planter(b, -14, 26.6, 0, 5);
    planter(b, -4.6, 18.5, Math.PI / 2, 3.4);
    sofa(b, -18.5, 20.5, 0.4, 0xd8a13f);
    sofa(b, -9.5, 23.5, -2.6, 0x5b6ad8);
    b.prop();
    b.cyl(-14, 0, 21, 1.5, 0.45, 0x6e769a);
    b.cyl(-14, 0.45, 21, 1.1, 0.5, 0x3b2a22);
    b.cone(-14, 0.95, 21, 0.9, 1.4, 0xff9a4a, { m: "glow", shadow: false });
    b.cone(-14, 1.1, 21, 0.5, 1, GOLD, { m: "glow", shadow: false });
    b.solidCyl(-14, 21, 1.5, 1.1, S.concrete(0x6e769a, 0xff9a4a, "Lò sưởi"));
    stringLights(b, -24, 16.2, -5, 16.2, 3.2);
    b.prop();
    b.at(7, 24.5, 0, () => {
      // quầy bar sân thượng
      b.rbox(0, 0, 0, 7, 1.15, 1.3, 0x2a2e44, { m: "soft" });
      b.box(0, 1.15, 0, 7.3, 0.1, 1.6, 0xeaf0ff, { m: "gloss" });
      b.box(0, 0.45, -0.68, 6.8, 0.1, 0.04, PINK, { m: "glow", shadow: false });
      b.box(0, 0.8, -0.68, 6.8, 0.06, 0.04, CYAN, { m: "glow", shadow: false });
      for (const sx of [-3.3, 3.3]) b.box(sx, 0, 0.5, 0.16, 3.2, 0.16, 0x2a2e44, { m: "metal" });
      b.box(0, 3.2, 0.3, 7.4, 0.14, 2.2, 0x3b4058);
      for (let i = 0; i < 9; i++) b.cyl(-2.8 + i * 0.7, 1.25, 0.2, 0.2, 0.5 + (i % 3) * 0.12, NEON[i % NEON.length], { m: "glow", shadow: false });
      b.solid(0, 0, 7.1, 1.4, 1.3, S.neon(PINK, 0x2a2e44, "Quầy bar"));
    });
    for (let i = 0; i < 4; i++) {
      b.prop();
      b.cyl(4.6 + i * 1.6, 0, 22.7, 0.1, 0.8, 0x9aa3ba, { m: "metal" });
      b.cyl(4.6 + i * 1.6, 0.78, 22.7, 0.6, 0.14, NEON[i], { m: "soft" });
      b.solidCyl(4.6 + i * 1.6, 22.7, 0.58, 0.92, S.plastic(NEON[i], 0x9aa3ba, "Ghế quầy bar"), { vision: false });
    }
    stairHut(b, 25.5, 24.5, Math.PI, GOLD);
    acUnit(b, 14.5, 26.6, Math.PI);
    acUnit(b, 17.2, 26.6, Math.PI);
    vent(b, 22, 18.5);
    vent(b, 1.5, 17, 1.3);
    neonSign(b, 12.5, 18.6, 0.3, LIME, 2);
    neonSign(b, -1, 25, Math.PI / 2, VIOLET, 4);
    waterTank(b, -22.5, 25, 0x5a7a8a);
    drum(b, 28.5, 19.2, 0x8e5bd8);
    drum(b, 27.4, 18.4, 0xd8453f);
    vending(b, 29, 21.5, -Math.PI / 2, 0x3fae6a);
    b.prop();
    crate(b, 9.5, 16.2, 1.05, 0.1, 0, 0x8b6a4c);

    // ---- biển quảng cáo đứng ở mép mái
    billboard(b, -18, -27.2, 0, 0x3b1a6e, PINK);
    billboard(b, 35.2, -14, -Math.PI / 2, 0x0f3a5e, CYAN);
    billboard(b, 2, 29.2, Math.PI, 0x5e1a3a, GOLD);

    // ---- phố bên dưới: đường phát sáng và xe chạy
    const street = -DEPTH + 0.1;
    b.box(1, street, 0, 0.3, 0.06, 300, GOLD, { m: "glow", shadow: false });
    b.box(0, street, 11, 300, 0.06, 0.3, GOLD, { m: "glow", shadow: false });
    b.box(-2.2, street, 0, 0.14, 0.06, 300, 0xcfe4ff, { m: "glow", shadow: false });
    b.box(4.2, street, 0, 0.14, 0.06, 300, 0xcfe4ff, { m: "glow", shadow: false });
    const cars = b.group(0, street, 0, () => {
      for (let i = 0; i < 14; i++) {
        const cz = -150 + i * 22 + b.rng.range(-4, 4);
        const lane = i % 2 ? -0.6 : 2.6;
        b.pillow(lane, 0, cz, 1.7, 1.1, 3.6, b.rng.pick([0x3f7fd8, 0xd8453f, 0xeaf0ff, 0xd8a13f, 0x8e5bd8]), { shadow: false });
        b.box(lane, 0.4, cz + (i % 2 ? -1.85 : 1.85), 1.5, 0.3, 0.1, 0xfff3c0, { m: "glow", shadow: false });
        b.box(lane, 0.4, cz + (i % 2 ? 1.85 : -1.85), 1.5, 0.3, 0.1, 0xff4a4a, { m: "glow", shadow: false });
      }
    });
    const cars2 = b.group(0, street, 11, () => {
      for (let i = 0; i < 12; i++) {
        const cx = -140 + i * 24 + b.rng.range(-5, 5);
        b.pillow(cx, 0, i % 2 ? -1.6 : 1.6, 3.6, 1.1, 1.7, b.rng.pick([0x3f7fd8, 0xd8453f, 0xeaf0ff, 0x3fae6a]), { shadow: false });
        b.box(cx + (i % 2 ? -1.85 : 1.85), 0.4, i % 2 ? -1.6 : 1.6, 0.1, 0.3, 1.5, 0xfff3c0, { m: "glow", shadow: false });
      }
    });
    b.animate((t) => {
      cars.position.z = ((t * 9) % 44) - 22;
      cars2.position.x = ((t * 7) % 48) - 24;
    });

    // ---- các toà nhà xung quanh và đường chân trời
    const near: [number, number, number, number, number, number, number][] = [
      [-52, -30, 20, 22, -6, 0x262a48, CYAN], [-54, 0, 18, 26, 4, 0x2e2850, PINK], [-52, 34, 22, 22, -10, 0x25304a, LIME],
      [-24, -48, 22, 16, -4, 0x2e2850, GOLD], [24, -50, 26, 16, 6, 0x262a48, VIOLET], [54, -32, 20, 24, -2, 0x2a2446, CYAN],
      [56, 24, 18, 26, -8, 0x25304a, PINK], [-26, 48, 22, 18, 2, 0x262a48, GOLD], [24, 48, 26, 16, -6, 0x2e2850, CYAN],
    ];
    for (const [nx, nz, nw, nd, top, col, glow] of near) tower(b, nx, nz, nw, nd, top, col, glow);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + b.rng.range(-0.05, 0.05);
      const r = b.rng.range(95, 210);
      const w = b.rng.range(16, 34);
      tower(b, Math.cos(a) * r, Math.sin(a) * r, w, b.rng.range(16, 30), b.rng.range(10, 95), b.rng.pick([0x1f2340, 0x251f42, 0x1c2a44, 0x2a2048]), b.rng.pick(NEON), b.rng.chance(0.5));
    }
    // trăng
    b.ball(-160, 210, -330, 46, 0xfff6d8, { m: "glow", shadow: false });
    b.ball(-148, 218, -318, 40, 0x1a1236, { m: "glow", shadow: false });

    // ---- đài quan sát
    b.at(-6, -46, 0, () => {
      // tháp ăng-ten trên toà nhà phía bắc
      tower(b, 0, 0, 16, 12, 7, 0x2a2446, CYAN);
      for (const sx of [-1.1, 1.1]) for (const sz of [-1.1, 1.1]) b.rod(sx * 1.6, 7.5, sz * 1.6, sx * 0.3, 26, sz * 0.3, 0.18, 0xd8453f, { m: "metal", shadow: false });
      for (let i = 0; i < 5; i++) {
        const y = 10 + i * 3.4;
        const rr = 1.6 - i * 0.26;
        b.torus(0, y, 0, rr * 2.9, i % 2 ? 0xeaf0ff : 0xd8453f, { thick: 0.6, shadow: false });
      }
      b.ball(0, 26.4, 0, 0.6, 0xff4a4a, { m: "glow", shadow: false });
      b.cyl(0, 10.6, 2.6, 4.4, 0.25, 0x3b4058, { sides: 8 });
      b.torus(0, 11.7, 2.6, 4.2, CYAN, { thick: 0.5, m: "glow", shadow: false });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.cyl(Math.cos(a) * 2.05, 10.85, 2.6 + Math.sin(a) * 2.05, 0.08, 0.85, 0x9aa3ba, { shadow: false });
      }
      b.rod(0, 10.6, 2.6, 0, 7.5, 1.2, 0.3, 0x3b4058, { shadow: false });
      b.tower("Tháp ăng-ten", 0, 10.85, 2.9);
    });
    b.at(48, 6, 0, () => {
      // lối đi trên biển quảng cáo khổng lồ
      tower(b, 2, 0, 12, 18, 3, 0x262a48, PINK);
      for (const sz of [-6, 6]) b.box(-2, 3.5, sz, 0.5, 15, 0.5, 0x2a2e44, { shadow: false });
      b.box(-2.2, 12, 0, 0.5, 6.6, 13.5, 0x1b1d33, { shadow: false });
      b.box(-2.5, 12.2, 0, 0.06, 6.2, 13, 0x5e1a6e, { m: "glow", shadow: false });
      b.ball(-2.6, 15.3, -3, 3.4, PINK, { m: "glow", shadow: false });
      b.box(-2.62, 16.3, 3, 0.06, 0.8, 5, GOLD, { m: "glow", shadow: false });
      b.box(-2.62, 14.8, 3, 0.06, 0.8, 4, CYAN, { m: "glow", shadow: false });
      b.box(-2.62, 13.3, 3, 0.06, 0.8, 5.4, GOLD, { m: "glow", shadow: false });
      b.box(-3.6, 10.6, 0, 2.4, 0.22, 13.6, 0x3b4058, { shadow: false });
      b.box(-4.75, 11.75, 0, 0.08, 0.1, 13.6, 0x9aa3ba, { shadow: false });
      for (let i = -3; i <= 3; i++) b.cyl(-4.75, 10.8, i * 2.2, 0.08, 1, 0x9aa3ba, { shadow: false });
      b.tower("Biển quảng cáo", -3.8, 10.82, 0);
    });
    const droneSpot = { x: -47, y: 12.6, z: 21 };
    b.at(droneSpot.x, droneSpot.z, -0.9, () => {
      // drone tuần tra đứng yên giữa trời
      b.cyl(0, droneSpot.y - 0.3, 0, 3.6, 0.3, 0x2a2e44, { sides: 8, shadow: false });
      b.torus(0, droneSpot.y - 0.16, 0, 3.8, LIME, { thick: 0.6, m: "glow", shadow: false });
      b.dome(0, droneSpot.y - 0.9, 0, 2.2, 0.6, 0x3b4058, { rz: Math.PI, shadow: false });
      b.ball(0, droneSpot.y - 1.15, 0, 0.7, CYAN, { m: "glow", shadow: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.rod(sx * 1.2, droneSpot.y - 0.2, sz * 1.2, sx * 3.1, droneSpot.y + 0.3, sz * 3.1, 0.22, 0x3b4058, { shadow: false });
        b.cyl(sx * 3.1, droneSpot.y + 0.2, sz * 3.1, 0.5, 0.5, 0x2a2e44, { shadow: false });
        b.torus(sx * 3.1, droneSpot.y + 0.72, sz * 3.1, 2.7, 0x6e769a, { thick: 0.7, shadow: false });
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        if (i % 2 === 0) b.cyl(Math.cos(a) * 1.7, droneSpot.y, Math.sin(a) * 1.7, 0.07, 0.95, 0x9aa3ba, { shadow: false });
      }
      b.tower("Drone tuần tra", 0, droneSpot.y, 0);
    });
    const props = b.at(droneSpot.x, droneSpot.z, -0.9, () =>
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) =>
          b.group(sx * 3.1, droneSpot.y + 0.74, sz * 3.1, () => {
            b.box(0, 0, 0, 2.5, 0.04, 0.24, 0xeaf0ff, { shadow: false });
            b.box(0, 0, 0, 0.24, 0.04, 2.5, 0xeaf0ff, { shadow: false });
          }),
        ),
      ),
    );
    b.animate((t) => {
      props.forEach((p, i) => (p.rotation.y = t * (i % 2 ? 26 : -26)));
    });

    // ---- chỉ giữ mặt mái và mặt cầu, phần còn lại nhìn xuyên xuống phố
    g.keepOnly([
      { x: (A.x0 + A.x1) / 2, z: (A.z0 + A.z1) / 2, w: A.x1 - A.x0, d: A.z1 - A.z0 },
      { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2, w: B.x1 - B.x0, d: B.z1 - B.z0 },
      { x: (Cc.x0 + Cc.x1) / 2, z: (Cc.z0 + Cc.z1) / 2, w: Cc.x1 - Cc.x0, d: Cc.z1 - Cc.z0 },
      { x: 1, z: -18, w: 6.4, d: 3 },
      { x: 1, z: -4, w: 6.4, d: 3 },
      { x: -14, z: 11, w: 3, d: 6.4 },
      { x: 18, z: 8, w: 3.2, d: 12.4 },
    ]);
  },
};
