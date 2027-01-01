import * as THREE from "three";
import { BALANCE } from "../config/balance";
import { BODY_DIMS, type BodyDims, type BodyKind } from "../config/body";
import type { Personality } from "../config/characters";
import { POSE_BASE, POSE_KEYS, poseValues, type PoseId, type PoseKey } from "../config/poses";
import { clamp, damp, easeOutBack, lerp, noise1 } from "../core/math";
import type { CharacterRig } from "./rig";

export type AnimMode = "normal" | "captured";

export interface AnimInput {
  speed: number;
  grounded: boolean;
  vy: number;
  crouch: boolean;
  yawRate: number;
  justLanded: boolean;
  /** Đang cầm súng ngắm (Seeker). */
  aim: boolean;
  aimPitch: number;
  mode: AnimMode;
  /**
   * Đồng hồ dùng chung của phân thân. Có giá trị → cử động rảnh lặp đều, cùng pha với các
   * phân thân khác của chủ. Không có → cử động "người thật", lệch nhịp và ngẫu hứng.
   */
  sync?: number;
  /** Góc ngoái đầu thêm (radian), ví dụ liếc về phía tháp canh. */
  lookYaw: number;
  /** 0..1: run rẩy khi bị soi lâu. */
  nervous: number;
  /** Tư thế trốn đang chọn (chỉ hình nhân dùng): giữ nguyên cả khi đứng yên lẫn khi trượt đi. */
  pose: PoseId;
}

/**
 * Tâm các khối thân (đầu, ngực, hông, gối, chân) trong hệ toạ độ của nhân vật (x: sang trái,
 * y: lên, z: ra trước), tính lại mỗi khung hình từ chính các khớp. Dùng cho dò trúng đạn, tầm
 * nhìn, máy quay.
 */
export interface BodyShape {
  head: THREE.Vector3;
  chest: THREE.Vector3;
  hips: THREE.Vector3;
  knees: THREE.Vector3;
  feet: THREE.Vector3;
}

const ONE = new THREE.Vector3(1, 1, 1);
const _pivot = new THREE.Matrix4();
const _hips = new THREE.Matrix4();
const _torso = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _p = new THREE.Vector3();

const C = BALANCE.character;

/**
 * Hoạt hoạ thủ tục. Nhân vật hoạt hình (Seeker): mọi dáng (đứng, đi, chạy, ngồi, nhảy, ngắm
 * bắn, nạp đạn, bị bắt) là hàm của trạng thái di chuyển, pha trộn mượt bằng các hệ số.
 * Hình nhân (Hider): một bức tượng nhỏ, chỉ giữ tư thế đang chọn và trượt đi, không bước chân.
 */
export class CharacterAnimator {
  private time = 0;
  private idleT: number;
  private gait = 0;
  private move = 0;
  private run = 0;
  private crouch = 0;
  private air = 0;
  private squash = 0;
  private flinch = 0;
  private recoil = 0;
  private reload = 0;
  private aim = 0;
  private spawn = 1;
  private vanish = 0;
  private captured = 0;
  private blink = 0;
  private nextBlink: number;
  private look = 0;
  private nervous = 0;
  private readonly seed: number;
  private poseId: PoseId = "stand";
  private poseTarget: Record<PoseKey, number> = { ...POSE_BASE };
  private pv: Record<PoseKey, number> = { ...POSE_BASE };
  /** 0..1: mức đang giữ tư thế trốn. */
  poseWeight = 0;
  readonly shape: BodyShape;
  private readonly d: BodyDims;

  constructor(
    private rig: CharacterRig,
    private p: Personality,
    seed: number,
    private body: BodyKind = "toon",
  ) {
    this.seed = seed;
    this.idleT = seed * 3.7;
    this.nextBlink = 1 + (seed % 3);
    const d = (this.d = BODY_DIMS[body]);
    const knee = d.hipsY + 0.02 - d.thigh;
    this.shape = {
      head: new THREE.Vector3(0, d.hipsY + d.neckY + d.headY, 0),
      chest: new THREE.Vector3(0, d.hipsY + d.chestY, 0),
      hips: new THREE.Vector3(0, d.hipsY, 0),
      knees: new THREE.Vector3(0, knee, 0),
      feet: new THREE.Vector3(0, knee + d.feetY, 0),
    };
    if (body === "doll") this.poseWeight = 1;
  }

