import type * as THREE from "three";
import { shadeHex } from "../../core/math";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { bench, bush, C, clouds, hedge, hills, lamp, S, scatter, stall, tree, tuft } from "../props";

const PAVE = S.stone(0xf6e3c2, 0xe6cfa6, "Gạch lát");
const PLAZA = S.stone(0xffd9e3, 0xf7b8c8, "Quảng trường hồng");
const CANDY = [0xff6f91, 0xffc75f, 0x4fd1c5, 0x8e6cff, 0x5bbfe8, 0xf9f871];

/** Vòng đu quay khổng lồ: bánh xe quay thật, cabin luôn treo thẳng đứng. */
function ferrisWheel(b: MapBuilder, x: number, z: number) {
  const R = 15;
  const H = 18.5;
  b.at(x, z, 0, () => {
    for (const s of [-1, 1]) {
      b.rod(-8, 0, s * 2.6, 0, H, s * 1.3, 0.6, 0xf6f1e6, { m: "soft" });
      b.rod(8, 0, s * 2.6, 0, H, s * 1.3, 0.6, 0xf6f1e6, { m: "soft" });
      b.rod(-4.2, H * 0.48, s * 1.95, 4.2, H * 0.48, s * 1.95, 0.3, 0xf6f1e6, { m: "soft", shadow: false });
      b.rbox(-8, 0, s * 2.6, 1.8, 0.7, 1.8, 0x5b6c8f);
      b.rbox(8, 0, s * 2.6, 1.8, 0.7, 1.8, 0x5b6c8f);
    }
    b.cyl(0, H - 0.6, 0, 1.2, 3.6, 0xff6f91, { rx: Math.PI / 2, m: "gloss" });
    b.rbox(0, 0, 0, 13, 0.5, 4.4, 0xffc75f);
    b.rbox(0, 0.5, 0, 5, 1.3, 3.2, 0x4fd1c5, { m: "soft" });
    b.prism(0, 1.8, 0, 6, 1.2, 3.8, 0xff6f91);
  });
  const cabins: THREE.Group[] = [];
  const wheel = b.at(x, z, 0, () =>
    b.group(0, H, 0, () => {
      const N = 24;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2;
        const a1 = ((i + 1) / N) * Math.PI * 2;
        for (const zz of [-0.9, 0.9]) {
          b.rod(Math.cos(a0) * R, Math.sin(a0) * R, zz, Math.cos(a1) * R, Math.sin(a1) * R, zz, 0.32, i % 2 ? 0xff6f91 : 0xfaf6ec, { m: "soft", shadow: false });
          b.rod(Math.cos(a0) * R * 0.55, Math.sin(a0) * R * 0.55, zz, Math.cos(a1) * R * 0.55, Math.sin(a1) * R * 0.55, zz, 0.16, 0xfaf6ec, { shadow: false });
        }
        if (i % 2 === 0) b.ball(Math.cos(a0) * R, Math.sin(a0) * R, 1.1, 0.5, CANDY[(i / 2) % CANDY.length], { m: "glow", shadow: false });
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        for (const zz of [-0.9, 0.9]) b.rod(0, 0, zz, Math.cos(a) * R, Math.sin(a) * R, zz, 0.14, 0xfaf6ec, { shadow: false });
        b.rod(Math.cos(a) * R, Math.sin(a) * R, -0.9, Math.cos(a) * R, Math.sin(a) * R, 0.9, 0.2, 0x5b6c8f, { shadow: false });
      }
      b.cyl(0, -0.9, 0, 2.6, 1.8, 0xffc75f, { rx: Math.PI / 2, m: "gloss" });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const color = CANDY[i % CANDY.length];
        cabins.push(
          b.group(Math.cos(a) * R, Math.sin(a) * R, 0, () => {
            b.rod(0, 0, 0, 0, -0.7, 0, 0.1, 0x5b6c8f, { shadow: false });
            b.pillow(0, -2.5, 0, 2, 1.1, 1.7, color, { m: "soft" });
            b.box(0, -1.45, 0, 1.7, 0.7, 1.45, 0xcdeeff, { m: "glass", shadow: false });
            b.dome(0, -0.95, 0, 2.1, 0.55, shadeHex(color, -0.15));
          }),
        );
      }
    }),
  );
  for (const c of cabins) wheel.add(c);
  b.animate((t) => {
    wheel.rotation.z = t * 0.09;
    for (const c of cabins) c.rotation.z = -wheel.rotation.z;
  });
}

