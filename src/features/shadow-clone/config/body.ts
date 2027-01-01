/**
 * Kiểu thân của nhân vật. `toon` là nhân vật hoạt hình đầu to, có tóc, mặt, quần áo (Seeker,
 * sảnh chờ). `doll` là hình nhân trắng trơn, liền khối, không mặt mũi: tấm toan để Hider tự vẽ
 * nguỵ trang lên. Hai kiểu dùng chung bộ khớp, chỉ khác kích thước.
 */
export type BodyKind = "toon" | "doll";

export interface BodyDims {
  /** Chiều cao khớp hông so với mặt đất. */
  hipsY: number;
  /** Khớp cổ so với khớp thân, và tâm đầu so với khớp cổ. */
  neckY: number;
  headY: number;
  shoulderX: number;
  shoulderY: number;
  legX: number;
  /** Vai → khuỷu, khuỷu → đầu mút tay. */
  upperArm: number;
  foreArm: number;
  /** Háng → gối, gối → gan bàn chân. */
  thigh: number;
  shin: number;
  /** Tâm ngực trong hệ của khớp thân. */
  chestY: number;
  /** Tâm khối "chân" (dùng khi dò trúng đạn) trong hệ của khớp gối; âm là phía dưới gối. */
  feetY: number;
  /** Ngồi thụp: hạ hông chừng này và thu chân vào thân chừng này (chỉ nhân vật hoạt hình). */
  crouchDrop: number;
  crouchLeg: number;
  /** Bán kính các phần thân, dùng để đặt nhân vật chạm đất theo tư thế. */
  r: { head: number; torso: number; hips: number; arm: number; leg: number };
  /** Bán kính các khối cầu dò trúng đạn (0 = bỏ qua). */
  hit: { head: number; chest: number; hips: number; knees: number; feet: number };
}

export const BODY_DIMS: Record<BodyKind, BodyDims> = {
  toon: {
    hipsY: 0.3,
    neckY: 0.43,
    headY: 0.3,
    shoulderX: 0.215,
    shoulderY: 0.33,
    legX: 0.1,
    upperArm: 0.14,
    foreArm: 0.14,
    thigh: 0.16,
    shin: 0.16,
    chestY: 0.25,
    feetY: 0.04,
    crouchDrop: 0.2,
    crouchLeg: 0.1,
    r: { head: 0.37, torso: 0.2, hips: 0.19, arm: 0.07, leg: 0.08 },
    hit: { head: 0.4, chest: 0.31, hips: 0.24, knees: 0, feet: 0.22 },
  },
  doll: {
    hipsY: 0.36,
    neckY: 0.52,
    headY: 0.175,
    shoulderX: 0.235,
    shoulderY: 0.44,
    legX: 0.1,
    upperArm: 0.265,
    foreArm: 0.265,
    thigh: 0.19,
    shin: 0.19,
    chestY: 0.28,
    feetY: -0.09,
    crouchDrop: 0,
    crouchLeg: 0,
    r: { head: 0.15, torso: 0.135, hips: 0.11, arm: 0.07, leg: 0.1 },
    hit: { head: 0.165, chest: 0.22, hips: 0.21, knees: 0.15, feet: 0.15 },
  },
};

/** Màu nền của hình nhân: trắng ngà như thạch cao. */
export const DOLL_COLOR = 0xf3f0ea;
