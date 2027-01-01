import { shadeHex } from "../../core/math";
import type { MapBuilder, MapDefinition } from "../MapBuilder";
import { clouds, crate, hills, S } from "../props";

const FLOOR = S.concrete(0xe8e2d3, 0xd4cdbb, "Sàn nhà máy");
const LANE = S.plastic(0xffd23f, 0xe0b52c, "Vạch an toàn");
const BLUE = S.plastic(0x8fc7ee, 0x74b0dc, "Sàn xanh");
const PINK = S.plastic(0xf9b7c6, 0xef9db0, "Sàn hồng");
const CARD = S.custom("wood", "Thùng các-tông", 0xc9a06c, 0xa9824f);
const TOY = [0xf25f5c, 0xffd23f, 0x3ddc97, 0x4cc9f0, 0x8e6cff, 0xff9f43];

/** Băng chuyền: thân máy đứng yên, hộp đồ chơi trượt liên tục rồi chui vào hầm máy. */
function conveyor(b: MapBuilder, x: number, z: number, ry: number, len: number, colors: [number, number]) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.15, 0, len, 0.75, 2, 0x5b6c8f, { m: "soft" });
    b.box(0, 0.9, 0, len, 0.1, 1.7, 0x2f3444);
    for (const sz of [-0.95, 0.95]) b.box(0, 0.86, sz, len, 0.22, 0.16, 0xffd23f);
    for (let i = 0; i <= Math.round(len / 3); i++) {
      const lx = -len / 2 + 0.5 + i * ((len - 1) / Math.round(len / 3));
      for (const sz of [-0.8, 0.8]) b.cyl(lx, 0, sz, 0.24, 0.2, 0x3a3f52);
    }
    for (let i = 0; i < Math.round(len / 0.9); i++) b.cyl(-len / 2 + 0.45 + i * 0.9, 0.82, 0, 0.16, 1.7, 0x9aa3b0, { rx: Math.PI / 2, m: "metal", shadow: false });
    // hầm máy ở hai đầu che chỗ hộp xuất hiện / biến mất
    for (const s of [-1, 1]) {
      b.rbox(s * (len / 2 + 0.2), 0, 0, 2.4, 2.6, 2.8, s < 0 ? 0xf25f5c : 0x3ddc97, { m: "soft" });
      b.box(s * (len / 2 - 0.98), 1, 0, 0.1, 1.1, 1.8, 0x24232b, { shadow: false });
      b.cyl(s * (len / 2 + 0.2), 2.6, 0.6, 0.6, 1.4, 0x9aa3b0, { m: "metal" });
      b.ball(s * (len / 2 + 0.2), 2.1, 1.42, 0.46, 0xfff8c0, { m: "glow", shadow: false });
      b.solid(s * (len / 2 + 0.2), 0, 2.4, 2.8, 2.7, S.plastic(s < 0 ? 0xf25f5c : 0x3ddc97, 0x5b6c8f, "Máy đóng gói"));
    }
    b.solid(0, 0, len - 2, 2, 1.05, S.metal(0x5b6c8f, 0x2f3444, "Băng chuyền"));
  });
  const gap = 2.4;
  const n = Math.floor((len - 2.2) / gap);
  const boxes = b.at(x, z, ry, () =>
    b.group(0, 0.95, 0, () => {
      for (let i = -1; i <= n; i++) {
        const lx = -len / 2 + 1.2 + i * gap;
        const color = colors[((i % 2) + 2) % 2];
        b.rbox(lx, 0, 0, 0.95, 0.85, 0.95, color, { m: "soft" });
        b.box(lx, 0, 0, 0.99, 0.87, 0.2, 0xfaf6ec, { shadow: false });
        b.box(lx, 0.85, 0, 0.2, 0.03, 0.99, 0xfaf6ec, { shadow: false });
      }
    }),
  );
  const baseX = boxes.position.x;
  const baseZ = boxes.position.z;
  b.animate((t) => {
    const off = (t * 1.1) % (gap * 2);
    boxes.position.x = baseX + Math.cos(ry) * off;
    boxes.position.z = baseZ - Math.sin(ry) * off;
  });
}

