import * as THREE from "three";
import { BALANCE } from "../config/balance";
import { Rng } from "../core/math";
import type { HideSpot, Surface, TowerDef, Vec2 } from "../core/types";
import { ColliderWorld } from "./Colliders";
import { GroundPainter } from "./GroundPainter";
import { geo, mat, MAT_CASTS, MAT_RECEIVES, type GeoKey, type MatKey } from "./kit";
import { NavGrid } from "./NavGrid";

export type MapId = "village" | "park" | "forest" | "factory" | "island" | "neon";
/** Sảnh chờ dùng chung bộ dựng nhưng không nằm trong danh sách bản đồ thi đấu. */
export type StageId = MapId | "lobby";

export interface MapLighting {
  sky: { top: number; horizon: number; bottom: number };
  sun: { color: number; intensity: number; dir: [number, number, number] };
  hemi: { sky: number; ground: number; intensity: number };
  fog: { color: number; near: number; far: number };
  exposure: number;
  env: number;
  stars?: boolean;
  /** Bản đồ tối: nguỵ trang hiệu quả hơn. */
  dark?: boolean;
}

export interface MapDefinition {
  id: StageId;
  name: string;
  subtitle: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  features: string[];
  icon: string;
  swatch: [number, number, number];
  /** Nửa kích thước vùng chơi (m). */
  hx: number;
  hz: number;
  groundHalf: number;
  base: Surface;
  apron: number;
  /** Cao độ thảm nền ngoài rìa (mặc định sát mặt đất; Neon City đặt sâu dưới phố). */
  apronY?: number;
  lighting: MapLighting;
  ambient: { kind: "motes" | "fireflies" | "petals" | "sparks" | "bubbles"; color: number; count: number };
  seed: number;
  build(b: MapBuilder): void;
}

export interface BuiltMap {
  def: MapDefinition;
  group: THREE.Group;
  colliders: ColliderWorld;
  nav: NavGrid;
  ground: GroundPainter;
  towers: TowerDef[];
  spawn: Vec2;
  hideSpots: HideSpot[];
  hidingAreas: number;
  update(t: number, dt: number): void;
  dispose(): void;
}

export interface PartOpts {
  m?: MatKey;
  rx?: number;
  ry?: number;
  rz?: number;
  /** false = không đổ bóng (chi tiết nhỏ, đồ trang trí xa). */
  shadow?: boolean;
}

interface Batch {
  geo: GeoKey;
  mat: MatKey;
  shadow: boolean;
  matrices: number[];
  colors: number[];
}

interface State {
  /** Ma trận cho hình khối, tương đối với nhóm đang dựng. */
  m: THREE.Matrix4;
  /** Ma trận thế giới cho collider. */
  w: THREE.Matrix4;
  ry: number;
  s: number;
}

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();

/**
 * Bộ dựng bản đồ. Mỗi lệnh (box, cyl, rod...) chỉ ghi một ma trận + màu vào lô theo
 * (hình, vật liệu); `finalize` gộp mỗi lô thành một InstancedMesh.
 */
export class MapBuilder {
  readonly root = new THREE.Group();
  readonly colliders = new ColliderWorld();
  readonly ground: GroundPainter;
  readonly towers: TowerDef[] = [];
  readonly rng: Rng;
  spawn: Vec2 = { x: 0, z: 0 };

  private animators: ((t: number, dt: number) => void)[] = [];
  private targets: Map<string, Batch>[] = [new Map()];
  private groups: { group: THREE.Group; batches: Map<string, Batch> }[] = [];
  private stack: State[] = [{ m: new THREE.Matrix4(), w: new THREE.Matrix4(), ry: 0, s: 1 }];
  private propId = 0;
  private extras: THREE.Object3D[] = [];
  private disposables: { dispose(): void }[] = [];

  constructor(readonly def: MapDefinition) {
    this.rng = new Rng(def.seed);
    this.ground = new GroundPainter(def.groundHalf, def.base, def.seed + 7);
    this.root.name = `map-${def.id}`;
  }