function carousel(b: MapBuilder, x: number, z: number) {
  const surf = S.fabric(0xff6f91, 0xfff3d6, "Đu quay ngựa gỗ");
  b.prop();
  b.at(x, z, 0, () => {
    b.cyl(0, 0, 0, 9.4, 0.45, 0xffc75f);
    b.cyl(0, 0.45, 0, 8.8, 0.12, 0xfff3d6);
    b.cyl(0, 0.5, 0, 1.5, 4.2, 0xfff3d6, { m: "soft" });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.box(Math.cos(a) * 0.78, 1.2, Math.sin(a) * 0.78, 0.5, 2.4, 0.06, 0x9fd8f5, { ry: -a + Math.PI / 2, m: "gloss", shadow: false });
    }
    // mái sọc
    b.cone(0, 4.6, 0, 10.2, 2.6, 0xff6f91);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.rod(0, 7.25, 0, Math.cos(a) * 5.05, 4.68, Math.sin(a) * 5.05, 0.75, 0xfff3d6, { shadow: false });
      b.ball(Math.cos(a) * 5, 4.5, Math.sin(a) * 5, 0.36, CANDY[i % CANDY.length], { m: "glow", shadow: false });
    }
    b.cyl(0, 4.4, 0, 10.2, 0.32, 0xffc75f);
    b.ball(0, 7.5, 0, 0.7, 0xffc75f, { m: "metal" });
    b.solidCyl(0, 0, 9.2, 4.6, surf);
  });
  const spin = b.at(x, z, 0, () =>
    b.group(0, 0.58, 0, () => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 ? 3.5 : 2.5;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r;
        const color = CANDY[i % CANDY.length];
        const lift = i % 2 ? 0.5 : 0.15;
        b.cyl(px, 0, pz, 0.1, 3.9, 0xf2c14e, { m: "metal", shadow: false });
        b.at(px, pz, Math.PI - a, () => {
          b.ell(0, 1.05 + lift, 0, 0.62, 0.62, 1.35, 0xfff8ec, { m: "soft" });
          b.ell(0, 1.55 + lift, 0.62, 0.42, 0.72, 0.5, 0xfff8ec, { m: "soft", rx: 0.5 });
          b.ell(0, 1.78 + lift, 0.84, 0.36, 0.34, 0.6, 0xfff8ec, { m: "soft" });
          b.rbox(0, 1.25 + lift, -0.05, 0.68, 0.16, 0.6, color, { shadow: false });
          b.blob(0, 1.6 + lift, 0.36, 0.16, 0.56, 0.3, color, { shadow: false });
          b.blob(0, 1.1 + lift, -0.72, 0.18, 0.5, 0.26, color, { shadow: false });
          for (const sx of [-0.2, 0.2]) {
            b.cyl(sx, 0.28 + lift, 0.36, 0.14, 0.62, 0xfff8ec, { shadow: false });
            b.cyl(sx, 0.28 + lift, -0.4, 0.14, 0.62, 0xfff8ec, { shadow: false });
          }
        });
      }
    }),
  );
  b.animate((t) => {
    spin.rotation.y = t * 0.32;
  });
}

function circusTent(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.at(x, z, 0, () => {
    b.cyl(0, 0, 0, 11.6, 3, 0xfff3d6, { m: "soft" });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      b.box(Math.cos(a) * 5.74, 0, Math.sin(a) * 5.74, 1.35, 3, 0.16, 0xe8574f, { ry: -a + Math.PI / 2, m: "soft", shadow: false });
      b.rod(0, 8.9, 0, Math.cos(a) * 6.3, 3.05, Math.sin(a) * 6.3, 1.1, i % 2 ? 0xfff3d6 : 0xe8574f, { m: "soft", shadow: false });
      b.cone(Math.cos(a) * 6.25, 2.55, Math.sin(a) * 6.25, 0.8, 0.6, i % 2 ? 0xffc75f : 0x4fd1c5, { rz: Math.PI, shadow: false });
    }
    b.cone(0, 3, 0, 12.8, 6, 0xe8574f, { m: "soft" });
    b.cyl(0, 9, 0, 0.12, 1.6, C.black, { shadow: false });
    b.box(0.5, 10, 0, 0.9, 0.5, 0.05, 0xffc75f, { shadow: false, m: "soft" });
    // cửa lều
    b.prism(0, 0, 5.75, 2.6, 2.7, 0.5, 0x3a2a4d, { shadow: false });
    b.solidCyl(0, 0, 11.8, 6.4, S.fabric(0xe8574f, 0xfff3d6, "Lều xiếc"));
  });
}