/** Cỗ máy lớn với bánh răng quay và ống khói nhả hơi. */
function machine(b: MapBuilder, x: number, z: number, ry: number, color: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, 5.2, 3.6, 3.6, color, { m: "soft" });
    b.rbox(0, 0, 0, 5.6, 0.5, 4, 0x3a3f52);
    b.rbox(-1.2, 3.6, 0, 2, 1.4, 2.4, shadeHex(color, -0.15), { m: "soft" });
    b.taper(1.4, 3.6, 0, 2.2, 1.5, 0xffd23f, { rz: Math.PI, m: "soft" });
    b.cyl(-1.2, 5, -0.5, 0.7, 2.2, 0x9aa3b0, { m: "metal" });
    b.cyl(-1.2, 7.1, -0.5, 0.9, 0.25, 0x5b6c8f, { m: "metal" });
    for (let i = 0; i < 3; i++) {
      b.cyl(-1.6 + i * 1.1, 2.3, 1.82, 0.62, 0.1, 0xfaf6ec, { rx: Math.PI / 2, shadow: false });
      b.cyl(-1.6 + i * 1.1, 2.3, 1.86, 0.46, 0.1, [0xf25f5c, 0xffd23f, 0x3ddc97][i], { rx: Math.PI / 2, m: "glow", shadow: false });
    }
    b.rbox(1.55, 0.9, 1.84, 1.2, 0.9, 0.12, 0x2f3444, { shadow: false });
    b.rod(2.6, 3, 0, 3.4, 3, 0, 0.5, 0x9aa3b0, { m: "metal" });
    b.rod(3.4, 3, 0, 3.4, 0, 0, 0.5, 0x9aa3b0, { m: "metal" });
    b.solid(0, 0, 5.4, 3.8, 4.2, S.plastic(color, 0x3a3f52, "Cỗ máy"));
  });
  const gears = b.at(x, z, ry, () => [
    b.group(-2.62, 2.1, 0.6, () => gear(b, 1.9, 0xffd23f)),
    b.group(-2.64, 1.1, -0.75, () => gear(b, 1.3, 0xff9f43)),
  ]);
  b.animate((t) => {
    gears[0].rotation.x = t * 0.9;
    gears[1].rotation.x = -t * 1.32;
  });
}

function gear(b: MapBuilder, d: number, color: number) {
  b.cyl(0, -0.11, 0, d, 0.22, color, { rz: Math.PI / 2, sides: 8, m: "soft" });
  b.cyl(-0.02, -0.14, 0, d * 0.4, 0.28, 0x3a3f52, { rz: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box(0, Math.cos(a) * d * 0.52 - 0.14, Math.sin(a) * d * 0.52, 0.22, 0.28, 0.32, color, { rx: a, shadow: false });
  }
}

function block(b: MapBuilder, x: number, z: number, s: number, color: number, y = 0, ry = 0) {
  b.at(x, z, ry, () => {
    b.rbox(0, y, 0, s, s, s, color, { m: "soft" });
    const face = shadeHex(color, 0.32);
    for (const [fx, fz, rot] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]] as const) {
      b.rbox(fx * (s / 2 + 0.005), y + s * 0.18, fz * (s / 2 + 0.005), s * 0.64, s * 0.64, 0.03, face, { ry: rot, shadow: false });
      b.ball(fx * (s / 2 + 0.03), y + s * 0.5, fz * (s / 2 + 0.03), s * 0.3, color, { shadow: false, m: "soft" });
    }
    b.solid(0, 0, s, s, s, S.plastic(color, face, "Khối xếp hình"), { y0: y });
  });
}

function blockPile(b: MapBuilder, x: number, z: number, ry: number, c: number) {
  b.prop();
  b.at(x, z, ry, () => {
    block(b, -0.75, 0, 1.4, TOY[c % 6]);
    block(b, 0.72, 0.1, 1.3, TOY[(c + 2) % 6], 0, 0.2);
    block(b, 0, 0.05, 1.2, TOY[(c + 4) % 6], 1.38, 0.5);
  });
}

function brick(b: MapBuilder, x: number, z: number, ry: number, color: number, w = 2.6, h = 1.1) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0, 0, w, h, 1.3, color, { m: "gloss" });
    for (let i = 0; i < Math.round(w / 0.65); i++) {
      for (const sz of [-0.33, 0.33]) b.cyl(-w / 2 + 0.33 + i * 0.65, h, sz, 0.4, 0.16, color, { m: "gloss", shadow: false });
    }
    b.solid(0, 0, w, 1.3, h + 0.1, S.plastic(color, shadeHex(color, -0.15), "Gạch lắp ghép"));
  });
}

