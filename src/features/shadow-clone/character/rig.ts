import * as THREE from "three";
import { BODY_DIMS, type BodyKind } from "../config/body";

/** Các khớp của nhân vật mà hệ thống hoạt hoạ điều khiển. */
export interface CharacterRig {
  root: THREE.Group;
  pivot: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  /** Khuỷu tay. */
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** Đầu gối. */
  shinL: THREE.Group;
  shinR: THREE.Group;
  handR: THREE.Group;
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouth: THREE.Mesh;
  mouthO: THREE.Mesh;
  cheeks: THREE.Mesh[];
}

/**
 * Dựng bộ khớp trần (chưa có hình khối) theo kích thước của kiểu thân. Các phần khuôn mặt là
 * lưới rỗng; mô hình nhân vật hoạt hình sẽ thay bằng lưới thật.
 */
export function createRig(body: BodyKind): CharacterRig {
  const d = BODY_DIMS[body];
  const g = () => new THREE.Group();
  const blank = () => new THREE.Mesh();
  const rig: CharacterRig = {
    root: g(),
    pivot: g(),
    hips: g(),
    torso: g(),
    neck: g(),
    head: g(),
    armL: g(),
    armR: g(),
    foreL: g(),
    foreR: g(),
    legL: g(),
    legR: g(),
    shinL: g(),
    shinR: g(),
    handR: g(),
    eyeL: g(),
    eyeR: g(),
    browL: blank(),
    browR: blank(),
    mouth: blank(),
    mouthO: blank(),
    cheeks: [],
  };
  rig.root.add(rig.pivot);
  rig.pivot.add(rig.hips);
  rig.hips.position.y = d.hipsY;
  rig.hips.add(rig.torso, rig.legL, rig.legR);
  rig.torso.add(rig.neck, rig.armL, rig.armR);
  rig.neck.position.set(0, d.neckY, 0);
  rig.neck.add(rig.head);
  rig.head.position.set(0, d.headY, 0);
  rig.armL.position.set(d.shoulderX, d.shoulderY, 0);
  rig.armR.position.set(-d.shoulderX, d.shoulderY, 0);
  rig.armL.add(rig.foreL);
  rig.armR.add(rig.foreR);
  rig.foreL.position.set(0, -d.upperArm, 0);
  rig.foreR.position.set(0, -d.upperArm, 0);
  rig.legL.position.set(d.legX, 0.02, 0);
  rig.legR.position.set(-d.legX, 0.02, 0);
  rig.legL.add(rig.shinL);
  rig.legR.add(rig.shinR);
  rig.shinL.position.set(0, -d.thigh, 0);
  rig.shinR.position.set(0, -d.thigh, 0);
  rig.armR.add(rig.handR);
  rig.handR.position.set(0, -0.27, 0.02);
  return rig;
}
