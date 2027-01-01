/**
 * Các tư thế trốn của Hider. Hình nhân là một bức tượng nhỏ: nó giữ nguyên tư thế đang chọn cả
 * khi đứng yên lẫn khi trượt đi tìm chỗ nấp. Mỗi tư thế là một bộ góc khớp (radian); độ cao so
 * với mặt đất được tính tự động từ điểm thấp nhất của thân nên không cần khai báo.
 */

export type PoseId = "stand" | "tpose" | "star" | "flex" | "handsUp" | "wave" | "bow" | "fold" | "kneel" | "ball" | "sit" | "lie";

export interface PoseDef {
  id: PoseId;
  name: string;
  icon: string;
  hint: string;
  /** Tư thế thấp: khó bị chú ý hơn. */
  low: boolean;
  /** Các góc khác với dáng đứng thẳng; tên tham số xem `POSE_KEYS`. */
  v: Partial<Record<PoseKey, number>>;
}

/**
 * Quy ước góc: `RX` âm là đưa tay/chân ra trước, dương là ra sau (thân và cổ: dương là cúi).
 * `RZ` dương là nghiêng/dang về bên trái của nhân vật. `fore*` là khuỷu tay, `shin*` là đầu gối
 * (dương là gập bắp chân ra sau). `pivotZ` dời cả người dọc theo hướng mặt (dùng khi nằm).
 */
export const POSE_KEYS = [
  "pivotZ",
  "pivotRX",
  "pivotRZ",
  "torsoRX",
  "torsoRY",
  "torsoRZ",
  "neckRX",
  "neckRY",
  "neckRZ",
  "armLRX",
  "armLRZ",
  "armRRX",
  "armRRZ",
  "foreLRX",
  "foreLRZ",
  "foreRRX",
  "foreRRZ",
  "legLRX",
  "legLRZ",
  "legRRX",
  "legRRZ",
  "shinLRX",
  "shinRRX",
] as const;

export type PoseKey = (typeof POSE_KEYS)[number];

/** Góc dang tự nhiên của cánh tay khi buông thõng. */
export const ARM_HANG = 0.18;

/** Dáng đứng thẳng: giá trị mặc định của mọi tham số. */
export const POSE_BASE: Record<PoseKey, number> = {
  pivotZ: 0,
  pivotRX: 0,
  pivotRZ: 0,
  torsoRX: 0,
  torsoRY: 0,
  torsoRZ: 0,
  neckRX: 0,
  neckRY: 0,
  neckRZ: 0,
  armLRX: 0,
  armLRZ: ARM_HANG,
  armRRX: 0,
  armRRZ: -ARM_HANG,
  foreLRX: 0,
  foreLRZ: 0,
  foreRRX: 0,
  foreRRZ: 0,
  legLRX: 0,
  legLRZ: 0,
  legRRX: 0,
  legRRZ: 0,
  shinLRX: 0,
  shinRRX: 0,
};

const H = Math.PI / 2;

/** Khai báo đối xứng: cùng một góc cho bên trái và (lật dấu ở `RZ`) bên phải. */
function both(v: { armRX?: number; armRZ?: number; foreRX?: number; foreRZ?: number; legRX?: number; legRZ?: number; shinRX?: number }): Partial<Record<PoseKey, number>> {
  const o: Partial<Record<PoseKey, number>> = {};
  if (v.armRX !== undefined) o.armLRX = o.armRRX = v.armRX;
  if (v.armRZ !== undefined) {
    o.armLRZ = v.armRZ;
    o.armRRZ = -v.armRZ;
  }
  if (v.foreRX !== undefined) o.foreLRX = o.foreRRX = v.foreRX;
  if (v.foreRZ !== undefined) {
    o.foreLRZ = v.foreRZ;
    o.foreRRZ = -v.foreRZ;
  }
  if (v.legRX !== undefined) o.legLRX = o.legRRX = v.legRX;
  if (v.legRZ !== undefined) {
    o.legLRZ = v.legRZ;
    o.legRRZ = -v.legRZ;
  }
  if (v.shinRX !== undefined) o.shinLRX = o.shinRRX = v.shinRX;
  return o;
}