function rack(b: MapBuilder, x: number, z: number, ry: number, len = 5.4) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-len / 2, 0, len / 2]) for (const sz of [-0.5, 0.5]) b.box(sx, 0, sz, 0.12, 3.5, 0.12, 0x4cc9f0, { m: "metal" });
    for (const sy of [0.25, 1.35, 2.45, 3.45]) b.box(0, sy, 0, len + 0.1, 0.08, 1.15, 0x9aa3b0, { m: "metal" });
    for (let lvl = 0; lvl < 3; lvl++) {
      for (let i = 0; i < Math.floor(len / 1.05); i++) {
        if ((i + lvl * 2) % 5 === 3) continue;
        const bx = -len / 2 + 0.62 + i * 1.02;
        const col = (i * 3 + lvl) % 4 === 0 ? CARD.a : TOY[(i + lvl * 2) % 6];
        b.rbox(bx, 0.33 + lvl * 1.1, 0, 0.86, 0.72 + ((i + lvl) % 3) * 0.1, 0.9, col, { m: "soft" });
      }
    }
    b.solid(0, 0, len, 1.15, 3.5, S.plastic(0x4cc9f0, CARD.a, "Kệ hàng"));
  });
}

function cartons(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.box(0, 0, 0, 2.6, 0.18, 2.2, 0xb8824a);
    const put = (bx: number, bz: number, s: number, y: number, rot: number) => {
      b.box(bx, y, bz, s, s * 0.85, s, CARD.a, { ry: rot });
      b.box(bx, y + s * 0.85 - 0.02, bz, s * 0.22, 0.03, s + 0.01, 0xe8d6b0, { ry: rot, shadow: false });
    };
    put(-0.62, -0.45, 1.15, 0.18, 0.05);
    put(0.62, -0.4, 1.1, 0.18, -0.08);
    put(-0.55, 0.62, 1.05, 0.18, 0.1);
    put(0.6, 0.62, 1.1, 0.18, 0);
    put(0, 0, 1.1, 1.14, 0.3);
    b.solid(0, 0, 2.5, 2.2, 2, CARD);
  });
}

function stackRings(b: MapBuilder, x: number, z: number) {
  b.prop();
  b.cyl(x, 0, z, 2.4, 0.3, 0xfaf6ec, { m: "soft" });
  b.cyl(x, 0.3, z, 0.36, 3.6, 0xfaf6ec, { m: "soft" });
  [2.3, 1.95, 1.6, 1.25, 0.95].forEach((d, i) => b.torus(x, 0.72 + i * 0.68, z, d, TOY[i], { fat: true, thick: 1.5, m: "gloss" }));
  b.ball(x, 4.05, z, 0.62, 0xf25f5c, { m: "gloss" });
  b.solidCyl(x, z, 2.2, 3.8, S.plastic(TOY[0], TOY[1], "Tháp vòng"));
}

function duck(b: MapBuilder, x: number, z: number, ry: number, s = 1) {
  b.prop();
  b.at(x, z, ry, () => {
    b.ell(0, 0.72, 0, 1.7, 1.4, 2.1, 0xffd23f, { m: "gloss" });
    b.ball(0, 1.75, 0.7, 1.15, 0xffd23f, { m: "gloss" });
    b.ell(0, 1.62, 1.32, 0.6, 0.24, 0.6, 0xff9f43, { m: "gloss" });
    b.ell(0, 1.1, -1.05, 0.7, 0.5, 0.6, 0xffd23f, { m: "gloss", rx: -0.6 });
    for (const sx of [-0.3, 0.3]) b.ball(sx, 1.98, 1.15, 0.16, 0x24232b, { shadow: false });
    for (const sx of [-0.86, 0.86]) b.ell(sx, 0.8, -0.1, 0.3, 0.8, 1.2, 0xf2c12e, { m: "gloss" });
    b.solidCyl(0, 0, 1.9, 2.1, S.plastic(0xffd23f, 0xff9f43, "Vịt cao su"));
  }, s);
}