function teacups(b: MapBuilder, x: number, z: number) {
  const g = b.ground;
  g.circle(x, z, 6.2, 0xfff3d6);
  g.circle(x, z, 5.8, 0xbfe9e4, { surface: S.plastic(0xbfe9e4, 0xfff3d6, "Sàn tách trà") });
  g.ring(x, z, 3.6, 0.3, 0xfff3d6, 0.9);
  b.prop();
  b.at(x, z, 0, () => {
    b.ball(0, 1.1, 0, 2.2, 0xfff8ec, { m: "gloss" });
    b.cyl(0, 0, 0, 1.6, 0.5, 0xffc75f);
    b.cyl(0, 2.05, 0, 0.9, 0.2, 0xff6f91);
    b.ball(0, 2.4, 0, 0.36, 0xffc75f, { m: "metal" });
    b.rod(0.9, 1.3, 0, 1.75, 1.95, 0, 0.32, 0xfff8ec, { m: "gloss" });
    b.torus(-1.25, 1.15, 0, 1.1, 0xfff8ec, { rx: Math.PI / 2, fat: true, thick: 0.5 });
    for (const a of [0.4, 1.6, 2.9, 4.1, 5.3]) b.ball(Math.cos(a) * 1.02, 1.1 + Math.sin(a * 3) * 0.3, Math.sin(a) * 1.02, 0.34, 0xff6f91, { shadow: false, m: "soft" });
    b.solidCyl(0, 0, 2.3, 2.5, S.plastic(0xfff8ec, 0xff6f91, "Ấm trà"));
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const color = CANDY[i % CANDY.length];
    b.prop();
    b.at(x + Math.cos(a) * 4.1, z + Math.sin(a) * 4.1, a * 2, () => {
      b.cyl(0, 0, 0, 2.3, 0.1, 0xfff8ec, { m: "gloss" });
      b.taper(0, 0.1, 0, 2, 1.15, color, { rz: Math.PI, m: "gloss" });
      b.cyl(0, 1.2, 0, 2.02, 0.08, 0xfff8ec, { shadow: false });
      b.torus(1.15, 0.7, 0, 0.8, color, { rx: Math.PI / 2, fat: true, thick: 0.5 });
      b.cyl(0, 0.5, 0, 0.5, 0.75, 0xf2c14e, { m: "metal", shadow: false });
      b.solidCyl(0, 0, 2, 1.25, S.plastic(color, 0xfff8ec, "Tách trà"));
    });
  }
}

function bumperCar(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.pillow(0, 0.1, 0, 1.9, 0.5, 2.5, 0x3a3f52);
    b.pillow(0, 0.3, 0, 1.6, 0.75, 2.2, color, { m: "gloss" });
    b.pillow(0, 0.85, -0.55, 1.2, 0.5, 0.5, shadeHex(color, -0.2));
    b.torus(0, 1.05, 0.25, 0.5, 0x24232b, { rx: 1.1, fat: true, thick: 0.5, shadow: false });
    b.ball(-0.55, 0.62, 1.05, 0.26, 0xfff8c0, { m: "glow", shadow: false });
    b.ball(0.55, 0.62, 1.05, 0.26, 0xfff8c0, { m: "glow", shadow: false });
    b.cyl(0, 0.9, -0.95, 0.06, 2.3, 0x9aa3b0, { m: "metal", shadow: false });
    b.ball(0, 3.2, -0.95, 0.2, 0xffc75f, { m: "glow", shadow: false });
    b.solid(0, 0, 1.8, 2.4, 1.1, S.plastic(color, 0x3a3f52, "Xe điện đụng"));
  });
}

function gift(b: MapBuilder, x: number, z: number, s: number, color: number, ribbon: number, ry = 0) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, s, s, s, color, { m: "soft" });
    b.box(0, 0, 0, s + 0.04, s + 0.02, s * 0.2, ribbon, { shadow: false });
    b.box(0, 0, 0, s * 0.2, s + 0.02, s + 0.04, ribbon, { shadow: false });
    b.ell(-s * 0.2, s + 0.14, 0, s * 0.4, s * 0.26, s * 0.22, ribbon, { m: "soft", rz: 0.4 });
    b.ell(s * 0.2, s + 0.14, 0, s * 0.4, s * 0.26, s * 0.22, ribbon, { m: "soft", rz: -0.4 });
    b.solid(0, 0, s, s, s, S.plastic(color, ribbon, "Hộp quà"));
  });
}