  private low = 0;
  /** Ghi nhận một khối cầu của thân (tâm cho trong hệ của khớp `m`) để tìm điểm thấp nhất. */
  private touch(m: THREE.Matrix4, x: number, y: number, z: number, rad: number) {
    _p.set(x, y, z).applyMatrix4(m);
    if (_p.y - rad < this.low) this.low = _p.y - rad;
    return _p;
  }

  /**
   * Từ dáng hiện tại của các khớp (bỏ qua co giãn hiệu ứng), tính lại tâm các khối thân và trả
   * về độ cao của điểm thấp nhất trên thân so với gốc nhân vật: âm là đang lún xuống đất.
   */
  private solve() {
    const r = this.rig;
    const d = this.d;
    const sh = this.shape;
    const R = d.r;
    this.low = Infinity;
    _pivot.compose(r.pivot.position, r.pivot.quaternion, ONE);
    r.hips.updateMatrix();
    _hips.multiplyMatrices(_pivot, r.hips.matrix);
    sh.hips.copy(this.touch(_hips, 0, 0, 0, R.hips));
    r.torso.updateMatrix();
    _torso.multiplyMatrices(_hips, r.torso.matrix);
    this.touch(_torso, 0, d.shoulderY * 0.08, 0, R.torso);
    this.touch(_torso, 0, d.shoulderY * 0.95, 0, R.torso);
    sh.chest.copy(this.touch(_torso, 0, d.chestY, 0, R.torso));
    r.neck.updateMatrix();
    r.head.updateMatrix();
    _m.multiplyMatrices(_torso, r.neck.matrix).multiply(r.head.matrix);
    sh.head.copy(this.touch(_m, 0, 0, 0, R.head));
    for (let k = 0; k < 2; k++) {
      const arm = k ? r.armR : r.armL;
      const fore = k ? r.foreR : r.foreL;
      arm.updateMatrix();
      fore.updateMatrix();
      _m.multiplyMatrices(_torso, arm.matrix);
      _m2.multiplyMatrices(_m, fore.matrix);
      this.touch(_m2, 0, 0, 0, R.arm);
      this.touch(_m2, 0, -(d.foreArm - R.arm), 0, R.arm);
    }
    sh.knees.set(0, 0, 0);
    sh.feet.set(0, 0, 0);
    for (let k = 0; k < 2; k++) {
      const leg = k ? r.legR : r.legL;
      const shin = k ? r.shinR : r.shinL;
      leg.updateMatrix();
      shin.updateMatrix();
      _m.multiplyMatrices(_hips, leg.matrix);
      _m2.multiplyMatrices(_m, shin.matrix);
      this.touch(_m, 0, 0, 0, R.leg);
      sh.knees.add(this.touch(_m2, 0, 0, 0, R.leg));
      this.touch(_m2, 0, -(d.shin - R.leg), 0, R.leg);
      sh.feet.add(_p.set(0, d.feetY, 0).applyMatrix4(_m2));
    }
    sh.knees.multiplyScalar(0.5);
    sh.feet.multiplyScalar(0.5);
    return this.low;
  }

  /** Bắt đầu hiệu ứng hiện ra (phân thân được triệu hồi). */
  playSpawn() {
    this.spawn = 0;
    this.vanish = 0;
  }
  /** Bắt đầu hiệu ứng tan biến. Trả về thời lượng (giây). */
  playVanish() {
    this.vanish = 0.0001;
    return 0.3;
  }
  playFlinch(strength = 1) {
    this.flinch = Math.max(this.flinch, strength);
  }
  playRecoil() {
    this.recoil = 1;
  }
  playReload(duration: number) {
    this.reload = duration;
    this.reloadTotal = duration;
  }
  private reloadTotal = 1;

  /** Vào thẳng tư thế, không chuyển động chuyển tiếp (phân thân vừa được đặt, nhân vật trưng bày). */
  snapPose(id: PoseId) {
    this.poseId = id;
    this.poseTarget = poseValues(id);
    Object.assign(this.pv, this.poseTarget);
  }

