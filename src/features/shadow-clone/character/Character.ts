import * as THREE from "three";
import { BALANCE } from "../config/balance";
import type { CharacterLook, Personality } from "../config/characters";
import { getPose, type PoseId } from "../config/poses";
import { damp } from "../core/math";
import type { Surface } from "../core/types";
import type { ColliderWorld } from "../world/Colliders";
import { CharacterAnimator, type AnimMode } from "./AnimationManager";
import { CharacterController, NO_MOVE, type MoveIntent } from "./CharacterController";
import { BODY_DIMS, type BodyKind } from "../config/body";
import { CharacterModel } from "./CharacterModel";
import { emptyPaintTexture, PaintLayer, type PaintStats } from "./PaintLayer";

export type CharacterKind = "real" | "clone" | "seeker";

export interface CamoState {
  active: boolean;
  surface: Surface | null;
  /** 0..1: mức chuyển màu hiện tại (đã làm mượt). */
  amount: number;
  /** 0..1: độ khớp màu với môi trường xung quanh ngay lúc này. */
  quality: number;
  cooldown: number;
  probeTimer: number;
}

let blobGeo: THREE.CircleGeometry | null = null;
let nextId = 1;

export function disposeCharacterShared() {
  blobGeo?.dispose();
  blobGeo = null;
}

/** Một nhân vật trong trận: Hider thật và phân thân (hình nhân trắng), hoặc Seeker (nhân vật hoạt hình). */
export class Character {
  readonly id = nextId++;
  readonly model: CharacterModel;
  readonly ctrl: CharacterController;
  readonly anim: CharacterAnimator;
  readonly group: THREE.Group;

  isPlayer = false;
  alive = true;
  captured = false;
  removed = false;
  /** Đứng yên tuyệt đối (Seeker trên tháp, nhân vật trưng bày). */
  frozen = false;

  camo: CamoState = { active: false, surface: null, amount: 0, quality: 0, cooldown: 0, probeTimer: 0 };
  intent: MoveIntent = { ...NO_MOVE };

  /** Mức nghi ngờ của AI Seeker (0..1). */
  suspicion = 0;
  /** Dấu do người chơi Seeker gắn: 0 = không, 1 = nghi ngờ, 2 = loại trừ. */
  mark = 0;
  /** Thời gian liên tục bị tâm ngắm soi (giây). */
  watched = 0;

  sync: (() => number) | null = null;
  lookYaw = 0;
  nervous = 0;
  aim = false;
  aimPitch = 0;
  mode: AnimMode = "normal";
  /** Tư thế trốn đang chọn (hình nhân giữ nguyên cả khi trượt đi). */
  pose: PoseId = "stand";
  /** Lớp sơn vẽ tay; null nếu chưa vẽ gì. */
  paint: PaintLayer | null = null;

  private readonly hit: { head: number; chest: number; hips: number; knees: number; feet: number };
  private blob: THREE.Mesh;
  private blobMat: THREE.MeshBasicMaterial;
  private vanishTimer = -1;
  private groundY = 0;

  constructor(
    readonly kind: CharacterKind,
    readonly teamId: number,
    readonly name: string,
    look: CharacterLook,
    personality: Personality,
    world: ColliderWorld,
    hx: number,
    hz: number,
    parent: THREE.Object3D,
    body: BodyKind = "toon",
  ) {
    this.model = new CharacterModel(look, body);
    this.group = this.model.rig.root;
    this.ctrl = new CharacterController(world, hx, hz);
    this.anim = new CharacterAnimator(this.model.rig, personality, this.id * 1.618, body);
    this.hit = BODY_DIMS[body].hit;
    if (!blobGeo) {
      blobGeo = new THREE.CircleGeometry(0.42, 20);
      blobGeo.rotateX(-Math.PI / 2);
    }
    this.blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
    this.blob = new THREE.Mesh(blobGeo, this.blobMat);
    this.blob.renderOrder = 1;
    parent.add(this.group, this.blob);
  }

