import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BODY_DIMS } from "../config/body";
import { nextPose, POSE_KEYS, POSES, poseValues, type PoseId } from "../config/poses";
import { CharacterAnimator, type AnimInput } from "./AnimationManager";
import { createRig } from "./rig";

const D = BODY_DIMS.doll;
const CALM = { bounce: 0, sway: 0, curiosity: 0, tempo: 1 };

function input(pose: PoseId, speed = 0): AnimInput {
  return { speed, grounded: true, vy: 0, crouch: false, yawRate: 0, justLanded: false, aim: false, aimPitch: 0, mode: "normal", sync: 0, lookYaw: 0, nervous: 0, pose };
}

/** Dựng hình nhân ở một tư thế rồi đo vị trí các điểm mốc trên thân (toạ độ nhân vật). */
function posed(pose: PoseId, speed = 0) {
  const rig = createRig("doll");
  const anim = new CharacterAnimator(rig, CALM, 1, "doll");
  anim.snapPose(pose);
  for (let i = 0; i < 8; i++) anim.update(1 / 60, input(pose, speed));
  rig.root.updateMatrixWorld(true);
  const at = (o: THREE.Object3D, y = 0) => o.localToWorld(new THREE.Vector3(0, y, 0));
  const tip = -(D.foreArm - D.r.arm);
  const sole = -(D.shin - D.r.leg);
  const pts = {
    head: at(rig.head),
    hips: at(rig.hips),
    elbowL: at(rig.foreL),
    elbowR: at(rig.foreR),
    handL: at(rig.foreL, tip),
    handR: at(rig.foreR, tip),
    kneeL: at(rig.shinL),
    kneeR: at(rig.shinR),
    footL: at(rig.shinL, sole),
    footR: at(rig.shinR, sole),
  };
  // Điểm thấp nhất và cao nhất của cả thân, tính theo các khối cầu bao quanh từng phần.
  const balls: [THREE.Vector3, number][] = [
    [pts.head, D.r.head],
    [pts.hips, D.r.hips],
    [at(rig.torso, D.shoulderY * 0.08), D.r.torso],
    [at(rig.torso, D.chestY), D.r.torso],
    [at(rig.torso, D.shoulderY * 0.95), D.r.torso],
    [pts.elbowL, D.r.arm],
    [pts.elbowR, D.r.arm],
    [pts.handL, D.r.arm],
    [pts.handR, D.r.arm],
    [at(rig.legL), D.r.leg],
    [at(rig.legR), D.r.leg],
    [pts.kneeL, D.r.leg],
    [pts.kneeR, D.r.leg],
    [pts.footL, D.r.leg],
    [pts.footR, D.r.leg],
  ];
  const bottom = Math.min(...balls.map(([p, r]) => p.y - r));
  const top = Math.max(...balls.map(([p, r]) => p.y + r));
  return { rig, anim, ...pts, bottom, top };
}

describe("Tư thế trốn", () => {
  it("có đủ bộ tư thế, tên và mã không trùng", () => {
    expect(POSES.length).toBe(12);
    expect(new Set(POSES.map((p) => p.id)).size).toBe(POSES.length);
    expect(new Set(POSES.map((p) => p.name)).size).toBe(POSES.length);
    expect(POSES[0].id).toBe("stand");
    expect(POSES.filter((p) => p.low).map((p) => p.id)).toEqual(["bow", "fold", "ball", "sit", "lie"]);
  });

  it("mỗi tư thế cho đủ mọi tham số", () => {
    for (const p of POSES) {
      const v = poseValues(p.id);
      for (const k of POSE_KEYS) expect(Number.isFinite(v[k])).toBe(true);
    }
  });

  it("đổi tư thế xoay vòng theo cả hai chiều", () => {
    let id = POSES[0].id;
    for (let i = 0; i < POSES.length; i++) id = nextPose(id, 1);
    expect(id).toBe(POSES[0].id);
    expect(nextPose(POSES[0].id, -1)).toBe(POSES[POSES.length - 1].id);
  });
});

