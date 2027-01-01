import { shadeHex } from "../../core/math";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { barrel, bench, bush, C, cart, clouds, crate, crateStack, fence, haybale, hedge, hills, house, lamp, rock, S, scatter, signpost, stall, tree, tuft, watchtower, well } from "../props";

const PATH = S.stone(0xdccba4, 0xc4b28a, "Đường lát đá");
const SOIL = S.custom("sand", "Đất vườn", 0x9c6c43, 0x845a36);

/** Cối xay gió: điểm nhấn của làng, đồng thời là một đài quan sát. */
function windmill(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.cyl(0, 0, 0, 5.4, 0.5, C.stoneDark, { sides: 8 });
    b.taper(0, 0.4, 0, 4.8, 8.6, 0xf6ecd4, { m: "soft" });
    b.cyl(0, 6.1, 0, 5.1, 0.2, C.wood);
    b.torus(0, 6.9, 0, 5.3, C.woodDark, { thick: 1 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.cyl(Math.cos(a) * 2.62, 6.2, Math.sin(a) * 2.62, 0.09, 0.75, C.woodDark, { shadow: false });
    }
    b.cone(0, 9, 0, 4, 2.6, 0xc9503b);
    b.ball(0, 11.6, 0, 0.36, 0xf2c14e, { m: "metal" });
    b.rbox(0, 0.5, 2.28, 1.1, 2, 0.2, C.woodDark);
    b.rbox(0, 4.4, 2.0, 0.9, 1, 0.2, C.glassBlue, { m: "gloss" });
    b.cyl(0, 7.6, 1.5, 0.5, 1.6, C.woodDark, { rx: Math.PI / 2 });
    b.solidCyl(0, 0, 5, 9, S.plaster(0xf6ecd4, 0xc9503b, "Cối xay gió"));
    // Seeker đứng ở ban công phía hông, cánh quạt quay bên cạnh chứ không che tầm nhìn.
    b.tower("Cối xay gió", 2.2, 6.3, 0);
  });
  let blades: ReturnType<MapBuilder["group"]> | null = null;
  b.at(x, z, ry, () => {
    blades = b.group(0, 7.6, 2.5, () => {
      b.ball(0, 0, 0, 0.7, C.woodDark);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        b.rod(0, 0, 0, c * 5.6, s * 5.6, 0, 0.16, C.woodDark);
        b.box(c * 3.5 - s * 0.55, s * 3.5 + c * 0.55 - 2, 0.02, 1.05, 4, 0.06, 0xfbf3df, { rz: a - Math.PI / 2, m: "soft" });
      }
    });
  });
  b.animate((t) => {
    if (blades) blades.rotation.z = t * 0.35;
  });
}

function garden(b: MapBuilder, x: number, z: number, w: number, d: number, ry: number) {
  b.ground.rect(x, z, w, d, SOIL.a, { rot: ry, radius: 0.4, surface: SOIL });
  b.at(x, z, ry, () => {
    const rows = Math.max(2, Math.round(d / 1.1));
    for (let r = 0; r < rows; r++) {
      const rz = -d / 2 + 0.6 + (r * (d - 1.2)) / Math.max(1, rows - 1);
      const kind = r % 3;
      for (let px = -w / 2 + 0.6; px <= w / 2 - 0.5; px += 0.75) {
        if (kind === 0) b.blob(px, 0.22, rz, 0.5, 0.42, 0.5, 0x7ccf5a, { shadow: false });
        else if (kind === 1) {
          b.cone(px, 0, rz, 0.3, 0.5, 0x5fb548, { shadow: false });
          b.ball(px, 0.12, rz, 0.24, 0xf28c38, { shadow: false, m: "soft" });
        } else {
          b.ball(px, 0.2, rz, 0.42, 0xd94f4f, { shadow: false, m: "soft" });
          b.cone(px, 0.34, rz, 0.16, 0.16, 0x4c9f40, { shadow: false });
        }
      }
    }
  });
}

function clothesline(b: MapBuilder, x1: number, z1: number, x2: number, z2: number) {
  b.prop();
  for (const [px, pz] of [
    [x1, z1],
    [x2, z2],
  ]) {
    b.cyl(px, 0, pz, 0.12, 2.3, C.woodDark);
    b.solidCyl(px, pz, 0.3, 2.3, null, { vision: false });
  }
  b.rod(x1, 2.2, z1, x2, 2.2, z2, 0.03, C.white, { shadow: false });
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  const colors = [0xff7b9c, 0xfaf6ec, 0x5bbfe8, 0xffd23f, 0x8e6cff];
  for (let i = 0; i < 5; i++) {
    const t = 0.14 + i * 0.18;
    b.box(x1 + (x2 - x1) * t, 1.45, z1 + (z2 - z1) * t, 0.7, 0.72, 0.04, colors[i], { ry, m: "soft" });
  }
}