  get x() {
    return this.ctrl.x;
  }
  get z() {
    return this.ctrl.z;
  }
  get y() {
    return this.ctrl.y;
  }
  get isClone() {
    return this.kind === "clone";
  }
  /** Còn là mục tiêu hợp lệ trên sân. */
  get targetable() {
    return this.alive && !this.captured && !this.removed && this.vanishTimer < 0;
  }
  get headY() {
    return this.ctrl.y + this.anim.shape.head.y;
  }
  get chestY() {
    return this.ctrl.y + this.anim.shape.chest.y;
  }
  /** Tâm đầu theo phương ngang: lệch khỏi gốc khi nhân vật nằm, cúi gập hoặc nghiêng người. */
  get headX() {
    const h = this.anim.shape.head;
    return this.ctrl.x + Math.sin(this.ctrl.yaw) * h.z + Math.cos(this.ctrl.yaw) * h.x;
  }
  get headZ() {
    const h = this.anim.shape.head;
    return this.ctrl.z + Math.cos(this.ctrl.yaw) * h.z - Math.sin(this.ctrl.yaw) * h.x;
  }
  /** Đang giữ một tư thế thấp (cuộn tròn, ngồi, nằm): khó bị chú ý như khi ngồi. */
  get low() {
    return this.anim.poseWeight > 0.6 && getPose(this.pose).low;
  }

  /** Đặt tư thế trốn. `snap` = vào thẳng tư thế, không chuyển tiếp. */
  setPose(id: PoseId, snap = false) {
    this.pose = id;
    if (snap) this.anim.snapPose(id);
  }

  /** Lấy (hoặc tạo) lớp sơn để vẽ lên nhân vật này. */
  ensurePaint() {
    if (!this.paint) this.setPaint(new PaintLayer());
    return this.paint as PaintLayer;
  }

  /** Gắn một lớp sơn (nhân vật giữ quyền sở hữu và sẽ tự huỷ nó). */
  setPaint(layer: PaintLayer | null) {
    if (this.paint && this.paint !== layer) this.paint.dispose();
    this.paint = layer;
    const u = this.model.uniforms;
    u.uPaint.value = layer ? layer.texture : emptyPaintTexture();
    u.uPaintOn.value = layer ? 1 : 0;
  }

  /** Sao chép ngoại hình trốn của nhân vật khác: tư thế và toàn bộ nét vẽ tại thời điểm này. */
  copyDisguise(from: Character) {
    this.setPose(from.pose, true);
    this.setPaint(from.paint && from.paint.version > 0 ? new PaintLayer(from.paint) : null);
  }

  /** Đổi tư thế và lớp sơn với nhân vật khác (khi hai thân xác hoán đổi vị trí). */
  swapDisguise(other: Character) {
    const pose = this.pose;
    const paint = this.paint;
    const theirs = other.paint;
    // Gỡ tham chiếu trước để `setPaint` không huỷ nhầm lớp sơn đang được chuyển chủ.
    this.paint = null;
    other.paint = null;
    this.setPaint(theirs);
    other.setPaint(paint);
    this.setPose(other.pose, true);
    other.setPose(pose, true);
  }

  get paintStats(): PaintStats | null {
    return this.paint ? this.paint.stats(this.model.surfaceVoxels) : null;
  }