describe("Hình nhân giữ tư thế", () => {
  it("tư thế nào cũng vừa chạm đất: không lơ lửng, không lún", () => {
    for (const p of POSES) {
      const b = posed(p.id).bottom;
      expect(b, p.id).toBeGreaterThan(-0.01);
      expect(b, p.id).toBeLessThan(0.02);
    }
  });

  it("đứng thẳng cao chừng 1,2 m; tư thế thấp thì đầu thấp hơn hẳn", () => {
    const stand = posed("stand");
    expect(stand.top).toBeGreaterThan(1.15);
    expect(stand.top).toBeLessThan(1.3);
    for (const p of POSES) if (p.low) expect(posed(p.id).head.y, p.id).toBeLessThan(stand.head.y - 0.2);
  });

  it("các tư thế đối xứng thì hai bên đối xứng nhau", () => {
    for (const id of ["stand", "tpose", "star", "flex", "handsUp", "bow", "fold", "kneel", "ball", "sit", "lie"] as const) {
      const b = posed(id);
      expect(b.handL.x, id).toBeCloseTo(-b.handR.x, 3);
      expect(b.handL.y, id).toBeCloseTo(b.handR.y, 3);
      expect(b.footL.x, id).toBeCloseTo(-b.footR.x, 3);
      expect(b.footL.z, id).toBeCloseTo(b.footR.z, 3);
    }
  });

  it("dang ngang: hai tay nằm ngang vai", () => {
    const b = posed("tpose");
    expect(b.handL.y).toBeCloseTo(b.elbowL.y, 1);
    expect(b.handL.x - b.handR.x).toBeGreaterThan(1.1);
  });

  it("dang tay chân: tay chếch lên, chân xoạc rộng", () => {
    const b = posed("star");
    expect(b.handL.y).toBeGreaterThan(b.elbowL.y + 0.1);
    expect(b.footL.x - b.footR.x).toBeGreaterThan(0.4);
  });

  it("gồng tay: khuỷu ngang vai, cẳng tay dựng đứng", () => {
    const b = posed("flex");
    expect(b.handL.y).toBeGreaterThan(b.elbowL.y + 0.15);
    expect(Math.abs(b.handL.x - b.elbowL.x)).toBeLessThan(0.08);
    expect(b.elbowL.x).toBeGreaterThan(0.38);
  });

  it("chụm tay lên đầu: hai bàn tay gặp nhau phía trên đỉnh đầu", () => {
    const b = posed("handsUp");
    expect(b.handL.y).toBeGreaterThan(b.head.y + 0.12);
    expect(b.handL.x - b.handR.x).toBeLessThan(0.2);
    expect(b.handL.x).toBeGreaterThan(0);
  });

  it("giơ một tay: chỉ tay trái vươn lên", () => {
    const b = posed("wave");
    expect(b.handL.y).toBeGreaterThan(b.head.y + 0.1);
    expect(b.handR.y).toBeLessThan(b.hips.y + 0.1);
  });

  it("cúi gập: lưng nằm ngang, tay vươn ra trước", () => {
    const b = posed("bow");
    expect(Math.abs(b.head.y - b.hips.y)).toBeLessThan(0.12);
    expect(b.handL.z).toBeGreaterThan(b.head.z);
  });

  it("gập đôi: hông trên cao, đầu và tay chống đất", () => {
    const b = posed("fold");
    expect(b.hips.y).toBeGreaterThan(0.33);
    expect(b.head.y).toBeLessThan(D.r.head + 0.06);
    expect(b.handL.y).toBeLessThan(0.12);
  });

  it("quỳ gối: gối và bàn chân sát đất, lưng thẳng", () => {
    const b = posed("kneel");
    expect(b.kneeL.y).toBeLessThan(D.r.leg + 0.03);
    expect(b.footL.y).toBeLessThan(D.r.leg + 0.03);
    expect(b.footL.z).toBeLessThan(b.kneeL.z);
    expect(b.head.y).toBeGreaterThan(0.75);
  });

  it("cuộn tròn: cả người thu lại thấp hơn nửa mét, đầu úp sát đất", () => {
    const b = posed("ball");
    expect(b.top).toBeLessThan(0.5);
    expect(b.head.y).toBeLessThan(D.r.head + 0.05);
  });

  it("ngồi bệt: chân duỗi ra trước, tay chống đất phía sau", () => {
    const b = posed("sit");
    expect(b.footL.z).toBeGreaterThan(0.25);
    expect(b.footL.y).toBeLessThan(D.r.leg + 0.03);
    expect(b.handL.y).toBeLessThan(D.r.arm + 0.04);
    expect(b.handL.z).toBeLessThan(b.hips.z);
  });

  it("nằm dài: cả người dẹt sát đất và nằm cân quanh gốc nhân vật", () => {
    const b = posed("lie");
    expect(b.top).toBeLessThan(0.36);
    expect(Math.abs((b.head.z + b.footL.z) / 2)).toBeLessThan(0.15);
  });

  it("trượt đi không làm đổi dáng: tay chân đứng yên như tượng", () => {
    for (const id of ["stand", "star", "kneel"] as const) {
      const still = posed(id, 0);
      const sliding = posed(id, 5.5);
      for (const j of ["armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR", "torso"] as const) {
        expect(sliding.rig[j].quaternion.angleTo(still.rig[j].quaternion), `${id}/${j}`).toBeLessThan(1e-6);
      }
      expect(sliding.rig.pivot.position.y).toBeCloseTo(still.rig.pivot.position.y, 6);
    }
  });

  it("các khối dò trúng đạn bám theo tư thế", () => {
    const stand = posed("stand");
    expect(stand.anim.shape.head.y).toBeCloseTo(stand.head.y, 2);
    const lie = posed("lie");
    expect(lie.anim.shape.head.y).toBeLessThan(0.3);
    expect(lie.anim.shape.head.z).toBeCloseTo(lie.head.z, 2);
    expect(lie.anim.shape.feet.z).toBeLessThan(-0.3);
    const sit = posed("sit");
    expect(sit.anim.shape.knees.z).toBeGreaterThan(0.15);
  });
});
