import { shadeHex } from "../../core/math";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { barrel, bush, clouds, crate, rock, S, scatter } from "../props";

const SAND = S.sand(0xf3dfae, 0xe2c88a, "Cát");
const WET = S.sand(0xdcc48e, 0xc9ad74, "Cát ướt");
const DECK = S.wood(0xc99a63, 0xa97c49, "Sàn gỗ");
const TILE = S.stone(0xf4f1e8, 0xcfe7ea, "Gạch hồ bơi");
const LAWN = S.grass(0x7ed06a, 0x63ba53, "Thảm cỏ");
const SUMMER = [0xff6b6b, 0xffd23f, 0x2ec4b6, 0xff9f43, 0x4cc9f0, 0xf78fb3];

function palm(b: MapBuilder, x: number, z: number, s = 1, lean = 0.22) {
  const trunk = 0xa9794e;
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    const segs = 7;
    let px = 0;
    let py = 0;
    for (let i = 0; i < segs; i++) {
      const nx = px + Math.sin(lean * (i / segs) * 2.2) * 0.42;
      const ny = py + 0.86;
      b.rod(px, py, 0, nx, ny, 0, 0.5 - i * 0.03, i % 2 ? trunk : shadeHex(trunk, -0.1));
      px = nx;
      py = ny;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const leaf = i % 2 ? 0x4fb357 : 0x3f9f4c;
      b.ell(px + c * 1.25, py + 0.05, sn * 1.25, 2.7, 0.16, 0.95, leaf, { ry: -a, rz: -0.32 });
      b.ell(px + c * 2.6, py - 0.62, sn * 2.6, 1.7, 0.14, 0.7, shadeHex(leaf, 0.08), { ry: -a, rz: -0.85, shadow: false });
    }
    b.ball(px, py + 0.1, 0, 0.7, 0x3f9f4c);
    for (const a of [0.5, 2.6, 4.4]) b.ball(px + Math.cos(a) * 0.36, py - 0.34, Math.sin(a) * 0.36, 0.38, 0x7a5232, { shadow: false });
    b.solidCyl(0, 0, 0.62, 6, S.tree(0x4fb357, trunk, "Thân dừa"));
    b.solidCyl(px, 0, 4.4, 1.2, null, { y0: py - 0.7, solid: false });
  }, s);
}

function lounger(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.28, 0.25, 0.86, 0.14, 1.5, 0xfaf6ec);
    b.rbox(0, 0.42, 0.25, 0.8, 0.1, 1.44, color, { m: "soft" });
    b.rbox(0, 0.5, -0.78, 0.86, 0.14, 0.9, 0xfaf6ec, { rx: -0.75 });
    b.rbox(0, 0.62, -0.74, 0.8, 0.1, 0.84, color, { rx: -0.75, m: "soft" });
    for (const sx of [-0.36, 0.36]) for (const sz of [-0.6, 0.85]) b.cyl(sx, 0, sz, 0.08, 0.3, 0xc99a63);
    b.solid(0, 0, 0.9, 2.1, 0.95, S.fabric(color, 0xfaf6ec, "Ghế tắm nắng"));
  });
}

function umbrella(b: MapBuilder, x: number, z: number, color: number, alt = 0xfaf6ec) {
  b.prop();
  b.cyl(x, 0, z, 0.1, 2.75, 0xfaf6ec);
  b.cone(x, 2.35, z, 3.5, 0.82, color, { m: "soft" });
  for (let i = 0; i < 8; i += 2) {
    const a = (i / 8) * Math.PI * 2;
    b.rod(x, 3.2, z, x + Math.cos(a) * 1.72, 2.37, z + Math.sin(a) * 1.72, 0.52, alt, { shadow: false, m: "soft" });
  }
  b.ball(x, 3.22, z, 0.2, alt, { shadow: false });
  b.solidCyl(x, z, 0.3, 2.4, S.fabric(color, alt, "Dù che nắng"), { vision: false });
  b.solidCyl(x, z, 3.3, 0.7, null, { y0: 2.4, solid: false });
}