  update(dt: number, i: AnimInput) {
    if (this.body === "doll") {
      this.updateDoll(dt, i);
      return;
    }
    const r = this.rig;
    const d = this.d;
    this.time += dt;
    const moving = i.speed > 0.3;
    this.move = damp(this.move, moving ? 1 : 0, 11, dt);
    this.run = damp(this.run, clamp((i.speed - C.walkSpeed) / (C.runSpeed - C.walkSpeed), 0, 1), 8, dt);
    this.crouch = damp(this.crouch, i.crouch ? 1 : 0, 11, dt);
    this.air = damp(this.air, i.grounded ? 0 : 1, 16, dt);
    this.aim = damp(this.aim, i.aim ? 1 : 0, 10, dt);
    this.look = damp(this.look, i.lookYaw, 5, dt);
    this.nervous = damp(this.nervous, i.nervous, 6, dt);
    if (i.justLanded) this.squash = 1;
    this.squash = damp(this.squash, 0, 9, dt);
    this.flinch = damp(this.flinch, 0, 4.5, dt);
    this.recoil = damp(this.recoil, 0, 9, dt);
    if (this.reload > 0) this.reload = Math.max(0, this.reload - dt);
    if (this.spawn < 1) this.spawn = Math.min(1, this.spawn + dt / 0.5);
    if (this.vanish > 0) this.vanish = Math.min(1, this.vanish + dt / 0.3);
    this.captured = damp(this.captured, i.mode === "captured" ? 1 : 0, 5, dt);

    // Đồng hồ cử động rảnh: phân thân chạy đều theo đồng hồ chung, người thật lệch nhịp.
    const natural = i.sync === undefined;
    if (natural) this.idleT += dt * this.p.tempo * (1 + 0.3 * noise1(this.time * 0.31, this.seed));
    const t = natural ? this.idleT : (i.sync as number) * 1.05;
    const idle = 1 - this.move;

    if (moving) this.gait += dt * (5 + i.speed * 1.6) * (1 - 0.25 * this.crouch);
    const swing = Math.sin(this.gait);
    const legAmp = lerp(0.58, 1.0, this.run) * this.move * (1 - 0.3 * this.crouch) * (1 - this.air);
    const armAmp = lerp(0.55, 0.22, this.run) * this.move;

    const breath = Math.sin(t * 2.05);
    const bob =
      Math.abs(Math.cos(this.gait)) * lerp(0.032, 0.075, this.run) * this.move +
      (0.007 * breath + Math.abs(Math.sin(t * 1.55)) * 0.012 * this.p.bounce) * idle;
    const sway = Math.sin(t * 0.9) * 0.04 * this.p.sway * idle;

    // ---- thân
    const floatY = this.captured * (0.5 + Math.sin(this.time * 2.6) * 0.06);
    r.pivot.position.y = bob - d.crouchDrop * this.crouch - 0.15 * this.flinch + floatY;
    r.pivot.position.x = Math.sin(this.time * 47) * 0.011 * this.nervous;
    const stretch = 1 + clamp(i.vy * 0.012, -0.08, 0.12) * this.air - 0.22 * this.squash - 0.1 * this.flinch;
    let scaleXZ = 1 + 0.13 * this.squash + 0.05 * this.flinch;
    let scaleY = stretch;
    let scaleAll = 1;
    if (this.spawn < 1) {
      scaleAll = Math.max(0.001, easeOutBack(this.spawn));
      r.pivot.rotation.y = (1 - this.spawn) * 5;
    } else {
      r.pivot.rotation.y = this.captured * Math.sin(this.time * 1.3) * 0.5;
    }
    if (this.vanish > 0) {
      scaleY *= Math.max(0.02, 1 - this.vanish);
      scaleXZ *= 1 + 0.5 * Math.sin(this.vanish * Math.PI);
      if (this.vanish >= 1) scaleAll = 0.001;
    }
    r.pivot.scale.set(scaleXZ * scaleAll, scaleY * scaleAll, scaleXZ * scaleAll);

    const lean = (0.1 + 0.3 * this.run) * this.move + 0.34 * this.crouch + 0.25 * this.flinch - 0.18 * this.recoil * this.aim;
    r.torso.rotation.x = lean * (1 - this.captured);
    r.torso.rotation.z = sway + clamp(-i.yawRate * 0.035, -0.22, 0.22) * this.move;
    r.torso.rotation.y = 0.32 * this.aim + swing * 0.1 * this.move;
    r.torso.scale.y = 1 + 0.02 * breath * idle;
    r.hips.position.x = sway * 0.35;

    // ---- đầu
    const lookYaw = natural
      ? noise1(t * 0.33, this.seed + 3) * 0.55 * this.p.curiosity
      : Math.sin(t * 0.52) * 0.3;
    const lookPitch = natural ? noise1(t * 0.27, this.seed + 9) * 0.13 : Math.sin(t * 0.4) * 0.05;
    r.neck.rotation.y = (lookYaw * idle + this.look) * (1 - this.aim) - 0.3 * this.aim;
    r.neck.rotation.x =
      lookPitch * idle - lean * 0.75 + 0.45 * this.flinch - 0.25 * this.captured + this.aim * (-i.aimPitch * 0.5) + (this.reload > 0 ? 0.3 : 0);
    r.neck.rotation.z = sway * -0.6 + Math.sin(t * 0.7 + 1) * 0.04 * this.p.sway * idle;

    // ---- chân
    const tuck = this.air;
    const splay = 0.42 * this.crouch;
    r.legL.rotation.x = -swing * legAmp - 0.55 * this.crouch - 0.75 * tuck + Math.sin(this.time * 7) * 0.4 * this.captured;
    r.legR.rotation.x = swing * legAmp - 0.55 * this.crouch + 0.35 * tuck - Math.sin(this.time * 7) * 0.4 * this.captured;
    r.legL.rotation.z = splay;
    r.legR.rotation.z = -splay;
    r.legL.position.y = 0.02 + Math.max(0, swing) * 0.05 * this.move + d.crouchLeg * this.crouch;
    r.legR.position.y = 0.02 + Math.max(0, -swing) * 0.05 * this.move + d.crouchLeg * this.crouch;

    // ---- tay
    const back = this.run * this.move * 1.1;
    const up = this.captured * (2.55 + Math.sin(this.time * 10) * 0.28);
    const airArm = 1.25 * this.air;
    let aLx = swing * armAmp + back;
    let aRx = -swing * armAmp + back;
    let aLz = 0.22 + 0.03 * breath + airArm + 0.7 * this.flinch + up;
    let aRz = -(0.22 + 0.03 * breath + airArm + 0.7 * this.flinch + up);
    if (this.aim > 0.01) {
      const rk = this.recoil * 0.35;
      let lx = -1.28 + rk - i.aimPitch * 0.6;
      if (this.reload > 0) lx += Math.sin((1 - this.reload / this.reloadTotal) * Math.PI * 4) * 0.55 + 0.45;
      aLx = lerp(aLx, lx, this.aim);
      aRx = lerp(aRx, -1.5 + rk - i.aimPitch * 0.6, this.aim);
      aLz = lerp(aLz, -0.55, this.aim);
      aRz = lerp(aRz, 0.12, this.aim);
    }
    r.armL.rotation.x = aLx;
    r.armR.rotation.x = aRx;
    r.armL.rotation.z = aLz;
    r.armR.rotation.z = aRz;

    // ---- mặt
    if (natural) {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) {
        this.blink = 1;
        this.nextBlink = 1.6 + Math.abs(noise1(this.time * 1.7, this.seed + 21)) * 4.2 - this.nervous;
      }
      this.blink = Math.max(0, this.blink - dt * 7);
    } else {
      const ph = ((i.sync as number) % 3.6) / 3.6;
      this.blink = ph < 0.04 ? 1 : 0;
    }
    this.solve();

