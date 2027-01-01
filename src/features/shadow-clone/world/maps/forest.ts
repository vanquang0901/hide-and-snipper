import { shadeHex } from "../../core/math";
import type { Vec2 } from "../../core/types";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { bush, clouds, hills, rock, S, scatter, tree, tuft } from "../props";

const MOSS = S.grass(0x4f9c62, 0x3d8252, "Thảm rêu");
const TRAIL = S.custom("sand", "Lối mòn", 0x8d6f4e, 0x74593c);
const RUIN = S.stone(0x8f97a3, 0x6f7784, "Đá tàn tích");
const WATER = S.custom("water", "Mặt suối", 0x4fc3d9, 0x3a9fc0);
const GLOW = [0x6ff7e8, 0xff8bd1, 0xb18cff, 0x9dff8a];

/** Cây cổ thụ: thân to để nấp sau, tán cao nên chỉ che tầm nhìn từ trên xuống. */
function elderTree(b: MapBuilder, x: number, z: number, s: number, leaf: number) {
  const trunk = 0x5b4636;
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    b.taper(0, 0, 0, 2.1, 7.2, trunk);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      b.rod(Math.cos(a) * 0.5, 0.9, Math.sin(a) * 0.5, Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1, 0.62, shadeHex(trunk, -0.08));
    }
    b.rod(0, 5, 0, 2.6, 7.6, 0.8, 0.5, trunk);
    b.rod(0, 5.4, 0, -2.2, 7.9, -1.2, 0.46, trunk);
    b.blob(0, 9, 0, 6.6, 3.6, 6.4, leaf);
    b.blob(2.8, 8.2, 1, 4, 2.6, 3.8, shadeHex(leaf, -0.1));
    b.blob(-2.6, 8.4, -1.4, 4.2, 2.6, 4, shadeHex(leaf, 0.1));
    b.blob(0.4, 10.6, -0.6, 3.8, 2.2, 3.6, shadeHex(leaf, 0.16));
    b.blob(0.9, 2.6, 0.75, 0.9, 0.5, 0.6, 0x5fae58, { shadow: false });
    b.solidCyl(0, 0, 2, 7, S.tree(0x5fae58, trunk, "Cây cổ thụ"));
    b.solidCyl(0, 0, 6, 3.4, null, { y0: 7.2, solid: false });
  }, s);
}

function mushroom(b: MapBuilder, x: number, z: number, s: number, cap: number) {
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    b.taper(0, 0, 0, 0.62, 1.15, 0xf3ead8, { m: "soft" });
    b.dome(0, 1.05, 0, 1.9, 0.85, cap, { m: "soft" });
    b.cyl(0, 1, 0, 1.7, 0.08, 0xfff6dc, { m: "glow", shadow: false });
    for (const a of [0.3, 1.9, 3.4, 4.9]) b.ball(Math.cos(a) * 0.55, 1.62, Math.sin(a) * 0.55, 0.22, 0xfff6dc, { m: "glow", shadow: false });
    b.taper(0.75, 0, 0.3, 0.28, 0.5, 0xf3ead8, { m: "soft" });
    b.dome(0.75, 0.46, 0.3, 0.8, 0.4, shadeHex(cap, 0.15), { m: "glow", shadow: false });
    b.solidCyl(0, 0, 1.5, 1.8, S.plastic(cap, 0xf3ead8, "Nấm khổng lồ"));
  }, s);
}

function crystal(b: MapBuilder, x: number, z: number, color: number, s = 1) {
  b.prop();
  b.at(x, z, b.rng.range(0, 6.28), () => {
    b.pyramid(0, 0, 0, 0.7, 1.9, 0.7, color, { m: "glow", rz: 0.1 });
    b.pyramid(0.5, 0, 0.2, 0.5, 1.2, 0.5, shadeHex(color, 0.2), { m: "glow", rz: -0.35 });
    b.pyramid(-0.4, 0, -0.25, 0.45, 1, 0.45, shadeHex(color, -0.12), { m: "glow", rz: 0.4 });
    b.stone(0, 0, 0, 1.3, 0.4, 1.2, 0x5b6470);
    b.solidCyl(0, 0, 1.2, 1.7, S.neon(color, 0x5b6470, "Tinh thể"));
  }, s);
}