function bungalow(b: MapBuilder, x: number, z: number, ry: number, wall: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-2.2, 2.2]) for (const sz of [-1.8, 1.8]) b.cyl(sx, 0, sz, 0.3, 0.7, 0x8a633c);
    b.rbox(0, 0.55, 0.4, 5.6, 0.25, 5.4, DECK.a);
    b.rbox(0, 0.8, -0.3, 4.8, 2.6, 3.6, wall, { m: "soft" });
    b.cone(0, 3.3, -0.1, 7.6, 2.8, 0xd9b25f);
    b.cone(0, 3.05, -0.1, 8, 0.8, 0xc49a45, { shadow: false });
    b.ball(0, 6.1, -0.1, 0.4, 0xa97c49);
    b.rbox(0, 0.8, 1.53, 1, 1.9, 0.1, 0x8a633c, { shadow: false });
    for (const sx of [-1.55, 1.55]) {
      b.rbox(sx, 1.6, 1.53, 0.9, 0.9, 0.1, 0xfaf6ec, { shadow: false });
      b.box(sx, 1.68, 1.56, 0.7, 0.74, 0.08, 0x8fd8ee, { m: "gloss", shadow: false });
    }
    for (const sx of [-2.6, 2.6]) {
      b.cyl(sx, 0.8, 2.9, 0.12, 0.9, 0x8a633c);
      b.rod(sx, 1.6, 1.6, sx, 1.6, 2.9, 0.09, 0x8a633c, { shadow: false });
    }
    b.rod(-2.6, 1.6, 2.9, -0.8, 1.6, 2.9, 0.09, 0x8a633c, { shadow: false });
    b.rod(0.8, 1.6, 2.9, 2.6, 1.6, 2.9, 0.09, 0x8a633c, { shadow: false });
    b.rbox(0, 0, 3.4, 1.6, 0.3, 0.8, DECK.b);
    b.solid(0, -0.3, 4.9, 3.7, 4.4, S.plaster(wall, 0xd9b25f, "Nhà gỗ ven biển"));
    b.solid(0, 2.3, 5.6, 1.5, 0.82, null, { solid: true, vision: false });
  });
}

function tikiBar(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.cyl(0, 0, 0, 5, 1.1, 0xb8824a, { sides: 8 });
    b.cyl(0, 1.1, 0, 5.4, 0.14, 0xe3c39a, { sides: 8 });
    b.cyl(0, 1.2, 0, 0.5, 3, 0x8a633c);
    b.cone(0, 3.5, 0, 7.4, 2.4, 0xd9b25f);
    b.cone(0, 3.3, 0, 7.8, 0.7, 0xc49a45, { shadow: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.cyl(Math.cos(a) * 2.45, 1.24, Math.sin(a) * 2.45, 0.24, 0.42, SUMMER[i % 6], { m: "gloss", shadow: false });
      b.ball(Math.cos(a) * 3.55, 3.2, Math.sin(a) * 3.55, 0.3, SUMMER[(i + 2) % 6], { m: "glow", shadow: false });
    }
    b.solidCyl(0, 0, 5.2, 1.3, S.wood(0xb8824a, 0xe3c39a, "Quầy bar tre"));
    b.solidCyl(0, 0, 7, 1.6, null, { y0: 3.4, solid: false });
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5 + ry;
    const sx = x + Math.cos(a) * 3.6;
    const sz = z + Math.sin(a) * 3.6;
    b.prop();
    b.cyl(sx, 0, sz, 0.1, 0.8, 0x8a633c);
    b.cyl(sx, 0.78, sz, 0.62, 0.14, SUMMER[i % 6], { m: "soft" });
    b.solidCyl(sx, sz, 0.6, 0.92, S.plastic(SUMMER[i % 6], 0x8a633c, "Ghế quầy bar"), { vision: false });
  }
}

function surfboards(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.box(0, 0, 0, 4.2, 0.14, 0.5, 0x8a633c);
    for (const sx of [-2, 2]) b.cyl(sx, 0, 0, 0.14, 1.9, 0x8a633c);
    b.rod(-2, 1.7, 0, 2, 1.7, 0, 0.1, 0x8a633c, { shadow: false });
    for (let i = 0; i < 5; i++) {
      const c = SUMMER[i % 6];
      b.ell(-1.6 + i * 0.8, 1.35, 0.12, 0.62, 2.7, 0.1, c, { rx: -0.09, m: "gloss" });
      b.ell(-1.6 + i * 0.8, 1.35, 0.18, 0.12, 2.5, 0.04, 0xfaf6ec, { rx: -0.09, shadow: false });
    }
    b.solid(0, 0.05, 4.3, 0.55, 2.7, S.plastic(SUMMER[0], SUMMER[2], "Giá ván lướt sóng"));
  });
}