function balloonCart(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.35, 0, 1.6, 0.8, 0.95, 0xfff3d6, { m: "soft" });
    b.box(0, 1.15, 0, 1.75, 0.08, 1.1, 0xff6f91);
    for (const sz of [-0.52, 0.52]) b.torus(-0.4, 0.38, sz, 0.76, 0x3a3f52, { rx: Math.PI / 2, fat: true, thick: 0.45 });
    b.cyl(0.6, 0, 0.3, 0.1, 0.4, 0x3a3f52);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const bx = Math.cos(a) * 0.45 + 0.1;
      const bz = Math.sin(a) * 0.35;
      const by = 2.9 + (i % 3) * 0.42;
      b.rod(0.1, 1.2, 0, bx, by - 0.3, bz, 0.02, 0xfaf6ec, { shadow: false });
      b.ell(bx, by, bz, 0.52, 0.64, 0.52, CANDY[i % CANDY.length], { m: "gloss" });
    }
    b.solid(0, 0, 1.7, 1.05, 1.25, S.plastic(0xfff3d6, 0xff6f91, "Xe bóng bay"));
  });
}

function iceCream(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.at(x, z, b.rng.range(0, 6), () => {
    b.cyl(0, 0, 0, 1.5, 0.3, 0xfff3d6);
    b.cone(0, 0.3, 0, 1.5, 2.3, 0xe9b872, { rz: Math.PI });
    b.ball(0, 3, 0, 1.5, 0xff9fb8, { m: "soft" });
    b.ball(0, 3.95, 0, 1.2, 0xfff3d6, { m: "soft" });
    b.ball(0, 4.7, 0, 0.9, 0x9be3c9, { m: "soft" });
    b.ball(0, 5.25, 0, 0.32, 0xe8574f, { m: "gloss" });
    b.solidCyl(0, 0, 1.5, 4.9, S.plastic(0xff9fb8, 0xe9b872, "Kem khổng lồ"));
  });
}

function lollipop(b: MapBuilder, x: number, z: number, color: number, h = 3) {
  b.prop();
  b.cyl(x, 0, z, 0.14, h, 0xfaf6ec);
  b.cyl(x, h - 0.1, z, 1.3, 0.24, color, { rx: Math.PI / 2, m: "gloss" });
  b.torus(x, h + 0.55, z, 0.8, 0xfaf6ec, { rx: Math.PI / 2, thick: 1.4, shadow: false });
  b.solidCyl(x, z, 0.34, h + 1.2, S.plastic(color, 0xfaf6ec, "Kẹo mút"), { vision: false });
}

function bunting(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, h = 3.6) {
  for (const [px, pz] of [
    [x1, z1],
    [x2, z2],
  ]) {
    b.prop();
    b.cyl(px, 0, pz, 0.16, h + 0.2, 0xfaf6ec);
    b.ball(px, h + 0.3, pz, 0.3, 0xffc75f, { m: "metal", shadow: false });
    b.solidCyl(px, pz, 0.3, h, null, { vision: false });
  }
  const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.9);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const sag = Math.sin(t * Math.PI) * 0.7;
    b.cone(x1 + (x2 - x1) * t, h - sag - 0.55, z1 + (z2 - z1) * t, 0.5, 0.55, CANDY[i % CANDY.length], { rz: Math.PI, ry, shadow: false, m: "soft" });
  }
  b.rod(x1, h, z1, (x1 + x2) / 2, h - 0.7, (z1 + z2) / 2, 0.03, 0xfaf6ec, { shadow: false });
  b.rod((x1 + x2) / 2, h - 0.7, (z1 + z2) / 2, x2, h, z2, 0.03, 0xfaf6ec, { shadow: false });
}

function ticketBooth(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, 2.4, 2.5, 2.2, color, { m: "soft" });
    b.box(0, 1.1, 1.12, 1.5, 0.9, 0.08, 0x2f3a55, { shadow: false });
    b.box(0, 1, 1.25, 1.8, 0.1, 0.4, 0xfff3d6);
    b.prism(0, 2.5, 0, 3, 1, 2.8, 0xfff3d6, { ry: Math.PI / 2 });
    for (let i = 0; i < 5; i++) b.ball(-1 + i * 0.5, 2.62, 1.18, 0.22, CANDY[i], { m: "glow", shadow: false });
    b.solid(0, 0, 2.4, 2.2, 3, S.plastic(color, 0xfff3d6, "Quầy vé"));
  });
}