function robot(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    for (const sx of [-0.42, 0.42]) {
      b.rbox(sx, 0, 0.05, 0.56, 0.3, 0.85, 0x5b6c8f);
      b.rbox(sx, 0.3, 0, 0.42, 0.9, 0.42, 0x9aa3b0, { m: "metal" });
    }
    b.rbox(0, 1.2, 0, 1.6, 1.5, 1.05, 0x4cc9f0, { m: "soft" });
    b.rbox(0, 1.75, 0.54, 0.9, 0.55, 0.05, 0x2f3444, { shadow: false });
    for (let i = 0; i < 3; i++) b.ball(-0.26 + i * 0.26, 2.02, 0.58, 0.14, TOY[i], { m: "glow", shadow: false });
    b.rbox(0, 2.8, 0, 1.2, 0.95, 0.95, 0xfaf6ec, { m: "soft" });
    for (const sx of [-0.28, 0.28]) b.ball(sx, 3.3, 0.48, 0.24, 0x3ddc97, { m: "glow", shadow: false });
    b.cyl(0, 3.75, 0, 0.06, 0.5, 0x5b6c8f, { shadow: false });
    b.ball(0, 4.32, 0, 0.2, 0xf25f5c, { m: "glow", shadow: false });
    for (const sx of [-1, 1]) {
      b.rbox(sx * 1.02, 1.5, 0, 0.36, 1.1, 0.36, 0x9aa3b0, { m: "metal", rz: sx * 0.18 });
      b.ball(sx * 1.14, 1.32, 0, 0.44, 0xf25f5c, { m: "soft" });
    }
    b.solid(0, 0, 1.8, 1.1, 3.8, S.plastic(0x4cc9f0, 0xfaf6ec, "Rô-bốt đồ chơi"));
  });
}

function teddy(b: MapBuilder, x: number, z: number, ry: number) {
  const fur = 0xb9814f;
  b.prop();
  b.at(x, z, ry, () => {
    b.ell(0, 0.95, 0, 1.7, 1.8, 1.5, fur, { m: "soft" });
    b.ell(0, 0.95, 0.55, 1, 1.1, 0.5, 0xe3c39a, { m: "soft", shadow: false });
    b.ball(0, 2.4, 0.1, 1.35, fur, { m: "soft" });
    b.ell(0, 2.25, 0.68, 0.6, 0.46, 0.4, 0xe3c39a, { m: "soft", shadow: false });
    b.ball(0, 2.36, 0.88, 0.16, 0x24232b, { shadow: false });
    for (const sx of [-1, 1]) {
      b.ball(sx * 0.5, 3.02, 0.05, 0.5, fur, { m: "soft" });
      b.ball(sx * 0.26, 2.62, 0.68, 0.13, 0x24232b, { shadow: false });
      b.ell(sx * 0.95, 1.2, 0.3, 0.55, 0.55, 1, fur, { m: "soft" });
      b.ell(sx * 0.6, 0.3, 0.75, 0.62, 0.6, 1.1, fur, { m: "soft" });
    }
    b.rbox(0, 1.92, 0.5, 0.7, 0.26, 0.16, 0xf25f5c, { shadow: false });
    b.solidCyl(0, 0.1, 1.9, 3.2, S.fabric(fur, 0xe3c39a, "Gấu bông"));
  });
}

function drum(b: MapBuilder, x: number, z: number, color: number) {
  b.prop();
  b.cyl(x, 0, z, 0.95, 1.25, color, { m: "gloss" });
  b.cyl(x, 0.3, z, 1, 0.08, 0xfaf6ec, { shadow: false });
  b.cyl(x, 0.9, z, 1, 0.08, 0xfaf6ec, { shadow: false });
  b.cyl(x, 1.24, z, 0.8, 0.04, shadeHex(color, -0.25), { shadow: false });
  b.solidCyl(x, z, 0.98, 1.28, S.metal(color, 0xfaf6ec, "Thùng sơn"));
}

function forklift(b: MapBuilder, x: number, z: number, ry: number) {
  b.prop();
  b.at(x, z, ry, () => {
    b.rbox(0, 0.3, -0.2, 1.5, 0.9, 2.3, 0xff9f43, { m: "soft" });
    b.rbox(0, 1.2, -0.8, 1.4, 0.5, 1, 0x3a3f52);
    for (const sx of [-0.68, 0.68]) for (const sz of [-0.95, 0.55]) b.cyl(sx, 0.02, sz, 0.66, 0.3, 0x24232b, { rz: Math.PI / 2 });
    for (const sx of [-0.62, 0.62]) {
      b.box(sx, 1.2, 0.5, 0.08, 1.3, 0.08, 0x3a3f52);
      b.box(sx, 1.2, -1.2, 0.08, 1.3, 0.08, 0x3a3f52);
      b.box(sx * 0.7, 0.1, 1.05, 0.1, 2.6, 0.12, 0x5b6470, { m: "metal" });
      b.box(sx * 0.7, 0.28, 1.75, 0.14, 0.08, 1.4, 0x9aa3b0, { m: "metal" });
    }
    b.box(0, 2.5, -0.35, 1.4, 0.08, 1.8, 0x3a3f52);
    b.ball(0, 2.68, -0.35, 0.22, 0xffd23f, { m: "glow", shadow: false });
    b.solid(0, 0.15, 1.6, 3.4, 2.5, S.plastic(0xff9f43, 0x3a3f52, "Xe nâng"));
  });
}