function boat(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.ell(0, 0.42, 0, 1.7, 0.95, 4.4, color, { m: "soft" });
    b.ell(0, 0.62, 0, 1.36, 0.6, 3.9, 0xe3c39a, { shadow: false });
    b.box(0, 0.68, 0.6, 1.3, 0.08, 0.28, 0xa97c49, { shadow: false });
    b.box(0, 0.68, -0.8, 1.25, 0.08, 0.28, 0xa97c49, { shadow: false });
    b.rod(-0.9, 0.9, -0.3, 0.9, 0.5, 1.5, 0.07, 0xa97c49, { shadow: false });
    b.ell(1.05, 0.44, 1.7, 0.3, 0.06, 0.6, 0xa97c49, { ry: 0.8, shadow: false });
    b.solid(0, 0, 1.7, 4.2, 0.95, S.wood(color, 0xe3c39a, "Thuyền gỗ"));
  });
}

function sandcastle(b: MapBuilder, x: number, z: number) {
  const c = 0xe6cc93;
  b.prop();
  b.at(x, z, b.rng.range(0, 6), () => {
    b.cyl(0, 0, 0, 3.4, 0.5, c, { sides: 8 });
    b.cyl(0, 0.5, 0, 1.9, 1.2, shadeHex(c, 0.05), { sides: 8 });
    b.cone(0, 1.7, 0, 2.1, 0.9, shadeHex(c, -0.08));
    for (const [tx, tz] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) {
      b.cyl(tx, 0, tz, 0.8, 1.3, c);
      b.cone(tx, 1.3, tz, 0.95, 0.6, shadeHex(c, -0.08));
    }
    b.cyl(0, 2.6, 0, 0.04, 0.7, 0x8a633c, { shadow: false });
    b.box(0.2, 3, 0, 0.4, 0.26, 0.03, 0xff6b6b, { shadow: false });
    b.solidCyl(0, 0, 3.2, 1.7, S.sand(c, shadeHex(c, -0.1), "Lâu đài cát"));
  });
}

function beachBall(b: MapBuilder, x: number, z: number, d = 1.5) {
  b.prop();
  b.ball(x, d / 2, z, d, 0xfaf6ec, { m: "gloss" });
  b.ell(x, d / 2, z, d * 1.01, d * 0.34, d * 1.01, 0xff6b6b, { m: "gloss", shadow: false });
  b.ell(x, d * 0.82, z, d * 0.72, d * 0.2, d * 0.72, 0x4cc9f0, { m: "gloss", shadow: false });
  b.solidCyl(x, z, d * 0.9, d, S.plastic(0xff6b6b, 0xfaf6ec, "Bóng bãi biển"));
}

function floatRing(b: MapBuilder, x: number, z: number, color: number, y = 0.18) {
  b.torus(x, y, z, 1.7, color, { fat: true, thick: 1.1, m: "gloss" });
  b.torus(x, y + 0.02, z, 1.72, 0xfaf6ec, { fat: true, thick: 0.5, shadow: false, ry: 0.5 });
}