export const PARK: MapDefinition = {
  id: "park",
  name: "Wonder Park",
  subtitle: "Công viên kỳ diệu",
  description:
    "Vòng đu quay khổng lồ, đu quay ngựa gỗ, lều xiếc và tách trà xoay. Màu sắc rực rỡ giúp nguỵ trang dễ, nhưng khoảng trống rộng nên di chuyển rất lộ.",
  difficulty: 2,
  features: ["Hộp quà & xe bóng bay", "Tách trà, xe điện đụng", "Lều xiếc sọc đỏ trắng"],
  icon: "🎡",
  swatch: [0xff6f91, 0xffc75f, 0x4fd1c5],
  hx: 40,
  hz: 34,
  groundHalf: 92,
  base: S.grass(0x7ccf5c, 0x66bd4a),
  apron: 0x74c754,
  lighting: {
    sky: { top: 0x4aa8ff, horizon: 0xffe6f1, bottom: 0xa8e07f },
    sun: { color: 0xfff1d0, intensity: 2.75, dir: [-0.45, 0.8, 0.45] },
    hemi: { sky: 0xd9ecff, ground: 0xffc9d6, intensity: 0.9 },
    fog: { color: 0xe4f0ff, near: 130, far: 560 },
    exposure: 0.98,
    env: 0.42,
  },
  ambient: { kind: "bubbles", color: 0xffffff, count: 80 },
  seed: 202,
  build(b) {
    const g = b.ground;
    b.spawn = { x: 0, z: 12 };

    // ---- mặt đất: lối đi lát gạch kem quanh quảng trường hồng
    g.speckle(-70, -70, 140, 140, 0x9de07a, 900, 0.5, 1.7, 0.25);
    const ring = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      ring.push({ x: Math.cos(a) * 24, z: Math.sin(a) * 19 });
    }
    g.path(ring, 4.4, PAVE.a, { surface: PAVE, edge: PAVE.b });
    g.path([{ x: 0, z: 34 }, { x: 0, z: 0 }], 5, PAVE.a, { surface: PAVE, edge: PAVE.b });
    g.path([{ x: -40, z: 2 }, { x: -24, z: 0 }, { x: 24, z: 0 }, { x: 40, z: -3 }], 4, PAVE.a, { surface: PAVE, edge: PAVE.b });
    g.path([{ x: 0, z: 0 }, { x: 0, z: -34 }], 4, PAVE.a, { surface: PAVE, edge: PAVE.b });
    g.circle(0, 0, 9.6, PAVE.b);
    g.circle(0, 0, 9, PLAZA.a, { surface: PLAZA });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.circle(Math.cos(a) * 7.4, Math.sin(a) * 7.4, 0.55, i % 2 ? 0xfff3d6 : 0xff9fb8);
    }
    g.ring(0, 0, 6.2, 0.25, PLAZA.b, 0.9);
    g.tiles(0, 17, 5, 34, 1.25, PAVE.b, 0.5);
    g.tiles(0, -17, 4, 34, 1.25, PAVE.b, 0.5);

    // ---- trò chơi lớn
    carousel(b, 0, 0);
    circusTent(b, -25, -19);
    teacups(b, 24.5, -19);

    // sân xe điện đụng
    g.rect(25, 17, 17, 12, 0xffc75f, { radius: 1.2 });
    g.rect(25, 17, 15.8, 10.8, 0x5a6079, { radius: 0.9, surface: S.concrete(0x5a6079, 0x4a5067, "Sàn xe điện") });
    g.stripes(25, 11.9, 15.8, 0.6, 0xffc75f, 0x3a3f52, 0.6);
    g.stripes(25, 22.1, 15.8, 0.6, 0xffc75f, 0x3a3f52, 0.6);
    bumperCar(b, 20.5, 14.5, 0.6, 0xff6f91);
    bumperCar(b, 26, 15.5, -1.2, 0x4fd1c5);
    bumperCar(b, 30.5, 14.2, 2.3, 0xffc75f);
    bumperCar(b, 22.5, 19.6, 2.8, 0x8e6cff);
    bumperCar(b, 29, 20, -0.4, 0x5bbfe8);

    // ---- khu trò chơi hội chợ (tây nam)
    stall(b, -30, 12, Math.PI / 2, 0x4fd1c5, C.white, [0xff6f91, 0xffc75f, 0x8e6cff]);
    stall(b, -30, 17.5, Math.PI / 2, 0xff6f91, C.white, [0xf9f871, 0x5bbfe8, 0xff9fb8]);
    stall(b, -24, 24.5, Math.PI, 0xffc75f, C.white, [0x4fd1c5, 0xff6f91, 0xfaf6ec]);
    stall(b, -17.5, 24.5, Math.PI, 0x8e6cff, C.white, [0xffc75f, 0xff9fb8, 0x9be3c9]);
    ticketBooth(b, -6.5, 28, Math.PI, 0xff9fb8);
    ticketBooth(b, 6.5, 28, Math.PI, 0x9be3c9);
    ticketBooth(b, 34, -6.5, -Math.PI / 2, 0xffc75f);

    // ---- đồ trang trí khổng lồ để nấp
    gift(b, -11, 9, 1.7, 0xff6f91, 0xfff3d6, 0.3);
    gift(b, -12.6, 10.6, 1.1, 0x4fd1c5, 0xffc75f, -0.4);
    gift(b, 11.5, -9.5, 1.8, 0x8e6cff, 0xffc75f, 0.5);
    gift(b, 13.2, -8, 1.2, 0xffc75f, 0xff6f91, 0.1);
    gift(b, 12, 9.2, 1.4, 0x5bbfe8, 0xfff3d6, 1);
    gift(b, -12, -9, 1.5, 0xf9f871, 0xff6f91, 0.8);
    gift(b, -35.5, -3.5, 1.6, 0x9be3c9, 0xff6f91, 0.2);
    gift(b, 35.5, 5.5, 1.5, 0xff9fb8, 0x8e6cff, 0.5);
    gift(b, -3.5, -24.5, 1.4, 0x4fd1c5, 0xfff3d6, 0.9);
    gift(b, 9.5, 21.5, 1.3, 0xff6f91, 0xffc75f, 0.2);
    gift(b, -16.5, -2.6, 1.2, 0xffc75f, 0x4fd1c5, 0.6);
    balloonCart(b, 5.5, 13.5, 0.4);
    balloonCart(b, -18.5, 6.5, 2);
    balloonCart(b, 15, -26, -0.6);
    balloonCart(b, -9.5, -27.5, 1.2);
    iceCream(b, 16.5, 5);
    iceCream(b, -16, -10.5);
    iceCream(b, 36, 26);
    for (const [lx, lz, c] of [
      [-6, 16, 0xff6f91], [6.2, 18.5, 0x4fd1c5], [-36, 24, 0xffc75f], [-36.5, -26, 0x8e6cff], [36.5, -27.5, 0xff6f91],
      [10, -22, 0xffc75f], [-9, -19.5, 0x5bbfe8], [18, 27, 0x8e6cff], [-20, 0.2, 0xff9fb8], [36.5, 10.5, 0x4fd1c5],
    ] as const) lollipop(b, lx, lz, c, 2.6 + ((lx + 40) % 3) * 0.4);
    bunting(b, -13.5, 14.5, -3.8, 21.5);
    bunting(b, 13.5, 10.8, 4, 22);
    bunting(b, -14, -13.5, -5, -21.5);
    bench(b, 4.6, 6.6, -2.5, 0xff9fb8);
    bench(b, -4.6, 6.8, 2.5, 0x9be3c9);
    bench(b, 4.8, -6.8, -0.6, 0xffc75f);
    bench(b, -4.8, -6.6, 0.6, 0x5bbfe8);
    bench(b, -21, 12.4, Math.PI / 2);
    bench(b, 15.5, -12.5, 0.3);
    for (const [lx, lz] of [[-8, -8], [8, -8], [-8, 8], [8, 8], [-24, 6], [24, 4.5], [0, -24], [0, 24.5], [-30, -8], [31, -10]]) lamp(b, lx, lz, { color: 0xfff0b8, pole: 0xfaf6ec });

    // ---- cây xanh, bụi, hàng rào cây
    hedge(b, -38, -10.5, -32, -10.5, 1.3, 0x58b948);
    hedge(b, 14, -30, 21, -31, 1.25, 0x63c050);
    hedge(b, -21.5, 18.2, -21.5, 21.6, 1.2, 0x58b948);
    hedge(b, 14.5, 12.5, 14.5, 21.5, 1.25, 0x63c050);
    hedge(b, 35.8, 12, 35.8, 21, 1.2, 0x58b948);
    hedge(b, -13, 30.5, -6, 31.5, 1.2, 0x63c050);
    const trees: [number, number, number][] = [
      [-37, 31, 1.1], [-28, 30.5, 1], [13.5, 31, 1.05], [37, 31, 1.15], [-37.5, -31, 1.1], [-12, -31, 1], [8, -31, 1.05],
      [37.5, -31.5, 1.1], [-37.5, 5, 1], [37.5, -0.5, 1.05], [-12, 16.5, 0.9], [15.5, -3, 0.9],
    ];
    trees.forEach(([tx, tz, ts], i) => tree(b, tx, tz, { s: ts, kind: i % 3 === 0 ? "blossom" : "round", leaf: i % 3 === 1 ? 0x6fd0b0 : undefined }));
    for (const [bx, bz, bs] of [[-32, 26, 1], [-14.5, 27.2, 0.9], [33, 29, 1], [-33, -13.5, 0.95], [30, -27, 1], [5, -28.5, 0.9], [-5.5, 22, 0.85], [19.5, 8.5, 0.9], [-36, -19, 1], [37, -16, 0.95]]) bush(b, bx, bz, bs);
    scatter(b, 70, 0, 0, 78, 66, (px, pz) => {
      if (g.surfaceAt(px, pz) === g.base && !b.colliders.nearestSurface(px, pz, 0.7)) tuft(b, px, pz, 0x9be07a, b.rng.chance(0.6) ? b.rng.pick(CANDY) : undefined);
    });

    // ---- rào viền kẹo
    const E = 39.6;
    const F = 33.6;
    const post = (px: number, pz: number, i: number) => {
      b.cyl(px, 0, pz, 0.3, 1.25, i % 2 ? 0xfaf6ec : 0xff6f91, { m: "soft" });
      b.ball(px, 1.35, pz, 0.4, CANDY[i % CANDY.length], { m: "gloss", shadow: false });
    };
    let k = 0;
    for (let x = -E; x <= E + 0.1; x += 3.6) {
      post(x, -F, k++);
      if (Math.abs(x) > 3.5) post(x, F, k++);
    }
    for (let z = -F + 3.36; z < F - 0.1; z += 3.36) {
      post(-E, z, k++);
      post(E, z, k++);
    }
    for (const s of [-1, 1]) {
      b.beam(-E, s * F, E, s * F, 0.75, 0.08, 0.12, 0xfaf6ec, { shadow: false });
      b.beam(s * E, -F, s * E, F, 0.75, 0.08, 0.12, 0xfaf6ec, { shadow: false });
    }

    // ---- bên ngoài: vòng đu quay, đường ray tàu lượn, bóng bay
    ferrisWheel(b, 0, -49);
    b.at(-56, -6, 0, () => {
      // tàu lượn siêu tốc (trang trí)
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        pts.push([Math.sin(t * Math.PI * 2) * 5, 5 + Math.sin(t * Math.PI * 4) * 4 + Math.cos(t * Math.PI * 2) * 2.5, -32 + t * 64]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay, az] = pts[i];
        const [bx, by, bz] = pts[i + 1];
        b.rod(ax - 0.5, ay, az, bx - 0.5, by, bz, 0.22, 0xff6f91, { m: "soft", shadow: false });
        b.rod(ax + 0.5, ay, az, bx + 0.5, by, bz, 0.22, 0xff6f91, { m: "soft", shadow: false });
        if (i % 3 === 0) b.rod(ax, 0, az, ax, ay, az, 0.28, 0xfaf6ec, { shadow: false });
      }
      b.pillow(pts[14][0], pts[14][1] + 0.1, pts[14][2], 1.3, 0.9, 2.6, 0x4fd1c5, { m: "gloss" });
      b.pillow(pts[16][0], pts[16][1] + 0.1, pts[16][2], 1.3, 0.9, 2.6, 0xffc75f, { m: "gloss" });
    });
    const floaters = b.group(0, 0, 0, () => {
      for (let i = 0; i < 26; i++) {
        const a = b.rng.range(0, Math.PI * 2);
        const r = b.rng.range(48, 110);
        const y = b.rng.range(14, 46);
        b.ell(Math.cos(a) * r, y, Math.sin(a) * r, 1.9, 2.3, 1.9, b.rng.pick(CANDY), { m: "gloss", shadow: false });
        b.rod(Math.cos(a) * r, y - 1.1, Math.sin(a) * r, Math.cos(a) * r + 0.2, y - 3.6, Math.sin(a) * r, 0.04, 0xfaf6ec, { shadow: false });
      }
    });
    b.animate((t) => {
      floaters.position.y = Math.sin(t * 0.4) * 1.2;
      floaters.rotation.y = t * 0.006;
    });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = 1 + b.rng.range(0.05, 0.3);
      const px = Math.cos(a) * 50 * r;
      const pz = Math.sin(a) * 44 * r;
      if (Math.abs(px) < 20 && pz < -34) continue;
      if (px < -46 && Math.abs(pz + 6) < 36) continue;
      if (Math.abs(px) < 12 && pz > 34) continue;
      tree(b, px, pz, { s: b.rng.range(1.1, 1.6), kind: b.rng.pick(["round", "blossom", "tall"]) });
    }
    hills(b, 12, 180, 0x7fce5e);
    clouds(b, 16, 330, 75, 135, 0xfff4fa);

    // ---- đài quan sát
    b.at(0, -42, 0, () => {
      // sàn quan sát trước vòng đu quay
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.3, 1.3]) b.cyl(sx, 0, sz, 0.3, 10.8, 0xfaf6ec, { m: "soft" });
      b.rbox(0, 10.6, 0, 4.4, 0.3, 3.6, 0xffc75f);
      for (const sx of [-2.1, 2.1]) b.box(sx, 11.6, 0, 0.08, 0.1, 3.5, 0xfaf6ec, { shadow: false });
      b.box(0, 11.6, 1.7, 4.3, 0.1, 0.08, 0xfaf6ec, { shadow: false });
      for (const sx of [-2.1, 2.1]) for (const sz of [-1.7, 1.7]) b.cyl(sx, 10.9, sz, 0.1, 2.5, 0xfaf6ec, { shadow: false });
      b.pyramid(0, 13.4, 0, 5.2, 1.3, 4.4, 0xff6f91);
      b.tower("Vòng đu quay", 0, 10.9, 0.3);
    });
    b.at(48, 7, 0, () => {
      // tháp rơi tự do
      b.rbox(0, 0, 0, 5, 1, 5, 0x5b6c8f);
      b.cyl(0, 1, 0, 1.7, 23, 0xfaf6ec, { m: "soft" });
      for (let i = 0; i < 7; i++) b.cyl(0, 2.5 + i * 3.2, 0, 1.78, 0.5, i % 2 ? 0xff6f91 : 0x4fd1c5, { shadow: false });
      b.torus(0, 12, 0, 6, 0xffc75f, { fat: true, thick: 0.7 });
      b.cyl(0, 11.55, 0, 5.4, 0.3, 0x5b6c8f);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        b.pillow(Math.cos(a) * 2.75, 12.1, Math.sin(a) * 2.75, 0.6, 1, 0.6, CANDY[i % CANDY.length], { shadow: false });
      }
      b.ball(0, 24.8, 0, 1.6, 0xffc75f, { m: "glow" });
      b.tower("Tháp rơi", -2.2, 11.85, 0);
    });
    b.at(0, 41, 0, () => {
      // cổng chào
      for (const sx of [-5.5, 5.5]) {
        b.rbox(sx, 0, 0, 2.6, 8.4, 2.6, 0xff9fb8, { m: "soft" });
        b.rbox(sx, 0, 0, 3, 0.8, 3, 0xffc75f);
        b.cone(sx, 10.8, 0, 3.2, 2.6, 0x4fd1c5);
        b.cyl(sx, 8.4, 0, 2.2, 2.4, 0xfff3d6, { m: "soft" });
        b.ball(sx, 13.6, 0, 0.5, 0xffc75f, { m: "metal" });
      }
      b.rbox(0, 8.1, 0, 9, 0.5, 3, 0xffc75f);
      b.rbox(0, 6.2, -0.2, 8.4, 1.8, 0.5, 0x8e6cff, { m: "soft" });
      for (let i = 0; i < 9; i++) b.ball(-3.6 + i * 0.9, 7.1, -0.55, 0.5, CANDY[i % CANDY.length], { m: "glow", shadow: false });
      for (const sx of [-4.2, 4.2]) b.box(sx, 9.55, 0, 0.1, 0.12, 2.8, 0xfaf6ec, { shadow: false });
      b.box(0, 9.55, -1.4, 8.4, 0.12, 0.1, 0xfaf6ec, { shadow: false });
      b.tower("Cổng chào", 0, 8.6, -0.4);
    });
  },
};