  private get cur() {
    return this.stack[this.stack.length - 1];
  }

  // ---------------------------------------------------------------- biến đổi

  /** Dựng một cụm vật thể tại (x, z), xoay ry, tỉ lệ s. Toạ độ bên trong là cục bộ. */
  at<T>(x: number, z: number, ry: number, fn: () => T, s = 1, y = 0): T {
    const c = this.cur;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s));
    this.stack.push({
      m: c.m.clone().multiply(_m),
      w: c.w.clone().multiply(_m),
      ry: c.ry + ry,
      s: c.s * s,
    });
    const out = fn();
    this.stack.pop();
    return out;
  }

  /** Đánh dấu bắt đầu một vật thể mới (để đếm chỗ nấp theo vật thể). */
  prop() {
    return ++this.propId;
  }

  /**
   * Dựng một nhóm động (vòng đu quay, cánh quạt...). Trả về Group đặt tại (x, y, z);
   * hình bên trong dùng toạ độ cục bộ của nhóm.
   */
  group(x: number, y: number, z: number, fn: () => void): THREE.Group {
    const c = this.cur;
    const g = new THREE.Group();
    _m.makeTranslation(x, y, z);
    // Vị trí nhóm tương đối với nhóm cha đang dựng (hoặc gốc bản đồ).
    c.m.clone().multiply(_m).decompose(g.position, g.quaternion, g.scale);
    const batches = new Map<string, Batch>();
    this.targets.push(batches);
    this.stack.push({ m: new THREE.Matrix4(), w: c.w.clone().multiply(_m), ry: c.ry, s: c.s });
    fn();
    this.stack.pop();
    this.targets.pop();
    this.groups.push({ group: g, batches });
    return g;
  }

  animate(fn: (t: number, dt: number) => void) {
    this.animators.push(fn);
  }

  /** Thêm đối tượng three.js tự quản (đèn, mặt nước...). */
  add(obj: THREE.Object3D, disposable?: { dispose(): void }[]) {
    this.extras.push(obj);
    if (disposable) this.disposables.push(...disposable);
  }

  // ---------------------------------------------------------------- hình khối

  private push(g: GeoKey, mk: MatKey, color: number, shadow: boolean) {
    const key = `${g}|${mk}|${shadow ? 1 : 0}`;
    const target = this.targets[this.targets.length - 1];
    let b = target.get(key);
    if (!b) target.set(key, (b = { geo: g, mat: mk, shadow, matrices: [], colors: [] }));
    _m.compose(_p, _q, _s).premultiply(this.cur.m);
    for (let i = 0; i < 16; i++) b.matrices.push(_m.elements[i]);
    b.colors.push(color);
  }

  private prim(g: GeoKey, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    _p.set(x, y, z);
    _q.setFromEuler(_e.set(o?.rx ?? 0, o?.ry ?? 0, o?.rz ?? 0, "YXZ"));
    _s.set(sx, sy, sz);
    this.push(g, o?.m ?? "matte", color, o?.shadow ?? true);
  }

  /** Hộp, y là đáy. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("box", x, y + sy / 2, z, sx, sy, sz, color, o);
  }
  /** Hộp bo góc, y là đáy. */
  rbox(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("rbox", x, y + sy / 2, z, sx, sy, sz, color, o);
  }
  /** Hộp bo rất tròn (đồ chơi, gối). */
  pillow(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("rbox2", x, y + sy / 2, z, sx, sy, sz, color, o);
  }
  /** Trụ đứng, d = đường kính, y là đáy. */
  cyl(x: number, y: number, z: number, d: number, h: number, color: number, o?: PartOpts & { sides?: 6 | 8 }) {
    this.prim(o?.sides === 6 ? "cyl6" : o?.sides === 8 ? "cyl8" : "cyl", x, y + h / 2, z, d, h, d, color, o);
  }
  /** Trụ thuôn (đáy to, đỉnh nhỏ). */
  taper(x: number, y: number, z: number, d: number, h: number, color: number, o?: PartOpts) {
    this.prim("taper", x, y + h / 2, z, d, h, d, color, o);
  }
  cone(x: number, y: number, z: number, d: number, h: number, color: number, o?: PartOpts) {
    this.prim("cone", x, y + h / 2, z, d, h, d, color, o);
  }
  /** Chóp bốn mặt (mái tháp). */
  pyramid(x: number, y: number, z: number, sx: number, h: number, sz: number, color: number, o?: PartOpts) {
    this.prim("cone4", x, y + h / 2, z, sx, h, sz, color, o);
  }
  /** Mái tam giác: sx = bề ngang mái, sz = chiều dài nóc. */
  prism(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("prism", x, y + sy / 2, z, sx, sy, sz, color, o);
  }
  /** Cầu, y là tâm. */
  ball(x: number, y: number, z: number, d: number, color: number, o?: PartOpts) {
    this.prim("sphere", x, y, z, d, d, d, color, o);
  }
  /** Elip, y là tâm. */
  ell(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("sphere", x, y, z, sx, sy, sz, color, o);
  }
  /** Khối lùm xùm mềm (tán cây, bụi), y là tâm. */
  blob(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("blob", x, y, z, sx, sy, sz, color, o);
  }
  /** Đá, y là đáy. */
  stone(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o?: PartOpts) {
    this.prim("rock", x, y + sy * 0.42, z, sx, sy, sz, color, o);
  }
  /** Vòm, y là đáy. */
  dome(x: number, y: number, z: number, d: number, h: number, color: number, o?: PartOpts) {
    this.prim("dome", x, y + h / 2, z, d, h, d, color, o);
  }
  /** Vòng xuyến nằm ngang, y là tâm. Dùng rx/rz để dựng đứng. */
  torus(x: number, y: number, z: number, d: number, color: number, o?: PartOpts & { fat?: boolean; thick?: number }) {
    const t = o?.thick ?? 1;
    this.prim(o?.fat ? "torusFat" : "torus", x, y, z, d, d * t, d, color, o);
  }
  /** Cổng vòm đứng trong mặt XY, y là chân vòm. */
  arch(x: number, y: number, z: number, w: number, h: number, color: number, o?: PartOpts & { depth?: number }) {
    this.prim("arch", x, y, z, w, h * 2, (o?.depth ?? 1) * w, color, o);
  }
  capsule(x: number, y: number, z: number, d: number, h: number, color: number, o?: PartOpts) {
    this.prim("capsule", x, y + h / 2, z, d * 2, h, d * 2, color, o);
  }

  /** Thanh tròn nối hai điểm (thanh giằng, dây, nan hoa). */
  rod(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, d: number, color: number, o?: { m?: MatKey; shadow?: boolean; sides?: 8 }) {
    _dir.set(x2 - x1, y2 - y1, z2 - z1);
    const len = _dir.length();
    if (len < 1e-5) return;
    _p.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    _q.setFromUnitVectors(_up, _dir.multiplyScalar(1 / len));
    _s.set(d, len, d);
    this.push(o?.sides === 8 ? "cyl8" : "cyl", o?.m ?? "matte", color, o?.shadow ?? true);
  }

  /** Thanh hộp nối hai điểm trên mặt phẳng ngang (xà, ván, lan can). */
  beam(x1: number, z1: number, x2: number, z2: number, y: number, w: number, h: number, color: number, o?: PartOpts) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = Math.atan2(-(z2 - z1), x2 - x1);
    this.box((x1 + x2) / 2, y, (z1 + z2) / 2, len, h, w, color, { ...o, ry });
  }

  // ---------------------------------------------------------------- va chạm

  private worldXZ(x: number, z: number) {
    _p.set(x, 0, z).applyMatrix4(this.cur.w);
    return _p;
  }

  /** Hộp va chạm (tâm x,z; kích thước sx×sz; cao h). */
  solid(
    x: number,
    z: number,
    sx: number,
    sz: number,
    h: number,
    surface: Surface | null,
    o?: { ry?: number; y0?: number; solid?: boolean; vision?: boolean },
  ) {
    const c = this.cur;
    const p = this.worldXZ(x, z);
    const y0 = (o?.y0 ?? 0) * c.s + p.y;
    return this.colliders.addBox(p.x, p.z, (sx / 2) * c.s, (sz / 2) * c.s, c.ry + (o?.ry ?? 0), y0, y0 + h * c.s, surface, this.propId, o?.solid ?? true, o?.vision ?? true);
  }

  /** Trụ va chạm (tâm x,z; đường kính d; cao h). */
  solidCyl(x: number, z: number, d: number, h: number, surface: Surface | null, o?: { y0?: number; solid?: boolean; vision?: boolean }) {
    const c = this.cur;
    const p = this.worldXZ(x, z);
    const y0 = (o?.y0 ?? 0) * c.s + p.y;
    return this.colliders.addCyl(p.x, p.z, (d / 2) * c.s, y0, y0 + h * c.s, surface, this.propId, o?.solid ?? true, o?.vision ?? true);
  }

  /** Vùng cấm đi vô hình (nước, vực, ngoài rìa). Không chặn tầm nhìn. */
  blocker(x: number, z: number, sx: number, sz: number, ry = 0) {
    this.prop();
    return this.solid(x, z, sx, sz, 40, null, { ry, y0: -10, vision: false });
  }

  blockerCyl(x: number, z: number, d: number) {
    this.prop();
    return this.solidCyl(x, z, d, 40, null, { y0: -10, vision: false });
  }

  tower(name: string, x: number, y: number, z: number) {
    const p = this.worldXZ(x, z);
    this.towers.push({ name, x: p.x, y, z: p.z });
  }

  // ---------------------------------------------------------------- hoàn tất

  private buildBatches(batches: Map<string, Batch>, parent: THREE.Object3D) {
    const color = new THREE.Color();
    batches.forEach((b) => {
      const n = b.colors.length;
      const mesh = new THREE.InstancedMesh(geo(b.geo), mat(b.mat), n);
      mesh.instanceMatrix.array.set(b.matrices);
      for (let i = 0; i < n; i++) mesh.setColorAt(i, color.setHex(b.colors[i]));
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = b.shadow && MAT_CASTS[b.mat];
      mesh.receiveShadow = MAT_RECEIVES[b.mat];
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      if (b.mat === "glass" || b.mat === "water") mesh.renderOrder = 2;
      mesh.name = `${b.geo}-${b.mat}`;
      parent.add(mesh);
    });
  }

  finalize(anisotropy: number): BuiltMap {
    const def = this.def;
    this.buildBatches(this.targets[0], this.root);
    for (const g of this.groups) {
      this.buildBatches(g.batches, g.group);
      // Nhóm con đã được gắn vào nhóm cha (vd. cabin của vòng đu quay) thì giữ nguyên.
      if (!g.group.parent) this.root.add(g.group);
    }
    for (const e of this.extras) this.root.add(e);

    // Mặt đất có hoạ tiết + thảm nền kéo tới chân trời.
    const tex = this.ground.toTexture(anisotropy);
    const groundMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0, alphaTest: this.ground.cutout ? 0.5 : 0 });
    const groundGeo = new THREE.PlaneGeometry(def.groundHalf * 2, def.groundHalf * 2);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    ground.name = "ground";
    this.root.add(ground);

    const apronMat = new THREE.MeshStandardMaterial({ color: def.apron, roughness: 1 });
    const apronGeo = new THREE.PlaneGeometry(2400, 2400);
    apronGeo.rotateX(-Math.PI / 2);
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.y = def.apronY ?? -0.06;
    apron.receiveShadow = false;
    apron.name = "apron";
    this.root.add(apron);

    // Rào va chạm quanh vùng chơi.
    const { hx, hz } = def;
    const wall = 4;
    this.prop();
    this.colliders.addBox(0, -hz - wall / 2, hx + wall, wall / 2, 0, -10, 30, null, this.propId, true, false);
    this.colliders.addBox(0, hz + wall / 2, hx + wall, wall / 2, 0, -10, 30, null, this.propId, true, false);
    this.colliders.addBox(-hx - wall / 2, 0, wall / 2, hz + wall, 0, -10, 30, null, this.propId, true, false);
    this.colliders.addBox(hx + wall / 2, 0, wall / 2, hz + wall, 0, -10, 30, null, this.propId, true, false);
    this.colliders.build();

    const nav = new NavGrid(hx, hz, BALANCE.world.navCell);
    nav.build(this.colliders, BALANCE.character.radius + 0.06, BALANCE.character.stepHeight, this.spawn);

    const { hideSpots, hidingAreas } = this.collectHideSpots(nav);
    const animators = this.animators;
    const root = this.root;
    const disposables = [tex, groundMat, groundGeo, apronMat, apronGeo, ...this.disposables];

    return {
      def,
      group: root,
      colliders: this.colliders,
      nav,
      ground: this.ground,
      towers: this.towers,
      spawn: this.spawn,
      hideSpots,
      hidingAreas,
      update(t, dt) {
        for (const a of animators) a(t, dt);
      },
      dispose() {
        root.traverse((o) => {
          const im = o as THREE.InstancedMesh;
          if (im.isInstancedMesh) im.dispose();
        });
        root.removeFromParent();
        for (const d of disposables) d.dispose();
      },
    };
  }

  /** Tự sinh chỗ nấp: các điểm đứng được sát mép vật thể có bề mặt nguỵ trang. */
  private collectHideSpots(nav: NavGrid) {
    const spots: HideSpot[] = [];
    const props = new Set<number>();
    const gap = BALANCE.character.radius + 0.22;
    const tryAdd = (x: number, z: number, facing: number, surface: Surface, propId: number) => {
      if (!nav.isReachable(x, z)) return;
      for (const s of spots) if (Math.hypot(s.x - x, s.z - z) < 1.1) return;
      spots.push({ x, z, facing, surface, propId });
      props.add(propId);
    };
    for (const c of this.colliders.list) {
      if (!c.surface || !c.solid || c.y1 - c.y0 < 0.55 || c.y0 > 0.4) continue;
      if (c.shape === "cyl") {
        const n = c.r > 1.2 ? 8 : 5;
        const off = this.rng.range(0, Math.PI * 2);
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          tryAdd(c.x + Math.cos(a) * (c.r + gap), c.z + Math.sin(a) * (c.r + gap), Math.atan2(Math.cos(a), Math.sin(a)), c.surface, c.propId);
        }
      } else {
        const sides: [number, number, number][] = [
          [1, 0, c.hx],
          [-1, 0, c.hx],
          [0, 1, c.hz],
          [0, -1, c.hz],
        ];
        for (const [nx, nz, half] of sides) {
          const along = nx ? c.hz : c.hx;
          const count = Math.max(1, Math.min(4, Math.round((along * 2) / 2.4)));
          for (let i = 0; i < count; i++) {
            const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (along * 2 - 0.8);
            const lx = nx * (half + gap) + (nx ? 0 : t);
            const lz = nz * (half + gap) + (nz ? 0 : t);
            const wx = c.x + lx * c.cos + lz * c.sin;
            const wz = c.z - lx * c.sin + lz * c.cos;
            const fx = nx * c.cos + nz * c.sin;
            const fz = -nx * c.sin + nz * c.cos;
            tryAdd(wx, wz, Math.atan2(fx, fz), c.surface, c.propId);
          }
        }
      }
    }
    // Thêm vài chỗ nấp giữa nền (cỏ, cát...) để người tìm không chỉ soi mép vật thể.
    const open = Math.round(spots.length * 0.12) + 4;
    for (let i = 0; i < open; i++) {
      const p = nav.randomReachable(this.rng);
      if (!p) break;
      if (this.colliders.nearestSurface(p.x, p.z, 1.6)) continue;
      tryAdd(p.x, p.z, this.rng.range(-Math.PI, Math.PI), this.ground.surfaceAt(p.x, p.z), -1 - i);
    }
    return { hideSpots: spots, hidingAreas: props.size };
  }
}