export const ISLAND: MapDefinition = {
  id: "island",
  name: "Tropical Island",
  subtitle: "Đảo nhiệt đới",
  description:
    "Khu nghỉ dưỡng giữa biển ngọc: bãi cát trống trải, hàng dừa nghiêng, hồ bơi, nhà gỗ mái lá và quầy bar tre. Ít vật che nên nguỵ trang theo cát là cả một nghệ thuật.",
  difficulty: 4,
  features: ["Ghế tắm nắng & dù sọc", "Thuyền gỗ, ván lướt sóng", "Nhà gỗ và quầy bar tre"],
  icon: "🏝️",
  swatch: [0xf3dfae, 0x2ec4b6, 0xff6b6b],
  hx: 38,
  hz: 31,
  groundHalf: 110,
  base: SAND,
  apron: 0x24b5c8,
  lighting: {
    sky: { top: 0x1f8fe8, horizon: 0xbdf3f5, bottom: 0x3fd0d6 },
    sun: { color: 0xfff6dc, intensity: 3.5, dir: [0.3, 0.86, 0.38] },
    hemi: { sky: 0xd2f3ff, ground: 0xf0dca8, intensity: 1.15 },
    fog: { color: 0xc6f2f6, near: 150, far: 620 },
    exposure: 0.98,
    env: 0.55,
  },
  ambient: { kind: "motes", color: 0xffffff, count: 50 },
  seed: 505,
  build(b) {
    const g = b.ground;
    b.spawn = { x: -4, z: 14 };

    // ---- biển và đảo
    g.rect(0, 0, 220, 220, 0x24b5c8);
    g.speckle(-110, -110, 220, 220, 0x1ea3ba, 1500, 1, 3.4, 0.3);
    g.speckle(-110, -110, 220, 220, 0x4fd4dc, 900, 0.8, 2.6, 0.25);
    g.rect(0, 0, 104, 90, 0x5fdbe0, { radius: 34, alpha: 0.75 });
    g.rect(0, 0, 94, 80, 0x9cecea, { radius: 30, alpha: 0.85 });
    g.rect(0, 0, 87, 73, 0xfdfbf0, { radius: 26 });
    g.rect(0, 0, 84.5, 70.5, WET.a, { radius: 25, surface: WET });
    g.rect(0, 0, 78, 64, SAND.a, { radius: 21, surface: SAND });
    g.speckle(-39, -32, 78, 64, 0xe7cf96, 1300, 0.15, 0.55, 0.35);
    g.speckle(-39, -32, 78, 64, 0xfff1c9, 800, 0.12, 0.4, 0.4);
    // bốn góc bản đồ là biển: chặn lại để không ai đi bộ trên mặt nước
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.blocker(sx * 38, sz * 31, 20, 9.6, (sx * sz * Math.PI) / 4);

    // ---- lối ván gỗ, bãi cỏ quanh nhà
    g.rect(10, -19, 44, 15, LAWN.a, { radius: 5, surface: LAWN });
    g.speckle(-12, -26.5, 44, 15, 0x93dc7c, 260, 0.3, 0.9, 0.35);
    g.path([{ x: -30, z: 20 }, { x: -14, z: 10 }, { x: 0, z: 4 }, { x: 8, z: -8 }, { x: 10, z: -16 }], 2.6, DECK.a, { surface: DECK, edge: DECK.b });
    g.path([{ x: 8, z: -8 }, { x: 24, z: -10 }, { x: 33, z: -4 }], 2.4, DECK.a, { surface: DECK, edge: DECK.b });
    g.path([{ x: -30, z: 20 }, { x: -14, z: 10 }, { x: 0, z: 4 }, { x: 8, z: -8 }, { x: 10, z: -16 }], 2.6, DECK.b, { dash: [0.08, 0.5], alpha: 0.5 });

    // ---- hồ bơi
    g.rect(17, 9, 21, 15, TILE.a, { radius: 2.4, surface: TILE });
    g.tiles(17, 9, 21, 15, 1, 0xd5e6e6, 0.6);
    g.rect(17, 9, 15, 9.4, 0x35c9de, { radius: 2.2 });
    g.rect(17, 9, 13.6, 8, 0x5fdcec, { radius: 1.8, alpha: 0.8 });
    b.rbox(17, 0.03, 9, 15, 0.05, 9.4, 0x47d3e6, { m: "water", shadow: false });
    b.blocker(17, 9, 14.4, 8.8);
    for (const [px, pz, sx, sz] of [[17, 4.1, 15.6, 0.5], [17, 13.9, 15.6, 0.5], [9.3, 9, 0.5, 10.2], [24.7, 9, 0.5, 10.2]]) b.rbox(px, 0, pz, sx, 0.2, sz, 0xfaf6ec, { m: "soft" });
    b.prop();
    for (const sz of [7.4, 8.4]) {
      b.rod(24.5, 0, sz, 24.5, 1, sz, 0.08, 0x9aa3b0, { m: "metal", shadow: false });
      b.rod(24.5, 1, sz, 25.4, 1, sz, 0.08, 0x9aa3b0, { m: "metal", shadow: false });
      b.rod(25.4, 1, sz, 25.4, 0, sz, 0.08, 0x9aa3b0, { m: "metal", shadow: false });
    }
    floatRing(b, 14, 8, 0xff6b6b, 0.2);
    floatRing(b, 20.5, 10.5, 0xffd23f, 0.2);
    b.ell(17.5, 0.25, 7, 1.1, 0.4, 2.2, 0xf78fb3, { m: "gloss", ry: 0.6 });
    lounger(b, 11, 2.2, 0.1, SUMMER[0]);
    lounger(b, 13, 2.2, -0.05, SUMMER[1]);
    lounger(b, 21, 2.2, 0.05, SUMMER[2]);
    lounger(b, 23, 2.2, -0.1, SUMMER[4]);
    umbrella(b, 12, 2.6, SUMMER[0]);
    umbrella(b, 22, 2.6, SUMMER[2]);
    lounger(b, 11.5, 15.8, Math.PI + 0.1, SUMMER[3]);
    lounger(b, 22.5, 15.8, Math.PI - 0.1, SUMMER[5]);
    umbrella(b, 17, 16, SUMMER[1], SUMMER[3]);

    // ---- khu nhà
    bungalow(b, -4, -22, 0.1, 0xf7e9cf);
    bungalow(b, 10.5, -23, -0.08, 0xcfeee6);
    bungalow(b, 25, -21.5, -0.3, 0xffd9c2);
    tikiBar(b, -21, -14, 0.3);
    surfboards(b, -31.5, -4.5, Math.PI / 2 - 0.2);
    surfboards(b, 30.5, 19.5, -0.5);

    // ---- bãi biển phía nam
    const beach: [number, number, number, number][] = [
      [-24, 18, 0.5, 0], [-20.5, 19.5, 0.3, 1], [-8.5, 23, 0, 2], [-5.5, 23.3, -0.1, 3], [6, 24, 0.1, 4], [9, 23.6, -0.2, 5], [28, 24.5, -0.5, 0], [-33.5, 6, 1.2, 4],
    ];
    for (const [lx, lz, lr, c] of beach) lounger(b, lx, lz, lr, SUMMER[c]);
    umbrella(b, -22.2, 18.2, SUMMER[5]);
    umbrella(b, -7, 22.6, SUMMER[3], SUMMER[1]);
    umbrella(b, 7.5, 23.4, SUMMER[4]);
    umbrella(b, 28.8, 23.6, SUMMER[0], SUMMER[1]);
    umbrella(b, -33, 7.2, SUMMER[2]);
    boat(b, -14.5, 26.5, 1.2, 0x2ec4b6);
    boat(b, 19, 27.2, -1.35, 0xff6b6b);
    boat(b, 34, 6.5, 0.2, 0xffd23f);
    boat(b, -35, -16, -0.3, 0x4cc9f0);
    sandcastle(b, -1, 18.5);
    sandcastle(b, -27, 10);
    sandcastle(b, 31, 13.5);
    beachBall(b, 3.5, 14.5);
    beachBall(b, -16, 22.5, 1.2);
    beachBall(b, 27.5, 2.5, 1.3);
    beachBall(b, -10, -4, 1.4);
    for (const [cx, cz, cy] of [[-17.5, 2.5, 0], [-16.2, 3.4, 0.2], [2.5, -4.5, 0.1], [30, -12, 0], [-29.5, -22.5, 0.3], [-7.5, 8, 0.5]] as const) {
      b.prop();
      crate(b, cx, cz, 1.05, cy, 0, 0xc99a63);
    }
    barrel(b, -25.5, -9.5, 0xb8824a);
    barrel(b, -16.8, -18.2, 0xa9794e);
    barrel(b, 3.8, -15.5, 0xb8824a);
    barrel(b, 33.5, -18, 0xa9794e);

    // ---- dừa, đá, bụi
    const palms: [number, number, number][] = [
      [-33, 22, 1.1], [-27.5, 25.5, 1], [-12, 18, 0.95], [13.5, 20.5, 1.05], [34.5, 26, 1], [35.5, 14, 1.1], [34.5, -9, 1], [-35.5, -8.5, 1.05],
      [-34, -24, 1.1], [-12.5, -26, 1], [18, -27, 0.95], [34, -26, 1.1], [-14, -6, 0.9], [2, 9, 0.95], [28.5, -3, 0.9], [-26, 2, 1], [5.5, -9.5, 0.85],
    ];
    for (const [px, pz, ps] of palms) palm(b, px, pz, ps, b.rng.range(0.1, 0.42));
    for (const [rx, rz, rs] of [[-36, 16, 1.1], [24, 28.5, 0.9], [-3.5, 28.5, 0.8], [36, 21, 1], [-9, -13.5, 0.9], [20.5, -4.5, 0.8], [36, -21.5, 1], [-24, -26, 0.9]] as const) rock(b, rx, rz, rs, 0xb7b1a2);
    for (const [bx, bz, bs] of [[-0.5, -14.5, 1], [18, -16, 0.95], [31, -16.5, 1], [-10.5, -17.5, 0.9], [-28.5, -18.5, 1], [0.5, -0.5, 0.85], [24.5, -12.8, 0.9], [-19.5, 8.5, 0.9]]) bush(b, bx, bz, bs, 0x4fb357);
    // hoa dâm bụt quanh bãi cỏ
    for (const [fx, fz] of [[-9.5, -13], [-2.5, -13.5], [6, -12.6], [16.5, -12.6], [24, -13.6], [30.5, -21]]) {
      b.prop();
      b.blob(fx, 0.5, fz, 1.3, 1, 1.2, 0x3f9f4c);
      for (const a of [0.4, 2.2, 4.1, 5.5]) b.ball(fx + Math.cos(a) * 0.5, 0.78 + Math.sin(a * 2) * 0.15, fz + Math.sin(a) * 0.5, 0.34, b.rng.pick([0xff6b9d, 0xff9f43, 0xffd23f]), { m: "soft", shadow: false });
      b.solidCyl(fx, fz, 1.2, 1, S.grass(0x3f9f4c, 0xff6b9d, "Bụi hoa"));
    }
    scatter(b, 70, 0, 0, 76, 62, (px, pz) => {
      if (g.surfaceAt(px, pz) !== SAND || b.colliders.nearestSurface(px, pz, 0.7)) return;
      const r = b.rng.next();
      if (r < 0.35) {
        // vỏ sò
        b.ell(px, 0.06, pz, 0.32, 0.12, 0.28, b.rng.pick([0xffc9d6, 0xfaf6ec, 0xffdcae]), { shadow: false, m: "soft", ry: b.rng.range(0, 3) });
      } else if (r < 0.55) {
        // sao biển
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          b.ell(px + Math.cos(a) * 0.16, 0.05, pz + Math.sin(a) * 0.16, 0.36, 0.09, 0.14, 0xff8a5c, { ry: -a, shadow: false });
        }
      } else {
        b.ell(px, 0.04, pz, b.rng.range(0.2, 0.5), 0.1, b.rng.range(0.2, 0.4), shadeHex(SAND.b, -0.06), { shadow: false });
      }
    });

    // ---- ngoài khơi: sóng, phao, đảo nhỏ, mây
    const waves = b.group(0, 0, 0, () => {
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const r = 1 + b.rng.range(0, 0.5);
        b.ell(Math.cos(a) * 58 * r, 0.03, Math.sin(a) * 50 * r, b.rng.range(3, 8), 0.05, 0.5, 0xe8fbfb, { ry: -a + Math.PI / 2, shadow: false, m: "water" });
      }
    });
    b.animate((t) => {
      const k = 1 + Math.sin(t * 0.5) * 0.02;
      waves.scale.set(k, 1, k);
    });
    for (const [ix, iz, is] of [[-85, -60, 1.3], [95, -50, 1], [88, 64, 1.5], [-96, 44, 0.9]]) {
      b.at(ix, iz, 0, () => {
        b.ell(0, 0.2, 0, 26, 2.6, 20, SAND.a, { shadow: false });
        b.ell(2, 1.6, 0, 16, 5, 12, 0x63ba53, { shadow: false });
        for (const [px, pz] of [[-4, 2], [5, -3], [1, 5]]) {
          b.rod(px, 2, pz, px + 0.8, 8.6, pz, 0.5, 0xa9794e, { shadow: false });
          b.blob(px + 0.8, 9, pz, 6, 1.6, 6, 0x3f9f4c, { shadow: false });
        }
      }, is);
    }
    for (const [bx, bz] of [[-52, 34], [54, -34], [14, 48], [-20, -48]]) {
      b.cyl(bx, 0, bz, 1.5, 0.8, 0xff6b6b, { m: "gloss", shadow: false });
      b.cone(bx, 0.8, bz, 1.2, 1.5, 0xfaf6ec, { shadow: false });
      b.ball(bx, 2.5, bz, 0.3, 0xffd23f, { m: "glow", shadow: false });
    }
    clouds(b, 18, 340, 80, 140);

    // ---- đài quan sát
    b.at(-50, -26, 0, () => {
      // hải đăng trên mỏm đá
      b.stone(0, 0, 0, 15, 4.4, 13, 0x8f8a7e);
      b.stone(4, 0, 3, 7, 2.6, 6, 0xa39d8f);
      b.taper(0, 3.2, 0, 5.4, 15, 0xfaf6ec, { m: "soft" });
      for (let i = 0; i < 3; i++) b.cyl(0, 5 + i * 4.6, 0, 5.1 - i * 0.75, 2, 0xff6b6b, { shadow: false });
      b.cyl(0, 17.9, 0, 5.6, 0.3, 0x3a3f52, { sides: 8 });
      b.torus(0, 19, 0, 5.4, 0x3a3f52, { thick: 0.6, shadow: false });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.cyl(Math.cos(a) * 2.65, 18.2, Math.sin(a) * 2.65, 0.08, 0.85, 0x3a3f52, { shadow: false });
      }
      b.cyl(0, 18.2, 0, 2.6, 2.3, 0xfff3b8, { m: "glow", shadow: false });
      b.cone(0, 20.5, 0, 3.6, 1.8, 0xff6b6b);
      b.ball(0, 22.4, 0, 0.4, 0xffd23f, { m: "metal" });
      b.tower("Hải đăng", 1.5, 18.2, 1.4);
    });
    b.at(3, 41, 0, () => {
      // chòi cứu hộ
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.4, 1.4]) b.rod(sx * 1.35, 0, sz * 1.35, sx, 8.4, sz, 0.3, 0xfaf6ec);
      b.rod(-2.1, 2.6, 1.8, 2.1, 5.4, 1.8, 0.14, 0xfaf6ec, { shadow: false });
      b.rod(2.1, 2.6, -1.8, -2.1, 5.4, -1.8, 0.14, 0xfaf6ec, { shadow: false });
      b.rbox(0, 8.3, 0, 4.6, 0.3, 4.2, 0xff6b6b);
      b.rbox(0, 8.6, 0.9, 3.8, 2.4, 2, 0xfaf6ec, { m: "soft" });
      b.box(0, 9.5, -0.13, 2.8, 0.9, 0.06, 0x8fd8ee, { m: "gloss", shadow: false });
      b.prism(0, 11, 0.9, 4.6, 1, 2.8, 0xff6b6b);
      for (const sx of [-2.2, 2.2]) b.box(sx, 9.5, -1.1, 0.08, 0.1, 1.9, 0xfaf6ec, { shadow: false });
      b.box(0, 9.5, -2, 4.4, 0.1, 0.08, 0xfaf6ec, { shadow: false });
      b.torus(1.95, 9.6, 0.3, 0.9, 0xff6b6b, { rz: Math.PI / 2, fat: true, thick: 0.6 });
      b.cyl(0, 12, 0.9, 0.06, 1.5, 0x3a3f52, { shadow: false });
      b.box(0.4, 13.1, 0.9, 0.8, 0.5, 0.04, 0xffd23f, { shadow: false });
      b.tower("Chòi cứu hộ", 0, 8.6, -1.1);
    });
    b.at(51, -2, -0.25, () => {
      // du thuyền neo ngoài khơi
      b.ell(0, 0.6, 0, 6.4, 3, 20, 0xfaf6ec, { m: "gloss" });
      b.ell(0, 0.5, 0, 6.5, 1, 20.2, 0x2ec4b6, { shadow: false });
      b.rbox(0, 1.8, -1.5, 4.6, 2.2, 9, 0xfaf6ec, { m: "soft" });
      b.box(0, 2.5, -1.5, 4.7, 0.8, 8.2, 0x2f3a55, { m: "gloss", shadow: false });
      b.rbox(0, 4, -2.5, 3.6, 1.8, 5, 0xfaf6ec, { m: "soft" });
      b.box(0, 4.6, -2.5, 3.7, 0.7, 4.4, 0x2f3a55, { m: "gloss", shadow: false });
      b.cyl(0, 5.8, -2.5, 0.3, 6.4, 0xfaf6ec);
      b.cyl(0, 11.4, -2.5, 2.6, 0.25, 0xfaf6ec);
      b.torus(0, 12.3, -2.5, 2.6, 0xff6b6b, { thick: 0.8, shadow: false });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.cyl(Math.cos(a) * 1.25, 11.6, -2.5 + Math.sin(a) * 1.25, 0.07, 0.7, 0xfaf6ec, { shadow: false });
      }
      b.cyl(0, 12.3, -2.5, 0.08, 3, 0x3a3f52, { shadow: false });
      b.box(0.5, 14.8, -2.5, 1, 0.55, 0.04, 0xff6b6b, { shadow: false });
      b.tower("Du thuyền", -0.9, 11.65, -2.5);
    });
  },
};