function log(b: MapBuilder, x: number, z: number, ry: number, len = 3.4) {
  b.prop();
  b.at(x, z, ry, () => {
    b.cyl(0, 0.02, 0, 0.95, len, 0x6b4a32, { rz: Math.PI / 2 });
    b.cyl(len / 2 + 0.01, 0.1, 0, 0.8, 0.04, 0xcaa676, { rz: Math.PI / 2, shadow: false });
    b.cyl(-len / 2 - 0.01, 0.1, 0, 0.8, 0.04, 0xcaa676, { rz: Math.PI / 2, shadow: false });
    b.blob(0.4, 0.92, 0, 1.4, 0.3, 0.7, 0x5fae58, { shadow: false });
    b.rod(-0.6, 0.6, 0.3, -0.9, 1.2, 0.8, 0.14, 0x6b4a32);
    b.solid(0, 0, len, 0.95, 0.95, S.wood(0x6b4a32, 0x5fae58, "Thân cây đổ"));
  });
}

function stump(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.taper(x, 0, z, 1.3, 0.8, 0x6b4a32);
  b.cyl(x, 0.78, z, 1.02, 0.05, 0xcaa676, { shadow: false });
  b.solidCyl(x, z, 1.2, 0.82, S.wood(0x6b4a32, 0xcaa676, "Gốc cây"));
}

function pillar(b: MapBuilder, x: number, z: number, h: number, fallen = 0) {
  b.prop();
  if (fallen) {
    b.at(x, z, fallen, () => {
      b.cyl(0, 0.02, 0, 0.95, 3.6, RUIN.a, { rz: Math.PI / 2, sides: 8 });
      b.box(2, 0, 0.1, 0.5, 1.1, 1.2, RUIN.b, { rz: 0.15 });
      b.blob(-0.5, 0.95, 0, 1.6, 0.26, 0.7, 0x5fae58, { shadow: false });
      b.solid(0, 0, 3.6, 0.95, 0.95, RUIN);
    });
    return;
  }
  b.box(x, 0, z, 1.5, 0.4, 1.5, RUIN.b);
  b.cyl(x, 0.4, z, 1, h, RUIN.a, { sides: 8 });
  b.box(x, h + 0.4, z, 1.35, 0.3, 1.35, RUIN.b, { ry: 0.2 });
  b.blob(x + 0.2, h + 0.78, z, 1, 0.3, 0.9, 0x5fae58, { shadow: false });
  b.solidCyl(x, z, 1.2, h + 0.7, RUIN);
}

function wall(b: MapBuilder, x: number, z: number, ry: number, len: number, h: number) {
  b.prop();
  b.at(x, z, ry, () => {
    const n = Math.max(2, Math.round(len / 1.3));
    for (let i = 0; i < n; i++) {
      const bx = -len / 2 + (i + 0.5) * (len / n);
      const hh = h * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + x)));
      b.rbox(bx, 0, 0, len / n + 0.04, hh, 0.9, i % 2 ? RUIN.a : shadeHex(RUIN.a, -0.08));
      if (i % 2 === 0) b.blob(bx, hh + 0.02, 0, 0.9, 0.24, 0.8, 0x5fae58, { shadow: false });
    }
    b.stone(len / 2 + 0.7, 0, 0.5, 0.9, 0.6, 0.8, RUIN.b);
    b.solid(0, 0, len, 0.9, h * 0.8, RUIN);
  });
}

