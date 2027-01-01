import * as THREE from "three";
import { BODY_DIMS, DOLL_COLOR, type BodyKind } from "../config/body";
import type { AccessoryId, CharacterLook, HairStyle, OutfitStyle } from "../config/characters";
import { shadeHex } from "../core/math";
import { geo, type GeoKey } from "../world/kit";
import { createCamoUniforms, makeCamoMaterial, type CamoUniforms } from "./CamoMaterial";
import { paintVoxel } from "./PaintLayer";
import { createRig, type CharacterRig } from "./rig";

export type { CharacterRig } from "./rig";

// Vật liệu khuôn mặt dùng chung cho mọi nhân vật.
let faceMats: { eye: THREE.Material; white: THREE.Material; cheek: THREE.Material; mouth: THREE.Material } | null = null;
const capGeos = new Map<string, THREE.BufferGeometry>();
const dollGeos = new Map<string, THREE.BufferGeometry>();

/** Hình khối mịn dành riêng cho hình nhân (tạo một lần, dùng chung cho mọi hình nhân). */
function dollGeo(key: string, make: () => THREE.BufferGeometry) {
  let g = dollGeos.get(key);
  if (!g) {
    g = make();
    dollGeos.set(key, g);
  }
  return g;
}
/** Ống tròn hai đầu bán cầu, trục dọc, tâm ở giữa: `len` là khoảng cách giữa hai tâm bán cầu. */
const tube = (r: number, len: number) => dollGeo(`tube:${r}:${len}`, () => new THREE.CapsuleGeometry(r, len, 10, 24));
const ball = () => dollGeo("ball", () => new THREE.SphereGeometry(0.5, 36, 24));
/** Thân liền khối: vai tròn, eo hơi thon, hông tròn. Mặt cắt tròn, khi dựng sẽ ép dẹt theo chiều trước sau. */
const trunk = () =>
  dollGeo("trunk", () => {
    const profile = new THREE.SplineCurve(
      [
        [0.001, -0.112],
        [0.13, -0.104],
        [0.19, -0.062],
        [0.2, 0.0],
        [0.196, 0.15],
        [0.194, 0.28],
        [0.198, 0.37],
        [0.184, 0.44],
        [0.138, 0.49],
        [0.075, 0.518],
        [0.001, 0.526],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    return new THREE.LatheGeometry(profile.getPoints(44), 32);
  });

function faces() {
  if (!faceMats) {
    faceMats = {
      eye: new THREE.MeshStandardMaterial({ color: 0x201a2e, roughness: 0.18, metalness: 0.1 }),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      cheek: new THREE.MeshStandardMaterial({ color: 0xff8f9f, roughness: 0.8, transparent: true, opacity: 0.6, depthWrite: false }),
      mouth: new THREE.MeshStandardMaterial({ color: 0x5a2b35, roughness: 0.6 }),
    };
  }
  return faceMats;
}

function capGeo(theta: number) {
  const key = theta.toFixed(2);
  let g = capGeos.get(key);
  if (!g) {
    g = new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, theta);
    capGeos.set(key, g);
  }
  return g;
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();

/**
 * Gộp các khối cùng khớp, cùng vật liệu thành một lưới duy nhất (ít lệnh vẽ hơn nhiều) và
 * ghi kèm `aRest`: vị trí từng đỉnh ở dáng nghỉ, để lớp sơn vẽ tay bám theo bộ phận.
 */
function mergeParts(meshes: THREE.Mesh[], jointWorld: THREE.Matrix4) {
  let vCount = 0;
  let iCount = 0;
  for (const m of meshes) {
    const g = m.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const rest = new Float32Array(vCount * 3);
  const index = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vo = 0;
  let io = 0;
  for (const m of meshes) {
    m.updateMatrix();
    _nm.getNormalMatrix(m.matrix);
    const g = m.geometry;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const k = (vo + i) * 3;
      _v.fromBufferAttribute(p, i).applyMatrix4(m.matrix);
      pos[k] = _v.x;
      pos[k + 1] = _v.y;
      pos[k + 2] = _v.z;
      _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize();
      nor[k] = _n.x;
      nor[k + 1] = _n.y;
      nor[k + 2] = _n.z;
      _v.applyMatrix4(jointWorld);
      rest[k] = _v.x;
      rest[k + 1] = _v.y;
      rest[k + 2] = _v.z;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[io++] = g.index.getX(i) + vo;
    else for (let i = 0; i < p.count; i++) index[io++] = vo + i;
    vo += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("aRest", new THREE.BufferAttribute(rest, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

export function disposeCharacterAssets() {
  if (faceMats) Object.values(faceMats).forEach((m) => m.dispose());
  faceMats = null;
  capGeos.forEach((g) => g.dispose());
  capGeos.clear();
  dollGeos.forEach((g) => g.dispose());
  dollGeos.clear();
}

/**
 * Mô hình nhân vật chibi dựng hoàn toàn bằng hình khối: đầu to, thân ngắn, tay chân tròn.
 * Kiểu tóc, trang phục, phụ kiện và màu sắc lấy từ `CharacterLook`. Với `body = "doll"`, cùng
 * bộ khớp đó được bọc bằng một hình nhân trắng liền khối (bỏ qua `look`), xem `buildDoll`.
 */
export class CharacterModel {
  readonly rig: CharacterRig;
  /** Màu nền đồng nhất của thân (hình nhân); null nếu thân có nhiều màu (nhân vật hoạt hình). */
  readonly baseColor: number | null;

  readonly uniforms: CamoUniforms = createCamoUniforms();
  private mats: THREE.Material[] = [];
  private skin: THREE.Material;
  private hairM: THREE.Material;
  private top: THREE.Material;
  private bottom: THREE.Material;
  private shoes: THREE.Material;
  private accent: THREE.Material;
  private topDark: THREE.Material;
  private baked: THREE.BufferGeometry[] = [];
  /** Các lưới thân có thể vẽ lên; `userData.joint` là khớp mà lưới gắn vào. */
  readonly paintMeshes: THREE.Mesh[] = [];
  /** Ma trận dáng nghỉ của từng khớp (khớp → gốc mô hình), dùng để đổi điểm chạm sang toạ độ sơn. */
  readonly jointRest = new Map<THREE.Object3D, THREE.Matrix4>();
  /** Các ô của khối sơn có bề mặt cơ thể đi qua (để tính độ phủ và màu chủ đạo). */
  surfaceVoxels: Uint32Array = new Uint32Array(0);

  constructor(
    readonly look: CharacterLook,
    readonly body: BodyKind = "toon",
  ) {
    const u = this.uniforms;
    const mk = (c: number, rough: number, mul = 1) => {
      const m = makeCamoMaterial(c, u, { roughness: rough, mul });
      this.mats.push(m);
      return m;
    };
    const doll = body === "doll";
    this.baseColor = doll ? DOLL_COLOR : null;
    if (doll) {
      // Cả người một chất liệu: mọi chỗ đều là mặt vải trắng để vẽ.
      const clay = mk(DOLL_COLOR, 0.8);
      this.skin = this.hairM = this.top = this.topDark = this.bottom = this.shoes = this.accent = clay;
    } else {
      this.skin = mk(look.skin, 0.62, 0.96);
      this.hairM = mk(look.hairColor, 0.5);
      this.top = mk(look.top, 0.78);
      this.topDark = mk(shadeHex(look.top, -0.18), 0.78);
      this.bottom = mk(look.bottom, 0.8);
      this.shoes = mk(look.shoes, 0.55);
      this.accent = mk(look.accent, 0.5, 0.92);
    }

    const rig = (this.rig = createRig(body));
    const { head, torso, hips, armL, armR, legL, legR, eyeL, eyeR } = rig;
    if (doll) {
      this.buildDoll();
      this.bake();
      return;
    }

    const f = faces();
    rig.browL = this.part(head, "sphere", this.hairM, 0.135, 0.115, 0.335, 0.12, 0.034, 0.04, 0, 0, 0.12, false);
    rig.browR = this.part(head, "sphere", this.hairM, -0.135, 0.115, 0.335, 0.12, 0.034, 0.04, 0, 0, -0.12, false);
    rig.mouth = this.part(head, "arch", f.mouth, 0, -0.105, 0.348, 0.1, 0.1, 0.12, 0, 0, Math.PI, false);
    rig.mouthO = this.part(head, "sphere", f.mouth, 0, -0.15, 0.35, 0.075, 0.09, 0.04, 0, 0, 0, false);
    this.rig.mouthO.visible = false;

    // ---- đầu
    this.part(head, "sphere", this.skin, 0, 0, 0, 0.76, 0.7, 0.72);
    this.part(head, "sphere", this.skin, 0.37, -0.03, 0, 0.1, 0.15, 0.11, 0, 0, 0, false);
    this.part(head, "sphere", this.skin, -0.37, -0.03, 0, 0.1, 0.15, 0.11, 0, 0, 0, false);
    for (const [eye, sx] of [
      [eyeL, 1],
      [eyeR, -1],
    ] as const) {
      head.add(eye);
      eye.position.set(sx * 0.135, -0.03, 0.322);
      this.part(eye, "sphere", f.eye, 0, 0, 0, 0.112, 0.155, 0.07, 0, 0, 0, false);
      this.part(eye, "sphere", f.white, 0.02, 0.038, 0.03, 0.04, 0.045, 0.02, 0, 0, 0, false);
      this.part(eye, "sphere", f.white, -0.018, -0.03, 0.032, 0.02, 0.02, 0.012, 0, 0, 0, false);
      this.rig.cheeks.push(this.part(head, "sphere", f.cheek, sx * 0.235, -0.125, 0.262, 0.11, 0.065, 0.04, 0, sx * 0.5, 0, false));
    }

    // ---- thân, tay, chân
    this.part(torso, "sphere", this.top, 0, 0.215, 0, 0.47, 0.5, 0.4);
    for (const [arm, sx] of [
      [armL, 1],
      [armR, -1],
    ] as const) {
      const sleeve = look.outfit === "tee" || look.outfit === "dress" || look.outfit === "vest" ? this.skin : this.top;
      this.part(arm, "capsule", sleeve, 0, -0.12, 0, 0.27, 0.27, 0.27);
      if (sleeve === this.skin) this.part(arm, "sphere", this.top, 0, -0.02, 0, 0.17, 0.15, 0.17, 0, 0, 0, false);
      this.part(arm, "sphere", this.skin, 0, -0.27, 0.01, 0.165, 0.165, 0.165);
      arm.rotation.z = sx * 0.22;
    }
    const bareLegs = look.outfit === "dress";
    for (const leg of [legL, legR]) {
      this.part(leg, "capsule", bareLegs ? this.skin : this.bottom, 0, -0.13, 0, 0.31, 0.26, 0.31);
      this.part(leg, "sphere", this.shoes, 0, -0.262, 0.045, 0.19, 0.115, 0.27);
    }
    this.part(hips, "sphere", bareLegs ? this.top : this.bottom, 0, 0.06, 0, 0.44, 0.24, 0.38, 0, 0, 0, false);

    this.buildOutfit(look.outfit);
    this.buildHair(look.hair);
    this.buildAccessory(look.accessory);
    this.bake();
  }

  /** Gộp lưới theo khớp và tính sẵn dữ liệu cho lớp sơn. Gọi một lần sau khi dựng xong. */
  private bake() {
    const r = this.rig;
    r.root.updateMatrixWorld(true);
    const brows = this.body === "doll" ? [] : [r.browL, r.browR];
    const separate = new Set<THREE.Object3D>(brows);
    const voxels = new Set<number>();
    const collect = (geo: THREE.BufferGeometry) => {
      const a = geo.attributes.aRest;
      for (let i = 0; i < a.count; i++) {
        const v = paintVoxel(a.getX(i), a.getY(i), a.getZ(i));
        if (v >= 0) voxels.add(v);
      }
    };
    for (const joint of [r.hips, r.torso, r.head, r.armL, r.armR, r.foreL, r.foreR, r.legL, r.legR, r.shinL, r.shinR]) {
      this.jointRest.set(joint, joint.matrixWorld.clone());
      const groups = new Map<string, THREE.Mesh[]>();
      for (const child of [...joint.children]) {
        if (!(child instanceof THREE.Mesh) || separate.has(child)) continue;
        const mi = this.mats.indexOf(child.material as THREE.Material);
        if (mi < 0) continue;
        const key = `${mi}:${child.castShadow ? 1 : 0}`;
        const list = groups.get(key);
        if (list) list.push(child);
        else groups.set(key, [child]);
      }
      groups.forEach((meshes) => {
        const geometry = mergeParts(meshes, joint.matrixWorld);
        const mesh = new THREE.Mesh(geometry, meshes[0].material);
        mesh.castShadow = meshes[0].castShadow;
        mesh.receiveShadow = false;
        mesh.userData.joint = joint;
        for (const m of meshes) m.removeFromParent();
        joint.add(mesh);
        this.baked.push(geometry);
        this.paintMeshes.push(mesh);
        collect(geometry);
      });
    }
    // Lông mày cử động riêng nên không gộp, nhưng vẫn cần `aRest` để nhận màu sơn.
    for (const brow of brows) {
      const own = brow.geometry.clone();
      const pos = own.attributes.position;
      const rest = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i).applyMatrix4(brow.matrixWorld);
        rest[i * 3] = _v.x;
        rest[i * 3 + 1] = _v.y;
        rest[i * 3 + 2] = _v.z;
      }
      own.setAttribute("aRest", new THREE.BufferAttribute(rest, 3));
      brow.geometry = own;
      this.baked.push(own);
    }
    this.surfaceVoxels = Uint32Array.from(voxels);
  }

  private part(
    parent: THREE.Object3D,
    g: GeoKey | THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    shadow = true,
  ) {
    const mesh = new THREE.Mesh(typeof g === "string" ? geo(g) : g, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = shadow;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  /**
   * Hình nhân trắng liền khối như một bức tượng thạch cao nhỏ: đầu tròn không mặt mũi, thân
   * bo tròn, tay chân là những ống tròn đầu tù, không bàn tay bàn chân. Các ống chồng lên nhau
   * tại khớp (đầu ống là bán cầu đúng tâm khớp) nên gập khuỷu, gập gối vẫn liền mạch.
   * Kích thước lấy từ `BODY_DIMS.doll`.
   */
  private buildDoll() {
    const { head, torso, hips, armL, armR, foreL, foreR, legL, legR, shinL, shinR } = this.rig;
    const d = BODY_DIMS.doll;
    const m = this.skin;
    const p = this.part.bind(this);
    const R = d.r;
    // đầu và cổ (cổ đi theo đầu để khi cúi ngửa không hở)
    p(head, ball(), m, 0, 0, 0, R.head * 2, R.head * 2.04, R.head * 2);
    p(head, tube(0.072, 0.07), m, 0, -d.headY + 0.025, 0, 1, 1, 1, 0, 0, 0, false);
    // thân và hông
    p(torso, trunk(), m, 0, 0, 0, 1, 1, R.torso / 0.2);
    p(hips, ball(), m, 0, -0.005, 0, 0.38, R.hips * 1.9, R.torso * 1.9, 0, 0, 0, false);
    for (const [arm, fore, sx] of [
      [armL, foreL, 1],
      [armR, foreR, -1],
    ] as const) {
      p(torso, ball(), m, sx * (d.shoulderX - 0.02), d.shoulderY - 0.005, 0, R.arm * 2.25, R.arm * 2.25, R.arm * 2.25, 0, 0, 0, false);
      p(arm, tube(R.arm, d.upperArm), m, 0, -d.upperArm / 2, 0, 1, 1, 1);
      p(fore, tube(R.arm, d.foreArm - R.arm), m, 0, -(d.foreArm - R.arm) / 2, 0, 1, 1, 1);
      arm.rotation.z = sx * 0.18;
    }
    for (const [leg, shin] of [
      [legL, shinL],
      [legR, shinR],
    ] as const) {
      p(leg, tube(R.leg, d.thigh), m, 0, -d.thigh / 2, 0, 1, 1, 1);
      p(shin, tube(R.leg, d.shin - R.leg), m, 0, -(d.shin - R.leg) / 2, 0, 1, 1, 1);
    }
  }

  private buildOutfit(outfit: OutfitStyle) {
    const { torso, hips } = this.rig;
    const p = this.part.bind(this);
    switch (outfit) {
      case "hoodie":
        p(torso, "sphere", this.topDark, 0, 0.4, -0.15, 0.36, 0.26, 0.24);
        p(torso, "rbox2", this.topDark, 0, 0.1, 0.17, 0.26, 0.13, 0.08, 0, 0, 0, false);
        p(torso, "capsule", this.accent, 0.05, 0.3, 0.19, 0.03, 0.12, 0.03, 0, 0, 0, false);
        p(torso, "capsule", this.accent, -0.05, 0.3, 0.19, 0.03, 0.12, 0.03, 0, 0, 0, false);
        break;
      case "jacket":
        p(torso, "torusFat", this.accent, 0, 0.41, 0, 0.3, 0.16, 0.28, 0, 0, 0, false);
        p(torso, "box", this.accent, 0, 0.2, 0.2, 0.035, 0.34, 0.02, 0, 0, 0, false);
        p(torso, "rbox2", this.topDark, 0.12, 0.12, 0.18, 0.1, 0.09, 0.05, 0, 0, 0, false);
        p(torso, "rbox2", this.topDark, -0.12, 0.12, 0.18, 0.1, 0.09, 0.05, 0, 0, 0, false);
        break;
      case "dress":
        p(hips, "cone", this.top, 0, 0.05, 0, 0.66, 0.42, 0.58);
        p(torso, "torusFat", this.accent, 0, 0.14, 0, 0.47, 0.08, 0.4, 0, 0, 0, false);
        p(torso, "sphere", this.accent, 0, 0.33, 0.185, 0.09, 0.09, 0.05, 0, 0, 0, false);
        break;
      case "overalls":
        p(torso, "rbox2", this.bottom, 0, 0.19, 0.16, 0.27, 0.27, 0.12, 0, 0, 0, false);
        p(torso, "box", this.bottom, 0.1, 0.37, 0.02, 0.055, 0.14, 0.4, 0, 0, 0, false);
        p(torso, "box", this.bottom, -0.1, 0.37, 0.02, 0.055, 0.14, 0.4, 0, 0, 0, false);
        p(torso, "sphere", this.accent, 0.1, 0.3, 0.215, 0.05, 0.05, 0.03, 0, 0, 0, false);
        p(torso, "sphere", this.accent, -0.1, 0.3, 0.215, 0.05, 0.05, 0.03, 0, 0, 0, false);
        break;
      case "tee":
        p(torso, "torusFat", this.accent, 0, 0.21, 0, 0.5, 0.1, 0.43, 0, 0, 0, false);
        p(torso, "torusFat", this.accent, 0, 0.09, 0, 0.47, 0.08, 0.4, 0, 0, 0, false);
        break;
      case "vest":
        p(torso, "sphere", this.accent, 0.13, 0.22, 0.03, 0.27, 0.46, 0.4, 0, 0, 0, false);
        p(torso, "sphere", this.accent, -0.13, 0.22, 0.03, 0.27, 0.46, 0.4, 0, 0, 0, false);
        break;
    }
  }

  private buildHair(style: HairStyle) {
    const { head } = this.rig;
    const h = this.hairM;
    const p = this.part.bind(this);
    const cap = (theta: number, tilt: number, s = 1) => p(head, capGeo(theta), h, 0, 0.012, -0.012, 0.815 * s, 0.76 * s, 0.78 * s, tilt, 0, 0);
    switch (style) {
      case "buns":
        cap(1.72, -0.34);
        p(head, "sphere", h, 0.23, 0.36, -0.03, 0.27, 0.27, 0.27);
        p(head, "sphere", h, -0.23, 0.36, -0.03, 0.27, 0.27, 0.27);
        p(head, "sphere", h, 0.13, 0.2, 0.27, 0.3, 0.16, 0.16, 0.3, 0, -0.3, false);
        p(head, "sphere", h, -0.12, 0.21, 0.27, 0.32, 0.17, 0.16, 0.3, 0, 0.25, false);
        break;
      case "spiky": {
        cap(1.7, -0.36);
        const spikes: [number, number, number, number, number][] = [
          [0, 0.4, 0.02, 0, 0],
          [0.17, 0.36, 0.0, 0, -0.55],
          [-0.17, 0.36, 0.0, 0, 0.55],
          [0.08, 0.34, -0.18, -0.6, -0.25],
          [-0.08, 0.34, -0.18, -0.6, 0.25],
          [0.28, 0.24, -0.08, -0.2, -1.0],
          [-0.28, 0.24, -0.08, -0.2, 1.0],
          [0, 0.28, 0.24, 0.85, 0.1],
          [0.16, 0.25, 0.2, 0.75, -0.5],
        ];
        for (const [x, y, z, rx, rz] of spikes) p(head, "cone", h, x, y, z, 0.2, 0.3, 0.2, rx, 0, rz);
        break;
      }
      case "ponytail":
        cap(1.75, -0.32);
        p(head, "torusFat", this.accent, 0, 0.2, -0.36, 0.14, 0.1, 0.14, 1.2, 0, 0, false);
        p(head, "sphere", h, 0, 0.12, -0.45, 0.2, 0.26, 0.2);
        p(head, "sphere", h, 0, -0.08, -0.5, 0.19, 0.3, 0.19);
        p(head, "sphere", h, 0, -0.28, -0.48, 0.14, 0.24, 0.14);
        p(head, "sphere", h, 0.16, 0.19, 0.27, 0.34, 0.16, 0.17, 0.3, 0, -0.5, false);
        p(head, "sphere", h, -0.2, 0.16, 0.25, 0.2, 0.2, 0.14, 0.2, 0, 0.6, false);
        break;
      case "bowl":
        cap(1.9, -0.2, 1.01);
        p(head, "sphere", h, 0, 0.17, 0.27, 0.62, 0.17, 0.2, 0.25, 0, 0, false);
        break;
      case "bob":
        cap(1.78, -0.3);
        p(head, "sphere", h, 0.31, -0.1, -0.03, 0.22, 0.44, 0.4);
        p(head, "sphere", h, -0.31, -0.1, -0.03, 0.22, 0.44, 0.4);
        p(head, "sphere", h, 0, -0.1, -0.24, 0.58, 0.42, 0.32);
        p(head, "sphere", h, -0.1, 0.2, 0.27, 0.42, 0.17, 0.17, 0.3, 0, 0.28, false);
        break;
      case "pigtails":
        cap(1.74, -0.32);
        for (const sx of [1, -1]) {
          p(head, "sphere", this.accent, sx * 0.37, 0.02, -0.08, 0.1, 0.1, 0.1, 0, 0, 0, false);
          p(head, "sphere", h, sx * 0.43, -0.1, -0.09, 0.2, 0.28, 0.2);
          p(head, "sphere", h, sx * 0.46, -0.31, -0.08, 0.15, 0.24, 0.15);
        }
        p(head, "sphere", h, 0, 0.19, 0.27, 0.5, 0.16, 0.18, 0.28, 0, 0, false);
        break;
      case "curly": {
        cap(1.74, -0.3);
        const puffs: [number, number, number, number][] = [
          [0, 0.36, 0, 0.32],
          [0.2, 0.3, 0.06, 0.28],
          [-0.2, 0.3, 0.06, 0.28],
          [0.12, 0.3, -0.2, 0.3],
          [-0.12, 0.3, -0.2, 0.3],
          [0.32, 0.14, -0.06, 0.26],
          [-0.32, 0.14, -0.06, 0.26],
          [0, 0.1, -0.34, 0.32],
          [0.1, 0.27, 0.22, 0.22],
          [-0.1, 0.27, 0.22, 0.22],
        ];
        for (const [x, y, z, s] of puffs) p(head, "sphere", h, x, y, z, s, s, s);
        break;
      }
      case "short":
        cap(1.66, -0.36);
        p(head, "sphere", h, 0.06, 0.24, 0.24, 0.36, 0.14, 0.16, 0.35, 0, -0.2, false);
        break;
    }
  }

  private buildAccessory(id: AccessoryId) {
    const { head, torso } = this.rig;
    const a = this.accent;
    const p = this.part.bind(this);
    switch (id) {
      case "glasses":
        for (const sx of [1, -1]) p(head, "torus", a, sx * 0.135, -0.03, 0.352, 0.19, 0.19, 0.19, Math.PI / 2, 0, 0, false);
        p(head, "box", a, 0, -0.02, 0.362, 0.08, 0.015, 0.015, 0, 0, 0, false);
        break;
      case "goggles":
        p(head, "torus", this.bottom, 0, 0.14, 0, 0.8, 0.9, 0.78, 0.18, 0, 0, false);
        for (const sx of [1, -1]) {
          p(head, "cyl", a, sx * 0.12, 0.185, 0.31, 0.17, 0.07, 0.17, 1.25, 0, 0, false);
          p(head, "cyl", faces().eye, sx * 0.12, 0.193, 0.338, 0.12, 0.03, 0.12, 1.25, 0, 0, false);
        }
        break;
      case "backpack":
        p(torso, "rbox2", a, 0, 0.1, -0.25, 0.32, 0.36, 0.2);
        p(torso, "rbox2", this.topDark, 0, 0.12, -0.36, 0.2, 0.16, 0.06, 0, 0, 0, false);
        p(torso, "box", a, 0.13, 0.32, 0, 0.04, 0.06, 0.42, 0, 0, 0, false);
        p(torso, "box", a, -0.13, 0.32, 0, 0.04, 0.06, 0.42, 0, 0, 0, false);
        break;
      case "scarf":
        p(torso, "torusFat", a, 0, 0.44, 0, 0.36, 0.26, 0.34);
        p(torso, "rbox2", a, 0.11, 0.22, 0.19, 0.1, 0.24, 0.05, 0, 0, -0.15, false);
        break;
      case "headphones":
        p(head, "arch", this.bottom, 0, 0.0, -0.02, 0.8, 0.84, 0.5, 0, 0, 0, false);
        for (const sx of [1, -1]) p(head, "cyl", a, sx * 0.405, -0.03, -0.01, 0.2, 0.1, 0.2, 0, 0, Math.PI / 2, false);
        break;
      case "beanie":
        p(head, capGeo(1.45), a, 0, 0.05, -0.02, 0.85, 0.8, 0.82, -0.34, 0, 0);
        p(head, "torusFat", this.topDark, 0, 0.14, -0.045, 0.83, 0.3, 0.8, -0.34, 0, 0, false);
        p(head, "sphere", this.topDark, 0, 0.45, -0.14, 0.15, 0.15, 0.15, 0, 0, 0, false);
        break;
      case "beret":
        p(head, "sphere", a, 0.07, 0.33, -0.04, 0.68, 0.2, 0.64, -0.12, 0, -0.22);
        p(head, "cyl", a, 0.11, 0.42, -0.05, 0.03, 0.08, 0.03, 0, 0, -0.2, false);
        break;
      case "cap":
        p(head, capGeo(1.4), a, 0, 0.06, -0.01, 0.85, 0.78, 0.82, -0.22, 0, 0);
        p(head, "sphere", a, 0, 0.16, 0.36, 0.44, 0.05, 0.36, 0.2, 0, 0, false);
        p(head, "sphere", this.topDark, 0, 0.44, -0.09, 0.07, 0.05, 0.07, 0, 0, 0, false);
        break;
      case "bow":
        p(head, "cone", a, 0.1, 0.38, -0.02, 0.18, 0.2, 0.1, 0, 0, Math.PI / 2, false);
        p(head, "cone", a, -0.1, 0.38, -0.02, 0.18, 0.2, 0.1, 0, 0, -Math.PI / 2, false);
        p(head, "sphere", a, 0, 0.38, -0.02, 0.08, 0.08, 0.08, 0, 0, 0, false);
        break;
      case "flower":
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          p(head, "sphere", faces().white, 0.31 + Math.cos(ang) * 0.055, 0.23 + Math.sin(ang) * 0.055, 0.17, 0.07, 0.07, 0.04, 0, 0.7, 0, false);
        }
        p(head, "sphere", a, 0.32, 0.23, 0.185, 0.06, 0.06, 0.05, 0, 0.7, 0, false);
        break;
      case "catears":
        for (const sx of [1, -1]) {
          p(head, "cone", this.hairM, sx * 0.2, 0.38, 0, 0.19, 0.22, 0.12, 0, 0, -sx * 0.32);
          p(head, "cone", a, sx * 0.2, 0.37, 0.025, 0.1, 0.13, 0.08, 0, 0, -sx * 0.32, false);
        }
        break;
      case "none":
        break;
    }
  }

  /** Đặt màu nguỵ trang (mức 0..1 và hai màu bề mặt). */
  setCamo(amount: number, a?: number, b?: number) {
    this.uniforms.uCamo.value = amount;
    if (a !== undefined) this.uniforms.uCamoA.value.setHex(a);
    if (b !== undefined) this.uniforms.uCamoB.value.setHex(b);
    for (const c of this.rig.cheeks) c.visible = amount < 0.4;
  }

  dispose() {
    this.rig.root.removeFromParent();
    for (const m of this.mats) m.dispose();
    for (const g of this.baked) g.dispose();
    this.baked.length = 0;
  }
}