function pipeRun(b: MapBuilder, x1: number, z1: number, x2: number, z2: number, y: number, color: number) {
  b.rod(x1, y, z1, x2, y, z2, 0.5, color, { m: "metal", shadow: false });
  const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / 6);
  for (let i = 0; i <= n; i++) {
    const t = i / Math.max(1, n);
    b.ball(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t, 0.66, shadeHex(color, -0.2), { m: "metal", shadow: false });
  }
}

export const FACTORY: MapDefinition = {
  id: "factory",
  name: "Toy Factory",
  subtitle: "Xưởng đồ chơi",
  description:
    "Xưởng đồ chơi mở nóc: băng chuyền chạy không nghỉ, bánh răng quay, kệ hàng và hàng đống khối xếp hình. Cực nhiều màu để bắt chước, nhưng lối đi hẹp và thẳng.",
  difficulty: 3,
  features: ["Khối xếp hình & gạch lắp ghép", "Kệ hàng, thùng các-tông", "Băng chuyền và cỗ máy"],
  icon: "🧸",
  swatch: [0xf25f5c, 0xffd23f, 0x4cc9f0],
  hx: 36,
  hz: 30,
  groundHalf: 80,
  base: FLOOR,
  apron: 0x8f98a8,
  lighting: {
    sky: { top: 0x6fb2ee, horizon: 0xfff1d2, bottom: 0xa9b4c4 },
    sun: { color: 0xfff0cf, intensity: 2.9, dir: [0.4, 0.82, -0.4] },
    hemi: { sky: 0xe3eeff, ground: 0xd8c9b0, intensity: 1.15 },
    fog: { color: 0xe6edf6, near: 120, far: 520 },
    exposure: 1,
    env: 0.55,
  },
  ambient: { kind: "motes", color: 0xfff4c8, count: 70 },
  seed: 404,
  build(b) {
    const g = b.ground;
    b.spawn = { x: 0, z: 21 };

    // ---- sàn: gạch ô, vạch an toàn, khu màu
    g.rect(0, 0, 160, 160, 0x8f98a8);
    g.speckle(-80, -80, 160, 160, 0x7d8696, 900, 0.4, 1.4, 0.3);
    g.rect(0, 0, 74, 62, FLOOR.b);
    g.rect(0, 0, 72, 60, FLOOR.a, { surface: FLOOR });
    g.rect(-20, 12, 22, 18, BLUE.a, { radius: 1.2, surface: BLUE });
    g.rect(21, -12, 22, 16, PINK.a, { radius: 1.2, surface: PINK });
    g.tiles(0, 0, 72, 60, 2, 0xcfc7b3, 0.55);
    g.rect(0, 2, 72, 2.2, LANE.a, { surface: LANE });
    g.rect(-3, 0, 2.2, 60, LANE.a, { surface: LANE });
    g.stripes(0, 2, 72, 0.5, 0x2f3444, 0xffd23f, 0.7);
    g.stripes(-3, 0, 0.5, 60, 0x2f3444, 0xffd23f, 0.7, Math.PI / 2);
    g.stripes(-15, -14, 28, 4.4, 0xffd23f, 0x2f3444, 0.8);
    g.rect(-15, -14, 27.2, 3.6, 0xd4cdbb);
    g.stripes(18, -9, 4.4, 26, 0xffd23f, 0x2f3444, 0.8);
    g.rect(18, -9, 3.6, 25.2, 0xd4cdbb);
    g.circle(0, 21, 2.6, 0xffd23f, { alpha: 0.9 });
    g.circle(0, 21, 2.1, FLOOR.a);
    g.text(0, 21, "★", 2.4, 0xf25f5c, 0, 0.9);

    // ---- dây chuyền
    conveyor(b, -15, -14, 0, 24, [0xf25f5c, 0x4cc9f0]);
    conveyor(b, 18, -9, Math.PI / 2, 22, [0xffd23f, 0x8e6cff]);
    machine(b, -26.5, -23, 0, 0x4cc9f0);
    machine(b, 3, -24, Math.PI, 0xf25f5c);
    machine(b, 29.5, 6.5, -Math.PI / 2, 0x8e6cff);

    // ---- kho: kệ và thùng
    rack(b, -28, 6, Math.PI / 2, 6.4);
    rack(b, -22.5, 14.5, 0);
    rack(b, -22.5, 21, 0);
    rack(b, -13.5, 9.5, Math.PI / 2);
    rack(b, 26, -22.5, 0, 6.4);
    rack(b, 30.5, -14, Math.PI / 2);
    cartons(b, -31.5, 24.5, 0.1);
    cartons(b, -12.5, 24.5, -0.2);
    cartons(b, -9.5, 17.5, 0.4);
    cartons(b, 8, -3.5, 0.2);
    cartons(b, 31, 25, -0.1);
    cartons(b, -32, -6.5, 0.3);
    cartons(b, 10.5, -17.5, 0);
    crate(b, -18, 6.5, 1.1, 0.3);
    crate(b, 33.2, -4, 1.1, -0.2);
    crate(b, -6.5, -22.5, 1.05, 0.5);

    // ---- đồ chơi khổng lồ
    blockPile(b, 8.5, 12, 0.3, 0);
    blockPile(b, -8, -4.5, -0.4, 1);
    blockPile(b, 26.5, 15.5, 1, 2);
    blockPile(b, -31.5, -14.5, 0.2, 3);
    blockPile(b, 10.5, 25.5, -0.2, 4);
    b.prop();
    block(b, 2.5, 8.5, 1.5, TOY[3], 0, 0.4);
    b.prop();
    block(b, 24.5, -2.5, 1.5, TOY[0], 0, -0.3);
    b.prop();
    block(b, -19.5, -5.5, 1.4, TOY[2], 0, 0.7);
    brick(b, 13.5, 6.5, 0.3, TOY[0]);
    brick(b, 14.2, 8.2, 1.1, TOY[3], 2, 1.1);
    brick(b, -25, -1.5, -0.2, TOY[1], 3.2);
    brick(b, 4.5, 17, 1.4, TOY[2]);
    brick(b, 21, 24.5, 0.1, TOY[4], 3.2);
    brick(b, 9, -26, 0.5, TOY[5], 2);
    brick(b, -5, 13, -0.6, TOY[4], 2);
    stackRings(b, 18.5, 17.5);
    stackRings(b, -9.5, -24);
    duck(b, 5, 2.5, -0.6);
    duck(b, 31.5, -26, 2.2, 0.85);
    duck(b, -16, 2.5, 0.8, 0.7);
    robot(b, -3, -6.5, 0.4);
    robot(b, 24, 9.5, -1.2);
    robot(b, -33, 14.5, 1.3);
    teddy(b, 12, 18.5, -0.5);
    teddy(b, -21, -22.5, 0.6);
    teddy(b, 33, 17.5, -1.9);
    for (const [dx, dz, c] of [[8.5, -9.5, 0], [9.7, -10.3, 3], [-6, 6.5, 1], [29, -5.5, 2], [30.1, -6.2, 4], [-28.5, 17.5, 5], [2, -16.5, 2], [21.5, -26.5, 0], [-33.5, 1.5, 3], [15, 27, 1]] as const) drum(b, dx, dz, TOY[c]);
    forklift(b, -6.5, 26, 2.2);
    forklift(b, 24.5, 21, -0.5);

    // bể bóng (không vào được)
    b.prop();
    b.torus(-20, 0.45, 12, 7.2, 0x4cc9f0, { fat: true, thick: 1.6, m: "gloss" });
    g.circle(-20, 12, 3.4, 0xfaf6ec);
    for (let i = 0; i < 90; i++) {
      const a = b.rng.range(0, 6.28);
      const r = Math.sqrt(b.rng.next()) * 2.9;
      b.ball(-20 + Math.cos(a) * r, 0.32 + b.rng.range(0, 0.25), 12 + Math.sin(a) * r, 0.5, b.rng.pick(TOY), { m: "gloss", shadow: false });
    }
    b.solidCyl(-20, 12, 7, 0.9, S.plastic(0x4cc9f0, TOY[0], "Bể bóng"), { vision: false });

    // ---- tường bao thấp kiểu nhà búp bê + ống dẫn
    const W = 36.8;
    const D = 30.8;
    const wallH = 3.4;
    for (const s of [-1, 1]) {
      b.rbox(0, 0, s * D, W * 2 + 1.6, wallH, 1.2, 0xfaf0dc, { m: "soft" });
      b.box(0, wallH, s * D, W * 2 + 1.8, 0.3, 1.5, s < 0 ? 0xf25f5c : 0x4cc9f0);
      b.rbox(s * W, 0, 0, 1.2, wallH, D * 2 + 1.6, 0xfaf0dc, { m: "soft" });
      b.box(s * W, wallH, 0, 1.5, 0.3, D * 2 + 1.8, s < 0 ? 0xffd23f : 0x3ddc97);
      for (let i = -4; i <= 4; i++) {
        b.box(i * 7.6, 1.2, s * (D - 0.62), 3.6, 1.5, 0.06, 0x9fd8f5, { m: "gloss", shadow: false });
        b.box(i * 7.6, 0.02, s * (D - 0.62), 0.5, 0.5, 0.08, 0x8f98a8, { shadow: false });
        if (Math.abs(i) <= 3) b.box(s * (W - 0.62), 1.2, i * 7.6, 0.06, 1.5, 3.6, 0x9fd8f5, { m: "gloss", shadow: false });
      }
      for (const t of [-1, 1]) {
        b.rbox(s * W, 0, t * D, 2.6, 5.6, 2.6, TOY[(s + t + 3) % 6], { m: "soft" });
        b.pyramid(s * W, 5.6, t * D, 3.2, 1.8, 3.2, 0xfaf6ec);
        b.ball(s * W, 7.55, t * D, 0.5, 0xffd23f, { m: "metal" });
      }
    }
    pipeRun(b, -W + 0.1, -D + 2.2, W - 0.1, -D + 2.2, 2.7, 0xff9f43);
    pipeRun(b, W - 1.2, -D + 1, W - 1.2, 2, 3.0, 0x4cc9f0);

    // ---- bên ngoài
    for (const [cx, cz, h] of [[-58, -42, 26], [-50, -50, 20], [60, -40, 24], [66, 30, 18]]) {
      b.taper(cx, 0, cz, 4.6, h, 0xf25f5c, { m: "soft", shadow: false });
      for (let i = 1; i < 4; i++) b.cyl(cx, (h / 4) * i, cz, 4.7 - i * 0.55, 1.2, 0xfaf6ec, { shadow: false });
      b.blob(cx + 1.5, h + 3, cz, 5, 4, 5, 0xfaf6ec, { m: "cloud", shadow: false });
      b.blob(cx + 4, h + 7, cz + 1, 7, 5, 6, 0xfaf6ec, { m: "cloud", shadow: false });
    }
    for (const [tx, tz, ry, c] of [[-50, 12, 0.3, 0], [54, -14, -2.6, 3], [-14, 46, 1.6, 2], [30, -46, 0.1, 4]] as const) {
      b.at(tx, tz, ry, () => {
        b.rbox(0, 0.7, 0, 3, 3, 7, TOY[c], { m: "soft" });
        b.rbox(0, 0.7, 4.6, 2.8, 2.3, 2.2, 0xfaf6ec, { m: "soft" });
        b.box(0, 1.9, 5.72, 2.2, 0.9, 0.06, 0x9fd8f5, { m: "gloss", shadow: false });
        for (const sx of [-1.5, 1.5]) for (const sz of [-2.4, 0.4, 4.6]) b.cyl(sx, 0.05, sz, 1.4, 0.5, 0x24232b, { rz: Math.PI / 2 });
      });
    }
    hills(b, 12, 185, 0x86c26a);
    clouds(b, 14, 330, 80, 135);

    // ---- đài quan sát
    b.at(-45, -9, 0, () => {
      // cần cẩu tháp
      for (const sx of [-1.2, 1.2]) for (const sz of [-1.2, 1.2]) b.box(sx, 0, sz, 0.3, 19, 0.3, 0xffd23f, { m: "metal" });
      for (let i = 0; i < 6; i++) {
        const y = 1 + i * 3;
        b.rod(-1.2, y, -1.2, 1.2, y + 3, -1.2, 0.14, 0xffd23f, { m: "metal", shadow: false });
        b.rod(1.2, y, 1.2, -1.2, y + 3, 1.2, 0.14, 0xffd23f, { m: "metal", shadow: false });
        b.rod(-1.2, y, 1.2, -1.2, y + 3, -1.2, 0.14, 0xffd23f, { m: "metal", shadow: false });
        b.rod(1.2, y, -1.2, 1.2, y + 3, 1.2, 0.14, 0xffd23f, { m: "metal", shadow: false });
      }
      b.rbox(0, 0, 0, 5, 0.8, 5, 0x5b6470);
      b.box(6, 19, 0, 26, 0.6, 1.2, 0xffd23f, { m: "metal" });
      b.box(-5, 18.4, 0, 3, 1.8, 2, 0x5b6470);
      b.rod(14, 19, 0, 14, 9, 0, 0.08, 0x24232b, { shadow: false });
      b.rbox(14, 7.2, 0, 1.8, 1.8, 1.8, TOY[0], { m: "soft" });
      b.rbox(2.4, 11.6, 0, 3.4, 0.3, 3, 0x5b6470);
      b.box(2.4, 14.4, 0, 3.6, 0.2, 3.2, 0xffd23f);
      for (const sz of [-1.4, 1.4]) b.box(2.4, 12.8, sz, 3.3, 0.1, 0.08, 0xffd23f, { shadow: false });
      b.box(4.05, 12.8, 0, 0.08, 0.1, 2.9, 0xffd23f, { shadow: false });
      for (const sx of [0.8, 4]) for (const sz of [-1.4, 1.4]) b.cyl(sx, 11.9, sz, 0.1, 2.5, 0x5b6470, { shadow: false });
      b.tower("Cần cẩu", 2.8, 11.9, 0);
    });
    b.at(2, 40, 0, () => {
      // phòng điều khiển trên cột
      for (const sx of [-2.4, 2.4]) for (const sz of [-1.6, 1.6]) b.cyl(sx, 0, sz, 0.5, 10.4, 0x5b6c8f, { m: "metal" });
      b.rbox(0, 10.2, 0, 7, 0.4, 5.2, 0x3a3f52);
      b.rbox(0, 10.6, 1.4, 6.4, 2.8, 2.2, 0x4cc9f0, { m: "soft" });
      b.box(0, 11.4, 0.28, 5.4, 1.2, 0.06, 0xcdeeff, { m: "gloss", shadow: false });
      b.box(0, 13.4, 0.4, 7.2, 0.3, 5, 0xf25f5c);
      for (const sx of [-3.3, 3.3]) b.box(sx, 11.6, -1.3, 0.08, 0.1, 2.4, 0xffd23f, { shadow: false });
      b.box(0, 11.6, -2.5, 6.6, 0.1, 0.08, 0xffd23f, { shadow: false });
      for (const sx of [-3.3, 0, 3.3]) b.cyl(sx, 10.6, -2.5, 0.08, 1, 0xffd23f, { shadow: false });
      b.ball(2.6, 13.9, 0.4, 0.5, 0xffd23f, { m: "glow", shadow: false });
      b.tower("Phòng điều khiển", 0, 10.6, -1.4);
    });
    b.at(45, 9, 0, () => {
      // ống khói sọc có lối đi vòng
      b.taper(0, 0, 0, 7, 22, 0xfaf0dc, { m: "soft" });
      for (let i = 0; i < 5; i++) b.cyl(0, 2 + i * 4.4, 0, 6.9 - i * 0.55, 1.6, i % 2 ? 0x4cc9f0 : 0xf25f5c, { shadow: false });
      b.cyl(0, 12.4, 0, 9.2, 0.3, 0x5b6470, { sides: 8 });
      b.torus(0, 13.5, 0, 9, 0xffd23f, { thick: 0.6, shadow: false });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.cyl(Math.cos(a) * 4.45, 12.7, Math.sin(a) * 4.45, 0.1, 0.85, 0xffd23f, { shadow: false });
      }
      b.blob(1, 25, 0, 6, 4.5, 6, 0xfaf6ec, { m: "cloud", shadow: false });
      b.blob(3.5, 29, 1, 8, 5.5, 7, 0xfaf6ec, { m: "cloud", shadow: false });
      b.tower("Ống khói", -3.6, 12.7, 0);
    });
  },
};
