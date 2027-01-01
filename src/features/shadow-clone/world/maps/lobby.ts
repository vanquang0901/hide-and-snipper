import type { MapDefinition } from "../MapBuilder";
import { barrel, bush, clouds, crateStack, lamp, rock, S, scatter, signpost, tree, tuft } from "../props";

const STAGE = S.stone(0xf6e7c8, 0xe3cfa4, "Sân khấu");

/** Vị trí các nhân vật trưng bày ở sảnh: người thật trên bục, ba phân thân nấp quanh. */
export const LOBBY_SPOTS = {
  hero: { x: 0, z: 0, y: 0.62, yaw: 0.25 },
  clones: [
    { x: -4.3, z: 2.2, yaw: 0.9 },
    { x: 4.5, z: 1.9, yaw: -0.8 },
    { x: -1.9, z: -4.4, yaw: 0.3 },
  ],
} as const;

/** Sảnh chờ: một hòn đảo nhỏ lơ lửng giữa biển mây, dùng làm nền cho menu và phòng thay đồ. */
export const LOBBY: MapDefinition = {
  id: "lobby",
  name: "Sảnh chờ",
  subtitle: "",
  description: "",
  difficulty: 1,
  features: [],
  icon: "☁️",
  swatch: [0x7cc85a, 0xf6e7c8, 0x4aa3ff],
  hx: 13,
  hz: 13,
  groundHalf: 15,
  base: S.grass(0x84d162, 0x6cbd4e),
  apron: 0xd5efff,
  apronY: -160,
  lighting: {
    sky: { top: 0x3f9bf5, horizon: 0xe4f5ff, bottom: 0xd5efff },
    sun: { color: 0xfff2d4, intensity: 3.2, dir: [0.5, 0.8, 0.55] },
    hemi: { sky: 0xd4ebff, ground: 0xb6dc9a, intensity: 1.15 },
    fog: { color: 0xd9f0ff, near: 90, far: 420 },
    exposure: 1.04,
    env: 0.5,
  },
  ambient: { kind: "petals", color: 0xffffff, count: 46 },
  seed: 7,
  build(b) {
    const g = b.ground;
    b.spawn = { x: 0, z: 6 };
    g.speckle(-15, -15, 30, 30, 0x97dc74, 320, 0.3, 1, 0.3);
    g.circle(0, 0, 5.4, STAGE.b);
    g.circle(0, 0, 5, STAGE.a, { surface: STAGE });
    g.ring(0, 0, 3.4, 0.14, STAGE.b, 0.9);
    g.path([{ x: 0, z: 5 }, { x: 0.6, z: 9 }, { x: -0.4, z: 13 }], 2, STAGE.a, { surface: STAGE, edge: STAGE.b });

    // bục trưng bày
    b.cyl(0, 0, 0, 3.4, 0.3, 0xe3cfa4, { sides: 8 });
    b.cyl(0, 0.3, 0, 2.7, 0.32, 0xfaf6ec, { m: "soft" });
    b.torus(0, 0.62, 0, 2.7, 0xffd23f, { thick: 0.5, m: "glow", shadow: false });

    // đồ vật minh hoạ nguỵ trang
    crateStack(b, -5.6, 1.9, 0.5);
    bush(b, 5.9, 1.6, 1.15);
    rock(b, -2.3, -5.8, 1.1);
    barrel(b, 4.3, -3.4);
    barrel(b, 5.2, -2.7, 0x9a5c30);
    tree(b, -7.5, -5.5, { s: 1.25, kind: "blossom" });
    tree(b, 8, -6.5, { s: 1.35, kind: "round" });
    tree(b, -9, 4.5, { s: 1.1, kind: "tall" });
    tree(b, 9.5, 5, { s: 1, kind: "blossom" });
    bush(b, -8.5, -0.5, 0.9);
    bush(b, 8.6, -1.5, 0.85);
    rock(b, 6.5, 8, 0.8);
    rock(b, -6, 8.5, 0.7, 0x8d949c);
    signpost(b, -6.4, 5.2, 0.9, 0xe8574f);
    lamp(b, -7.6, 1.6, { h: 2.8 });
    lamp(b, 7.4, -3.6, { h: 2.8 });
    scatter(b, 60, 0, 0, 24, 24, (px, pz) => {
      if (Math.hypot(px, pz) > 12 || g.surfaceAt(px, pz) !== g.base || b.colliders.nearestSurface(px, pz, 0.6)) return;
      tuft(b, px, pz, 0x8fd968, b.rng.chance(0.6) ? b.rng.pick([0xff7b9c, 0xffffff, 0xffd23f, 0xb48cff]) : undefined);
    });

    // thân đảo lơ lửng
    // Mặt trên của lớp đất nằm hẳn dưới mặt cỏ: hai mặt trùng cao độ sẽ nhấp nháy tranh nhau.
    b.taper(0, -0.12, 0, 27, 0.06, 0x6cbd4e, { shadow: false });
    b.cyl(0, -1.3, 0, 26.6, 1.15, 0x8a6a48, { shadow: false });
    b.taper(0, -13, 0, 25, 12, 0x7a5a3c, { rz: Math.PI, shadow: false });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.stone(Math.cos(a) * 10.5, -3.6 - (i % 3) * 1.6, Math.sin(a) * 10.5, 5.5, 4.5, 5, i % 2 ? 0x8d949c : 0x7a5a3c, { shadow: false });
    }
    b.stone(0, -22, 0, 7, 10, 7, 0x6e5238, { shadow: false });
    // vài hòn đảo con trôi quanh
    const drift = b.group(0, 0, 0, () => {
      for (const [ix, iy, iz, s] of [[-34, -6, -22, 1.2], [38, 3, -30, 1], [30, -10, 26, 0.8], [-40, 6, 20, 0.9]]) {
        b.at(ix, iz, 0, () => {
          b.cyl(0, 0, 0, 9, 0.8, 0x7cc85a, { shadow: false });
          b.taper(0, -6, 0, 8.6, 6, 0x7a5a3c, { rz: Math.PI, shadow: false });
          b.taper(1, 0.8, 0.5, 0.7, 3, 0x7a5232, { shadow: false });
          b.blob(1, 5, 0.5, 5, 4, 5, 0x5fb548, { shadow: false });
          b.blob(-2, 1.6, -1, 2.4, 1.6, 2.2, 0x66bb4c, { shadow: false });
        }, s, iy);
      }
    });
    b.animate((t) => {
      drift.position.y = Math.sin(t * 0.35) * 1.1;
    });
    clouds(b, 22, 260, -70, 90);
    clouds(b, 12, 120, -55, -25);
    g.keepOnly([{ x: 0, z: 0, w: 26.4, d: 26.4, radius: 13.2 }]);
  },
};