    const shock = Math.max(this.captured, this.flinch * 0.8);
    const eyeY = Math.max(0.1, 1 - this.blink) * (1 + 0.25 * shock);
    const eyeX = 1 + 0.18 * shock;
    r.eyeL.scale.set(eyeX, eyeY, 1);
    r.eyeR.scale.set(eyeX, eyeY, 1);
    const worry = Math.max(this.nervous, shock);
    r.browL.rotation.z = 0.12 + 0.45 * worry;
    r.browR.rotation.z = -0.12 - 0.45 * worry;
    r.browL.position.y = r.browR.position.y = 0.115 + 0.035 * worry;
    const open = shock > 0.35;
    r.mouth.visible = !open;
    r.mouthO.visible = open;
  }

  /**
   * Hình nhân: cứng như một bức tượng. Không bước chân, không vung tay; cả người giữ nguyên tư
   * thế đang chọn và trượt theo bộ điều khiển. Chỉ còn những cử động nhỏ làm manh mối cho
   * Seeker: nhịp thở, cái đầu ngoái nhìn, run khi bị soi lâu, giật mình khi đạn nổ gần.
   */
  private updateDoll(dt: number, i: AnimInput) {
    const r = this.rig;
    this.time += dt;
    this.air = damp(this.air, i.grounded ? 0 : 1, 16, dt);
    this.look = damp(this.look, i.lookYaw, 5, dt);
    this.nervous = damp(this.nervous, i.nervous, 6, dt);
    if (i.justLanded) this.squash = 1;
    this.squash = damp(this.squash, 0, 9, dt);
    this.flinch = damp(this.flinch, 0, 4.5, dt);
    if (this.spawn < 1) this.spawn = Math.min(1, this.spawn + dt / 0.5);
    if (this.vanish > 0) this.vanish = Math.min(1, this.vanish + dt / 0.3);
    this.captured = damp(this.captured, i.mode === "captured" ? 1 : 0, 5, dt);

    // Nhịp thở: phân thân chạy đều theo đồng hồ chung, người thật lệch nhịp.
    const natural = i.sync === undefined;
    if (natural) this.idleT += dt * this.p.tempo * (1 + 0.3 * noise1(this.time * 0.31, this.seed));
    const t = natural ? this.idleT : (i.sync as number) * 1.05;
    const breath = Math.sin(t * 2.05);
    const lookYaw = natural ? noise1(t * 0.33, this.seed + 3) * 0.55 * this.p.curiosity : Math.sin(t * 0.52) * 0.3;
    const lookPitch = natural ? noise1(t * 0.27, this.seed + 9) * 0.13 : Math.sin(t * 0.4) * 0.05;

    if (i.pose !== this.poseId) {
      this.poseId = i.pose;
      this.poseTarget = poseValues(i.pose);
    }
    const pv = this.pv;
    for (const k of POSE_KEYS) pv[k] = damp(pv[k], this.poseTarget[k], 10, dt);

    // ---- co giãn hiệu ứng: tiếp đất, giật mình, hiện ra, tan biến
    const fl = this.flinch;
    let scaleY = 1 + clamp(i.vy * 0.008, -0.05, 0.08) * this.air - 0.16 * this.squash - 0.08 * fl;
    let scaleXZ = 1 + 0.1 * this.squash + 0.04 * fl;
    let scaleAll = 1;
    if (this.spawn < 1) {
      scaleAll = Math.max(0.001, easeOutBack(this.spawn));
      r.pivot.rotation.y = (1 - this.spawn) * 5;
    } else {
      r.pivot.rotation.y = this.captured * Math.sin(this.time * 1.3) * 0.5;
    }
    if (this.vanish > 0) {
      scaleY *= Math.max(0.02, 1 - this.vanish);
      scaleXZ *= 1 + 0.5 * Math.sin(this.vanish * Math.PI);
      if (this.vanish >= 1) scaleAll = 0.001;
    }
    r.pivot.scale.set(scaleXZ * scaleAll, scaleY * scaleAll, scaleXZ * scaleAll);

    // ---- tư thế
    r.pivot.rotation.x = pv.pivotRX;
    r.pivot.rotation.z = pv.pivotRZ;
    r.pivot.position.set(Math.sin(this.time * 47) * 0.011 * this.nervous, 0, pv.pivotZ);
    r.torso.rotation.set(pv.torsoRX + 0.1 * fl, pv.torsoRY, pv.torsoRZ);
    r.torso.scale.y = 1 + 0.014 * breath;
    r.neck.rotation.set(pv.neckRX + lookPitch * 0.35 + 0.35 * fl, pv.neckRY + lookYaw * 0.3 + this.look * 0.6, pv.neckRZ);
    r.armL.rotation.set(pv.armLRX, 0, pv.armLRZ + 0.012 * breath + 0.2 * fl);
    r.armR.rotation.set(pv.armRRX, 0, pv.armRRZ - 0.012 * breath - 0.2 * fl);
    r.foreL.rotation.set(pv.foreLRX, 0, pv.foreLRZ);
    r.foreR.rotation.set(pv.foreRRX, 0, pv.foreRRZ);
    r.legL.rotation.set(pv.legLRX, 0, pv.legLRZ);
    r.legR.rotation.set(pv.legRRX, 0, pv.legRRZ);
    r.shinL.rotation.x = pv.shinLRX;
    r.shinR.rotation.x = pv.shinRRX;

    // ---- đặt chạm đất: nâng/hạ cả người sao cho điểm thấp nhất của thân vừa chạm mặt đất
    const lift = -this.solve();
    const up = 0.003 * breath + this.captured * (0.5 + Math.sin(this.time * 2.6) * 0.06);
    r.pivot.position.y = lift * scaleY * scaleAll + up;
    const sh = this.shape;
    const dy = lift + up;
    sh.head.y += dy;
    sh.chest.y += dy;
    sh.hips.y += dy;
    sh.knees.y += dy;
    sh.feet.y += dy;
  }
}