export const VILLAGE: MapDefinition = {
  id: "village",
  name: "Little Village",
  subtitle: "Ngôi làng nhỏ",
  description:
    "Nhà mái đỏ, vườn rau, sạp chợ quanh giếng đá. Nhiều thùng gỗ và hàng rào để hoà màu, ít góc khuất nên rất hợp để làm quen.",
  difficulty: 1,
  features: ["Thùng gỗ & thùng rượu", "Tường nhà pastel", "Vườn và hàng rào cây"],
  icon: "🏡",
  swatch: [0x7cc85a, 0xf7e4c6, 0xd9573f],
  hx: 38,
  hz: 32,
  groundHalf: 90,
  base: S.grass(0x7cc85a, 0x66b54c),
  apron: 0x72bf52,
  lighting: {
    sky: { top: 0x3f9bf0, horizon: 0xcdeeff, bottom: 0x9ed27a },
    sun: { color: 0xfff3d6, intensity: 3.1, dir: [0.55, 0.78, 0.42] },
    hemi: { sky: 0xcfe9ff, ground: 0x8fb36a, intensity: 1.05 },
    fog: { color: 0xcfeaff, near: 120, far: 520 },
    exposure: 1.02,
    env: 0.45,
  },
  ambient: { kind: "petals", color: 0xffffff, count: 70 },
  seed: 101,
  build(b) {
    const g = b.ground;
    b.spawn = { x: 0, z: 9 };

    // ---- mặt đất
    g.speckle(-60, -60, 120, 120, 0x8ed468, 900, 0.5, 1.6, 0.25);
    g.path([{ x: -38, z: 0 }, { x: -14, z: -1 }, { x: 0, z: 0 }, { x: 16, z: 1 }, { x: 38, z: 0 }], 4.2, PATH.a, { surface: PATH, edge: PATH.b });
    g.path([{ x: 0, z: -32 }, { x: -1, z: -14 }, { x: 0, z: 0 }, { x: 1, z: 15 }, { x: 0, z: 32 }], 3.8, PATH.a, { surface: PATH, edge: PATH.b });
    g.path([{ x: -22, z: -1 }, { x: -22, z: -14 }], 2.2, PATH.a, { surface: PATH, edge: PATH.b });
    g.path([{ x: 24, z: 1 }, { x: 25, z: -12 }], 2.2, PATH.a, { surface: PATH, edge: PATH.b });
    g.path([{ x: -18, z: 0 }, { x: -19, z: 16 }], 2.2, PATH.a, { surface: PATH, edge: PATH.b });
    g.path([{ x: 21, z: 1 }, { x: 21, z: 15 }], 2.2, PATH.a, { surface: PATH, edge: PATH.b });
    g.circle(0, 0, 8.6, PATH.b);
    g.circle(0, 0, 8.1, PATH.a, { surface: PATH });
    g.ring(0, 0, 5.2, 0.16, PATH.b, 0.8);
    g.ring(0, 0, 3, 0.16, PATH.b, 0.8);
    g.speckle(-9, -9, 18, 18, 0xbfae86, 380, 0.12, 0.3, 0.5);
    g.speckle(-38, -3, 76, 6, 0xbfae86, 500, 0.1, 0.26, 0.45);
    g.speckle(-3, -32, 6, 64, 0xbfae86, 420, 0.1, 0.26, 0.45);

    // ---- quảng trường
    well(b, 0, 0);
    stall(b, -5.4, -4.6, 0.75, 0xe8574f, C.white);
    stall(b, 5.4, -4.8, -0.75, 0x3f9ad6, C.white, [0x8e6cff, 0xf7a8c4, 0xfff1a8]);
    stall(b, -5.6, 5, 2.4, 0xf2b134, C.white, [0xf28c38, 0x7bd06a, 0xd94f4f]);
    stall(b, 5.6, 5.1, -2.4, 0x3dbb7d, C.white, [0xffd23f, 0xf25f5c, 0xf7f3ea]);
    crateStack(b, -8.2, 0.4, 0.3);
    crateStack(b, 7.9, -0.6, -0.5);
    barrel(b, -2.6, -6.6);
    barrel(b, -1.7, -7.2, 0x9a5c30);
    barrel(b, 2.9, 6.9);
    bench(b, 0, 6.6, Math.PI);
    bench(b, 0.2, -6.4, 0);
    for (const [lx, lz] of [[-6.6, -6.6], [6.6, -6.6], [-6.6, 6.6], [6.6, 6.6]]) lamp(b, lx, lz, { glow: false });

    // ---- nhà cửa
    house(b, -24, -20, 0.12, { wall: 0xf9c8c2, roof: 0xd9573f });
    house(b, -9.5, -23, -0.05, { wall: 0xf7e4c6, roof: 0x3f7fb8, w: 6, d: 4.4 });
    house(b, 12, -22.5, 0.08, { wall: 0xc9ead2, roof: 0xe98a3c });
    house(b, 27.5, -19, -0.4, { wall: 0xfbe59a, roof: 0x9b5a3c, w: 5.6 });
    house(b, -29, 7.5, Math.PI / 2 - 0.1, { wall: 0xbfdcf5, roof: 0xc9503b, w: 5 });
    house(b, -19.5, 22.5, Math.PI + 0.1, { wall: 0xfbd5b0, roof: 0x5f9e6e, w: 5.8, d: 4.4 });
    house(b, 21, 21.5, Math.PI - 0.08, { wall: 0xdcd0f5, roof: 0x2f8f9d });
    house(b, 30, 6, -Math.PI / 2 + 0.12, { wall: 0xf5efe0, roof: 0xb8483a, w: 5, d: 4.4 });

    // ---- vườn, rào
    garden(b, -24.5, -11.5, 6, 4.5, 0.12);
    fence(b, -28.5, -9, -20.5, -8.2);
    fence(b, -28.8, -14.4, -28.5, -9);
    garden(b, 12.5, -14.5, 6.5, 4, 0.08);
    fence(b, 8.5, -11.6, 16.8, -11);
    fence(b, 16.8, -11, 17.2, -16.6);
    garden(b, -28, 18, 5, 6, 0);
    fence(b, -31.5, 14.3, -24.8, 14.3);
    fence(b, -31.5, 14.3, -31.5, 21.7);
    garden(b, 29.5, 15.5, 5.5, 5, 0.1);
    fence(b, 26, 12.4, 33, 13);
    hedge(b, -16, -9, -8, -9.4, 1.2);
    hedge(b, 6, 11.5, 14, 11.5, 1.25, 0x57a845);
    hedge(b, -12, 10.5, -5.5, 12.5, 1.15, 0x4c9f40);
    hedge(b, 17, -7.5, 17, -2.6, 1.2);

    // ---- góc nông trại (đông bắc)
    haybale(b, 33, -9, 0.3);
    haybale(b, 34.2, -11.2, 1.4);
    haybale(b, 31.4, -11, -0.4);
    cart(b, 22, -9.5, 0.5);
    crate(b, 20, -14.4, 1.1, 0.2);
    crate(b, 21.3, -15, 0.95, -0.3, 0, C.woodLight);
    barrel(b, 31.8, -14.2, 0x8a5a34);
    barrel(b, -15.2, -18.6);
    barrel(b, -16.2, -19.3, 0x9a5c30);
    crateStack(b, -4.2, -18.4, 0.2);
    crateStack(b, 15.2, 18.5, -0.3);
    crate(b, -12.8, 21.2, 1.05, 0.4);
    barrel(b, 26.4, 0.4);
    crateStack(b, -24.6, 2.6, 1.2);
    clothesline(b, -25, 18.8, -21.6, 15.4);
    clothesline(b, 14.2, 24.5, 17.6, 27.8);
    signpost(b, 2.8, -10.5, 0.4, 0xe8574f);
    signpost(b, -10.6, 2.8, -1.1, 0x3f9ad6);

    // ---- ao nhỏ
    g.circle(13, 16, 4.6, 0xb8a673);
    g.circle(13, 16, 4, 0x6ec5e0, { rz: 3.2 });
    g.circle(12.2, 15.4, 2.2, 0x8fd8ee, { rz: 1.6, alpha: 0.7 });
    b.cyl(13, 0.02, 16, 7.4, 0.04, 0x6ec5e0, { m: "water", shadow: false });
    b.blockerCyl(13, 16, 6.6);
    rock(b, 17.4, 14.2, 0.8);
    rock(b, 9.4, 19.4, 0.65, 0x8d949c);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3;
      b.cyl(13 + Math.cos(a) * 3.7, 0, 16 + Math.sin(a) * 3, 0.06, 1.1, 0x5e9b3e, { shadow: false });
      b.capsule(13 + Math.cos(a) * 3.7, 1, 16 + Math.sin(a) * 3, 0.06, 0.32, 0x7a5232, { shadow: false });
    }

    // ---- cây & bụi
    const trees: [number, number, number][] = [
      [-34, -27, 1.15], [-17, -28, 1], [2.5, -28, 1.1], [20, -28, 1.05], [34.5, -26, 1.2], [-34.5, -4, 1.1],
      [-33, 27, 1.2], [-10, 27, 1], [6, 27.5, 1.1], [33.5, 27, 1.15], [34.5, -3.5, 1], [-14, 7, 0.95],
      [9, -9.5, 0.9], [-9.5, -13, 1], [25.5, 9, 1.05], [-35, 12.5, 1],
    ];
    trees.forEach(([tx, tz, ts], i) => tree(b, tx, tz, { s: ts, kind: i % 5 === 3 ? "blossom" : i % 4 === 1 ? "tall" : "round" }));
    const bushes: [number, number, number][] = [
      [-31, -24.5, 1], [-3.5, -26, 0.9], [18.5, -18.5, 1.1], [33, -22, 0.95], [-35, 2.5, 1], [-13, 16.5, 1.05],
      [8, 22, 0.95], [27, 26.5, 1], [35, 11, 0.9], [-5, 16, 0.85], [4.5, -14, 0.9], [-21, 10.5, 1],
    ];
    for (const [bx, bz, bs] of bushes) bush(b, bx, bz, bs);
    rock(b, -7, 24, 0.75);
    rock(b, 35, 21, 0.9, 0x8d949c);
    rock(b, -36, -16, 1);
    scatter(b, 70, 0, 0, 74, 62, (px, pz) => {
      if (g.surfaceAt(px, pz) === g.base && !b.colliders.nearestSurface(px, pz, 0.6)) {
        tuft(b, px, pz, 0x86d45c, b.rng.chance(0.55) ? b.rng.pick([0xff7b9c, 0xffffff, 0xffd23f, 0xb48cff]) : undefined);
      }
    });

    // ---- viền bản đồ: hàng rào gỗ và hàng cây phía ngoài
    const E = 37.6;
    const F = 31.6;
    for (let x = -E; x < E - 0.1; x += 7.52) {
      fence(b, x, -F, x + 7.52, -F, 0xe9d7b0, 1.05);
      if (Math.abs(x + 3.76) > 4) fence(b, x, F, x + 7.52, F, 0xe9d7b0, 1.05);
    }
    for (let z = -F; z < F - 0.1; z += 7.9) {
      fence(b, -E, z, -E, z + 7.9, 0xe9d7b0, 1.05);
      fence(b, E, z, E, z + 7.9, 0xe9d7b0, 1.05);
    }
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      const r = 1 + b.rng.range(0.06, 0.32);
      const px = Math.cos(a) * 47 * r;
      const pz = Math.sin(a) * 41 * r;
      if (Math.abs(px) < 12 && pz > 30) continue;
      tree(b, px, pz, { s: b.rng.range(1.1, 1.7), kind: b.rng.pick(["round", "tall", "pine", "round"]) });
    }
    hills(b, 13, 175, 0x6fbd52);
    clouds(b, 16, 330, 70, 130);

    // ---- đài quan sát
    windmill(b, -47.5, -15, 0.12);
    b.at(0, 42.5, 0, () => {
      // Tháp chuông
      b.rbox(0, 0, 0, 4.4, 10.2, 4.4, 0xf3e3c3, { m: "soft" });
      b.box(0, 0, 0, 4.8, 0.7, 4.8, shadeHex(C.stoneDark, 0.05));
      b.box(0, 10.1, 0, 5.2, 0.3, 5.2, C.wood);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.rbox(sx * 2.2, 10.4, sz * 2.2, 0.4, 2.6, 0.4, 0xf3e3c3);
      b.pyramid(0, 13, 0, 6, 3.4, 6, 0xc9503b);
      b.cone(0, 11.9, 0, 1.1, 1, 0xe0b23a, { m: "metal", rz: Math.PI });
      b.ball(0, 11.75, 0, 0.3, 0xb88a1f, { m: "metal" });
      for (const s of [-1, 1]) {
        b.box(s * 2.45, 11.1, 0, 0.1, 0.12, 4.6, C.woodDark, { shadow: false });
        b.box(0, 11.1, s * 2.45, 4.6, 0.12, 0.1, C.woodDark, { shadow: false });
      }
      b.cyl(0, 6, -2.22, 1.5, 0.12, C.white, { rx: Math.PI / 2, shadow: false });
      b.rod(0, 6.75, -2.32, 0, 7.3, -2.32, 0.06, C.black, { shadow: false });
      b.rod(0, 6.75, -2.32, 0.38, 6.75, -2.32, 0.06, C.black, { shadow: false });
      b.tower("Tháp chuông", 0, 10.4, 0);
    });
    watchtower(b, "Chòi canh đồi", 47.5, -12, 10.5, { flag: 0xffd23f });
  },
};