  place(x: number, z: number, yaw: number, y = 0) {
    this.ctrl.teleport(x, z, yaw, y);
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  /** Bật hiệu ứng tan biến rồi tự gỡ khỏi sân. */
  vanish() {
    if (this.vanishTimer >= 0) return;
    this.alive = false;
    this.vanishTimer = this.anim.playVanish();
  }

  flash(v = 1) {
    this.model.uniforms.uFlash.value = v;
  }

  update(dt: number) {
    if (this.removed) return;
    if (!this.frozen && this.mode !== "captured" && this.vanishTimer < 0) {
      // Hình nhân là bức tượng cứng: không có động tác ngồi thụp, muốn thấp thì chọn tư thế thấp.
      if (this.model.body === "doll") this.intent.crouch = false;
      this.ctrl.step(dt, this.intent);
    } else {
      this.ctrl.speed = 0;
      this.ctrl.yawRate = 0;
      this.ctrl.justLanded = false;
    }
    const c = this.ctrl;
    this.group.position.set(c.x, c.y, c.z);
    this.group.rotation.y = c.yaw;
    if (c.grounded) this.groundY = c.y;

    this.anim.update(dt, {
      speed: c.speed,
      grounded: c.grounded,
      vy: c.vy,
      crouch: c.crouching,
      yawRate: c.yawRate,
      justLanded: c.justLanded,
      aim: this.aim,
      aimPitch: this.aimPitch,
      mode: this.mode,
      sync: this.sync ? this.sync() : undefined,
      lookYaw: this.lookYaw,
      nervous: this.nervous,
      pose: this.pose,
    });

    // Chuyển màu nguỵ trang mượt.
    const cm = this.camo;
    const step = dt / BALANCE.camouflage.blendTime;
    cm.amount = cm.active ? Math.min(1, cm.amount + step) : Math.max(0, cm.amount - step * 1.5);
    if (cm.cooldown > 0) cm.cooldown -= dt;
    this.model.setCamo(cm.amount * BALANCE.camouflage.effectiveness);
    const u = this.model.uniforms.uFlash;
    if (u.value > 0.001) u.value = damp(u.value, 0, 5, dt);

    // Bóng tiếp đất. Bóng của phân thân nhạt hơn một chút và thỉnh thoảng chập chờn.
    const air = Math.max(0, c.y - this.groundY);
    this.blob.position.set(c.x, this.groundY + 0.025, c.z);
    const bs = Math.max(0.4, 1 - air * 0.35) * (c.crouching ? 1.12 : 1);
    // Nằm hoặc cúi gập thì bóng kéo dài theo thân.
    const sh = this.anim.shape;
    const reach = Math.abs(sh.head.z - sh.feet.z) * 0.5;
    this.blob.position.x += Math.sin(c.yaw) * (sh.head.z + sh.feet.z) * 0.5;
    this.blob.position.z += Math.cos(c.yaw) * (sh.head.z + sh.feet.z) * 0.5;
    this.blob.rotation.y = c.yaw;
    this.blob.scale.set(bs, 1, bs * (1 + reach * 2.1));
    let op = 0.3;
    if (this.isClone && this.sync) {
      const ph = (this.sync() + this.id * 0.37) % 3.4;
      op = 0.24 - (ph < 0.38 ? Math.sin((ph / 0.38) * Math.PI) * 0.13 : 0);
    }
    this.blobMat.opacity = op * (this.mode === "captured" ? 0.5 : 1);

    if (this.vanishTimer >= 0) {
      this.vanishTimer -= dt;
      if (this.vanishTimer <= 0) {
        this.removed = true;
        this.group.visible = false;
        this.blob.visible = false;
      }
    }
  }

  /** Giao tia với thân nhân vật (đầu, thân, chân). Trả về t hoặc -1. */
  hitTest(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, inflate = 0) {
    const c = this.ctrl;
    let best = -1;
    const sh = this.anim.shape;
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);
    const test = (p: THREE.Vector3, r: number) => {
      const lx = ox - (c.x + fx * p.z + fz * p.x);
      const ly = oy - (c.y + p.y);
      const lz = oz - (c.z + fz * p.z - fx * p.x);
      const b = lx * dx + ly * dy + lz * dz;
      const cc = lx * lx + ly * ly + lz * lz - (r + inflate) * (r + inflate);
      const disc = b * b - cc;
      if (disc < 0) return;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && (best < 0 || t < best)) best = t;
    };
    test(sh.head, this.hit.head);
    test(sh.chest, this.hit.chest);
    test(sh.hips, this.hit.hips);
    if (this.hit.knees > 0) test(sh.knees, this.hit.knees);
    test(sh.feet, this.hit.feet);
    return best;
  }

  setVisible(v: boolean) {
    this.group.visible = v && !this.removed;
    this.blob.visible = v && !this.removed;
  }

  dispose() {
    this.setPaint(null);
    this.model.dispose();
    this.blob.removeFromParent();
    this.blobMat.dispose();
  }
}