function archway(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-1.7, 1.7]) {
      b.rbox(sx, 0, 0, 1.1, 3.2, 1.1, RUIN.a);
      b.box(sx, 0, 0, 1.35, 0.4, 1.35, RUIN.b);
      b.solid(sx, 0, 1.1, 1.1, 3.4, RUIN);
    }
    b.arch(0, 3.1, 0, 4.5, 1.5, RUIN.a, { depth: 0.24 });
    b.blob(0.6, 4.75, 0, 1.6, 0.3, 0.9, 0x5fae58, { shadow: false });
    b.blob(-1.7, 3.3, 0.1, 1, 0.3, 1, 0x5fae58, { shadow: false });
    b.rod(1.6, 3.3, 0.5, 1.5, 1.6, 0.58, 0.05, 0x4c8a4a, { shadow: false });
    b.rod(-1.2, 3.8, 0.5, -1.1, 2.4, 0.58, 0.05, 0x4c8a4a, { shadow: false });
    b.solid(0, 0, 4.4, 1, 1.3, null, { y0: 3.2, solid: false });
  });
}

function lantern(b: MapBuilder, x: number, z: number, color: number) {
  b.prop();
  b.cyl(x, 0, z, 0.14, 2.5, 0x4a3a2c);
  b.rod(x, 2.5, z, x + 0.55, 2.7, z, 0.08, 0x4a3a2c, { shadow: false });
  b.rod(x + 0.55, 2.7, z, x + 0.55, 2.35, z, 0.03, 0x24232b, { shadow: false });
  b.ell(x + 0.55, 2.1, z, 0.4, 0.5, 0.4, color, { m: "glow", shadow: false });
  b.solidCyl(x, z, 0.3, 2.5, null, { vision: false });
}

function bridge(b: MapBuilder, p: Vec2, dir: number) {
  // `dir` là hướng dòng suối; cầu bắc vuông góc với nó.
  b.prop();
  b.at(p.x, p.z, dir + Math.PI / 2, () => {
    for (let i = 0; i < 9; i++) b.rbox(-2.8 + i * 0.7, 0.06, 0, 0.62, 0.12, 2.7, i % 2 ? 0x9a7148 : 0x8a633c);
    for (const sz of [-1.38, 1.38]) {
      b.box(0, 0, sz, 6.4, 0.16, 0.2, 0x6b4a32);
      for (const sx of [-2.9, 0, 2.9]) b.cyl(sx, 0, sz, 0.16, 1.15, 0x6b4a32);
      b.rod(-2.9, 1.05, sz, 2.9, 1.05, sz, 0.1, 0x8a633c);
      b.solid(0, sz, 6.4, 0.22, 1.1, S.wood(0x8a633c, 0x6b4a32, "Cầu gỗ"), { vision: false });
    }
    b.ell(-2.9, 1.4, 1.38, 0.3, 0.38, 0.3, 0xffd58a, { m: "glow", shadow: false });
    b.ell(2.9, 1.4, -1.38, 0.3, 0.38, 0.3, 0xffd58a, { m: "glow", shadow: false });
  });
}