export const POSES: readonly PoseDef[] = [
  { id: "stand", name: "Đứng thẳng", icon: "🧍", hint: "Tay buông xuôi", low: false, v: {} },
  { id: "tpose", name: "Dang ngang", icon: "➕", hint: "Hai tay dang ngang như cây thánh giá", low: false, v: both({ armRZ: H }) },
  { id: "star", name: "Dang tay chân", icon: "⭐", hint: "Xoè rộng thành hình chữ X", low: false, v: both({ armRZ: 2.3, legRZ: 0.5 }) },
  { id: "flex", name: "Gồng tay", icon: "💪", hint: "Tay giơ ngang vai, khuỷu vuông góc", low: false, v: both({ armRZ: 1.62, foreRZ: 1.5 }) },
  { id: "handsUp", name: "Chụm tay lên đầu", icon: "🙆", hint: "Hai tay ôm lấy đầu, chụm lại trên đỉnh đầu", low: false, v: both({ armRZ: 3.42, foreRZ: 0.2 }) },
  { id: "wave", name: "Giơ một tay", icon: "🙋", hint: "Một tay vươn thẳng lên trời", low: false, v: { armLRZ: 2.92, neckRZ: -0.06 } },
  {
    id: "bow",
    name: "Cúi gập",
    icon: "🙇",
    hint: "Gập ngang hông, tay vươn ra trước như cái bàn",
    low: true,
    v: { torsoRX: 1.5, ...both({ armRX: -2.95, armRZ: 0.06 }) },
  },
  {
    id: "fold",
    name: "Gập đôi",
    icon: "🌉",
    hint: "Chống đầu và tay xuống đất thành cái vòm",
    low: true,
    v: { pivotRX: 0.22, torsoRX: 1.58, neckRX: 0.25, ...both({ armRX: -2.94, armRZ: 0.08 }) },
  },
  {
    id: "kneel",
    name: "Quỳ gối",
    icon: "🧎",
    hint: "Quỳ ngồi lên gót chân, lưng thẳng",
    low: false,
    v: { ...both({ legRX: -0.74, shinRX: 2.31, armRX: -0.1 }) },
  },
  {
    id: "ball",
    name: "Cuộn tròn",
    icon: "🪨",
    hint: "Quỳ gập người, úp đầu xuống đất, tay xuôi theo thân",
    low: true,
    v: { torsoRX: 1.52, neckRX: 0.62, ...both({ legRX: -0.74, shinRX: 2.31, armRX: -0.35, armRZ: 0.05 }) },
  },
  {
    id: "sit",
    name: "Ngồi bệt",
    icon: "🪑",
    hint: "Ngồi duỗi chân, chống tay ra sau",
    low: true,
    v: { torsoRX: -0.4, neckRX: 0.18, ...both({ legRX: -H + 0.1, legRZ: 0.05, armRX: 0.52, armRZ: 0.22 }) },
  },
  {
    id: "lie",
    name: "Nằm dài",
    icon: "🛌",
    hint: "Nằm úp sát đất, tay xuôi theo thân",
    low: true,
    v: { pivotRX: H, pivotZ: -0.6, neckRX: -0.12, ...both({ armRX: -0.14, armRZ: 0.22, legRX: -0.06 }) },
  },
];

const BY_ID = new Map(POSES.map((p) => [p.id, p]));

export function getPose(id: PoseId): PoseDef {
  return BY_ID.get(id) ?? POSES[0];
}

/** Bộ tham số đầy đủ của một tư thế (phần không khai báo lấy theo dáng đứng thẳng). */
export function poseValues(id: PoseId): Record<PoseKey, number> {
  return { ...POSE_BASE, ...getPose(id).v };
}

export function nextPose(id: PoseId, step: 1 | -1): PoseId {
  const i = POSES.findIndex((p) => p.id === id);
  return POSES[(i + step + POSES.length) % POSES.length].id;
}