export const FOREST: MapDefinition = {
  id: "forest",
  name: "Mystic Forest",
  subtitle: "Khu rừng huyền bí",
  description:
    "Rừng cổ thụ lúc chạng vạng: tán lá che tầm nhìn từ trên cao, suối chia đôi bản đồ với hai cây cầu gỗ, tàn tích đá phủ rêu và nấm phát sáng.",
  difficulty: 3,
  features: ["Thân cổ thụ & gốc cây", "Tàn tích đá phủ rêu", "Nấm và tinh thể phát sáng"],
  icon: "🌲",
  swatch: [0x3d8252, 0x8f97a3, 0x6ff7e8],
  hx: 38,
  hz: 34,
  groundHalf: 90,
  base: MOSS,
  apron: 0x3f8455,
  lighting: {
    sky: { top: 0x1d2a63, horizon: 0xf2a08e, bottom: 0x2a4a5e },
    sun: { color: 0xffbe94, intensity: 2.3, dir: [-0.62, 0.5, -0.45] },
    hemi: { sky: 0x8ea6e6, ground: 0x35573f, intensity: 1.15 },
    fog: { color: 0x7684b4, near: 55, far: 300 },
    exposure: 1.12,
    env: 0.4,
    stars: true,
    dark: true,
  },
  ambient: { kind: "fireflies", color: 0xd9ff8a, count: 130 },
  seed: 303,
  build(b) {
    const g = b.ground;
    b.spawn = { x: 0, z: 19 };

    // ---- mặt đất
    g.speckle(-70, -70, 140, 140, 0x5fae6a, 1100, 0.5, 1.8, 0.22);
    g.speckle(-70, -70, 140, 140, 0x35704a, 700, 0.6, 2.2, 0.25);
    g.path([{ x: 0, z: 34 }, { x: -2, z: 20 }, { x: 4, z: 8 }, { x: 12, z: -2 }, { x: 12, z: -8 }, { x: 10, z: -20 }, { x: 2, z: -34 }], 2.8, TRAIL.a, { surface: TRAIL, edge: TRAIL.b });
    g.path([{ x: 4, z: 8 }, { x: -8, z: 4 }, { x: -17, z: -3 }, { x: -17, z: -9 }, { x: -22, z: -22 }], 2.4, TRAIL.a, { surface: TRAIL, edge: TRAIL.b });
    g.path([{ x: -38, z: 14 }, { x: -22, z: 12 }, { x: -8, z: 4 }], 2.2, TRAIL.a, { surface: TRAIL, edge: TRAIL.b });
    g.path([{ x: 4, z: 8 }, { x: 18, z: 13 }, { x: 38, z: 18 }], 2.2, TRAIL.a, { surface: TRAIL, edge: TRAIL.b });

    // ---- suối và cầu
    const stream: Vec2[] = [{ x: -40, z: -12 }, { x: -24, z: -4 }, { x: -10, z: -8 }, { x: 4, z: -3 }, { x: 20, z: -7 }, { x: 40, z: -1 }];
    g.path(stream, 5, 0x6b8f6e);
    g.path(stream, 4.2, WATER.a, { surface: WATER, edge: 0xa9c3a0 });
    g.path(stream, 2.2, 0x7fdcec, { alpha: 0.6 });
    const bridges = new Map<number, number>([[1, 0.5], [3, 0.5]]);
    for (let i = 0; i < stream.length - 1; i++) {
      const a = stream[i];
      const c = stream[i + 1];
      const len = Math.hypot(c.x - a.x, c.z - a.z);
      const ry = Math.atan2(-(c.z - a.z), c.x - a.x);
      b.box((a.x + c.x) / 2, 0.02, (a.z + c.z) / 2, len + 1.2, 0.03, 3.9, WATER.a, { ry, m: "water", shadow: false });
      const piece = (t0: number, t1: number) => {
        const mx = a.x + (c.x - a.x) * ((t0 + t1) / 2);
        const mz = a.z + (c.z - a.z) * ((t0 + t1) / 2);
        b.blocker(mx, mz, len * (t1 - t0) + 0.8, 3.5, ry);
      };
      const bt = bridges.get(i);
      if (bt === undefined) piece(0, 1);
      else {
        const gap = 1.95 / len;
        piece(0, bt - gap);
        piece(bt + gap, 1);
        bridge(b, { x: a.x + (c.x - a.x) * bt, z: a.z + (c.z - a.z) * bt }, ry);
      }
      for (let k = 0; k < 3; k++) {
        const t = b.rng.range(0.1, 0.9);
        const side = b.rng.sign() * 2.4;
        const nx = -(c.z - a.z) / len;
        const nz = (c.x - a.x) / len;
        b.stone(a.x + (c.x - a.x) * t + nx * side, 0, a.z + (c.z - a.z) * t + nz * side, 0.9, 0.5, 0.7, 0x7d8894, { shadow: false });
      }
    }

    // ---- cổ thụ
    const elders: [number, number, number, number][] = [
      [-27, 22, 1.05, 0x3f8a55], [-9, 24, 0.95, 0x4a9a5c], [22, 25, 1.1, 0x3f8a55], [31, 6, 1, 0x468f6a], [-30, 3, 1.1, 0x4a9a5c],
      [-6, -18, 1, 0x3f8a55], [24, -20, 1.05, 0x468f6a], [-28, -24, 1, 0x4a9a5c], [6, 14, 0.9, 0x468f6a], [-17, 14, 0.9, 0x3f8a55],
    ];
    for (const [tx, tz, ts, leaf] of elders) elderTree(b, tx, tz, ts, leaf);
    const small: [number, number][] = [[-35, 30], [13, 30], [35, 30], [36, -14], [-36, -14], [17, -29], [-14, -29], [35, 20], [-36, 12], [0, -26]];
    small.forEach(([tx, tz], i) => tree(b, tx, tz, { s: 1.1, kind: i % 2 ? "pine" : "tall", leaf: i % 2 ? 0x3d8e62 : 0x4c9f5c, trunk: 0x5b4636 }));

    // ---- tàn tích: vòng đá cổ (đông nam) + cổng vòm + tường đổ
    g.circle(17, 12.5, 7.6, 0x6c7a72, { alpha: 0.55 });
    g.circle(17, 12.5, 6.8, 0x88938a, { surface: S.stone(0x88938a, 0x6c7a72, "Nền đá cổ") });
    g.ring(17, 12.5, 4.4, 0.3, 0x6c7a72, 0.8);
    g.ring(17, 12.5, 2, 0.22, 0x6ff7e8, 0.55);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.2;
      if (i === 2) pillar(b, 17 + Math.cos(a) * 6.6, 12.5 + Math.sin(a) * 6.6, 0, a + 0.8);
      else pillar(b, 17 + Math.cos(a) * 5.6, 12.5 + Math.sin(a) * 5.6, 2.2 + (i % 3) * 0.7);
    }
    b.prop();
    b.cyl(17, 0, 12.5, 2.2, 0.7, RUIN.b, { sides: 8 });
    b.cyl(17, 0.7, 12.5, 1.5, 0.5, RUIN.a, { sides: 8 });
    b.ball(17, 1.75, 12.5, 0.7, 0x6ff7e8, { m: "glow", shadow: false });
    b.solidCyl(17, 12.5, 2.2, 1.3, RUIN);
    archway(b, -17, 5.5, 0.5);
    archway(b, 12, -14.5, -0.15);
    wall(b, -24, -13, 0.25, 6.5, 2.2);
    wall(b, -19.5, -17.5, 1.45, 4.5, 1.9);
    wall(b, 28, -12.5, -0.5, 5.5, 2.3);
    wall(b, -2.5, 8.5, 0.9, 4, 1.7);
    wall(b, 27.5, 18.5, 1.2, 5, 2);
    pillar(b, -22, -19.5, 3.1);
    pillar(b, -26.5, -17, 0, 0.6);
    pillar(b, 31, -16.5, 2.5);
    pillar(b, 2.5, -13.5, 2.8);

    // ---- nấm, tinh thể, gỗ mục
    const shrooms: [number, number, number, number][] = [
      [-12.5, 18.5, 1.1, GLOW[1]], [-11, 17, 0.75, GLOW[0]], [8.5, 22.5, 1.2, GLOW[2]], [28.5, 28.5, 1, GLOW[0]], [-32.5, 27.5, 1.15, GLOW[2]],
      [33.5, 12.5, 0.95, GLOW[1]], [-33, -6.5, 1.1, GLOW[0]], [-12.5, -24, 1.05, GLOW[1]], [18, -26.5, 1.2, GLOW[2]], [33, -26, 1, GLOW[3]],
      [-3.5, -13, 0.9, GLOW[3]], [22.5, 1.5, 1, GLOW[0]], [-23.5, 9.5, 0.9, GLOW[3]], [1, 28.5, 0.9, GLOW[1]],
    ];
    for (const [mx, mz, ms, mc] of shrooms) mushroom(b, mx, mz, ms, mc);
    crystal(b, -34, 19, GLOW[2]);
    crystal(b, 34.5, -4.5, GLOW[0], 1.1);
    crystal(b, 6, -28.5, GLOW[1]);
    crystal(b, -9.5, 11.5, GLOW[0], 0.9);
    crystal(b, 25, 9.5, GLOW[2], 0.9);
    log(b, -20.5, 27.5, 0.4);
    log(b, 14.5, 19.8, -0.9, 3);
    log(b, 29, -3.2, 1.1);
    log(b, -33, -20, -0.3, 3.8);
    log(b, 8.5, 2.5, 0.2, 3);
    log(b, -8.5, -27.5, 1.3);
    for (const [sx, sz] of [[-4.5, 14.5], [24, 14], [-24.5, 17], [19.5, -16], [-14, -13.5], [33, 24], [-35.5, 22], [4.5, -21.5], [-27.5, -9]]) stump(b, sx, sz);
    const rocks: [number, number, number][] = [[-15.5, 24.5, 1], [3.5, 24, 0.8], [36, 1.5, 1.1], [-36, -1.5, 0.9], [15, -22, 1.1], [-31.5, 14, 1], [26.5, -27.5, 0.9], [-1.5, -21.5, 0.8], [20.5, 29.5, 1]];
    for (const [rx, rz, rs] of rocks) rock(b, rx, rz, rs, 0x77838f, true);
    for (const [bx, bz, bs] of [[-22.5, 30.5, 1], [16.5, 6, 0.9], [-5.5, 30.5, 0.95], [36, 26.5, 1], [-36, -28, 1], [36, -30.5, 1], [-18.5, -26, 0.9], [9.5, -12, 0.85], [-9.5, -2.5, 0.9], [25.5, -5, 0.9], [-27.5, 6.5, 0.9]]) bush(b, bx, bz, bs, 0x3f8f58);
    for (const [lx, lz, i] of [[-3.2, 21, 0], [6, 9.5, 1], [13.5, -3.5, 2], [-15.5, -1.5, 3], [11, -21.5, 0], [-20.5, 13.5, 1], [22, 14.5, 2]] as const) lantern(b, lx, lz, [0xffd58a, 0x6ff7e8, 0xff8bd1, 0xb18cff][i]);
    scatter(b, 80, 0, 0, 74, 66, (px, pz) => {
      const s = g.surfaceAt(px, pz);
      if (s !== g.base || b.colliders.nearestSurface(px, pz, 0.8)) return;
      if (b.rng.chance(0.3)) {
        b.cyl(px, 0, pz, 0.07, 0.28, 0xf3ead8, { shadow: false });
        b.dome(px, 0.26, pz, 0.3, 0.16, b.rng.pick(GLOW), { m: "glow", shadow: false });
      } else tuft(b, px, pz, 0x5cae5e, b.rng.chance(0.25) ? b.rng.pick(GLOW) : undefined);
    });
    // dương xỉ
    scatter(b, 46, 0, 0, 74, 66, (px, pz) => {
      if (g.surfaceAt(px, pz) !== g.base || b.colliders.nearestSurface(px, pz, 0.9)) return;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        b.cone(px + Math.cos(a) * 0.28, 0.1, pz + Math.sin(a) * 0.28, 0.24, 0.8, 0x3f9a58, { rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9, shadow: false });
      }
    });

    // ---- rừng bao quanh
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const r = 1 + b.rng.range(0.04, 0.42);
      const px = Math.cos(a) * 46 * r;
      const pz = Math.sin(a) * 42 * r;
      if (Math.hypot(px + 47, pz - 10) < 9 || Math.hypot(px - 46, pz - 15) < 8 || Math.hypot(px - 4, pz + 46) < 9) continue;
      tree(b, px, pz, { s: b.rng.range(1.4, 2.3), kind: b.rng.pick(["pine", "tall", "pine"]), leaf: b.rng.pick([0x2f7a52, 0x3b8a5a, 0x2c6f5c]), trunk: 0x4f3c2e });
    }
    hills(b, 14, 170, 0x2f6a56, 1.5);
    clouds(b, 10, 320, 80, 130, 0xffc9b8);

    // ---- đài quan sát
    b.at(-47, 10, 0.3, () => {
      // nhà trên cây
      b.taper(0, 0, 0, 3.4, 15, 0x5b4636);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.rod(Math.cos(a) * 0.9, 1.4, Math.sin(a) * 0.9, Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4, 0.9, 0x4f3c2e);
      }
      b.cyl(2.2, 10.6, 0, 5.6, 0.3, 0x9a7148, { sides: 8 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.cyl(2.2 + Math.cos(a) * 2.6, 10.9, Math.sin(a) * 2.6, 0.12, 1, 0x6b4a32, { shadow: false });
      }
      b.torus(2.2, 11.9, 0, 5.3, 0x6b4a32, { thick: 0.8, shadow: false });
      b.rod(2.2, 10.6, 0, 0.6, 7.6, 0, 0.3, 0x6b4a32);
      b.cone(1.6, 13.6, 0, 6.6, 2.2, 0x7a4f35);
      b.blob(-0.5, 17.5, 0, 11, 6, 10.5, 0x3b8a5a);
      b.blob(3, 16.4, 2.4, 6.5, 4, 6, 0x2f7a52);
      b.blob(-3, 16.8, -2.4, 6.5, 4, 6, 0x468f6a);
      b.ell(4.4, 12.6, 1.4, 0.4, 0.5, 0.4, 0xffd58a, { m: "glow", shadow: false });
      b.tower("Nhà trên cây", 3.4, 10.9, 0);
    });
    b.at(46, 15, 0, () => {
      // tháp đá đổ nát
      b.cyl(0, 0, 0, 6.4, 1, RUIN.b, { sides: 8 });
      b.cyl(0, 1, 0, 5.4, 9.2, RUIN.a, { sides: 8 });
      b.cyl(0, 10.2, 0, 6.2, 0.4, RUIN.b, { sides: 8 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        if (i === 3 || i === 6) continue;
        b.box(Math.cos(a) * 2.75, 10.6, Math.sin(a) * 2.75, 1.1, 0.5 + (i % 3) * 0.55, 0.7, RUIN.a, { ry: -a + Math.PI / 2 });
      }
      b.blob(1.5, 10.8, 2, 2, 0.5, 1.6, 0x5fae58, { shadow: false });
      b.rod(2.6, 10.4, 0.6, 2.8, 5.5, 0.9, 0.08, 0x4c8a4a, { shadow: false });
      b.box(0, 3, -2.72, 1, 1.8, 0.2, 0x24232b, { shadow: false });
      b.stone(4.2, 0, 2.4, 2.2, 1.4, 1.8, RUIN.b);
      b.tower("Tháp đá đổ", -0.6, 10.6, 0);
    });
    b.at(4, -47, 0, () => {
      // vách đá
      b.stone(0, 0, 0, 15, 13, 11, 0x66717d);
      b.stone(5, 0, 3, 8, 8, 7, 0x77838f);
      b.stone(-6, 0, 2, 8, 6.5, 6, 0x5b6470);
      b.cyl(0, 11.1, 2.2, 5.6, 0.3, 0x77838f, { sides: 8 });
      b.blob(2, 11.5, 1, 2.6, 0.5, 2, 0x5fae58, { shadow: false });
      b.blob(-3.5, 6.6, 4.4, 3, 0.8, 2, 0x4a9a5c, { shadow: false });
      b.pyramid(2.6, 11.4, 1, 0.5, 1.3, 0.5, GLOW[0], { m: "glow" });
      b.tower("Vách đá", 0, 11.4, 3.2);
    });
  },
};
