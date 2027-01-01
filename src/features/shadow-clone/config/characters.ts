/**
 * Dàn nhân vật gốc của Shadow Clone. Mỗi nhân vật là một bộ tham số cho mô hình dựng thủ tục
 * (xem character/CharacterModel.ts): kiểu tóc, trang phục, phụ kiện, bảng màu và "tính cách"
 * quyết định dáng đứng khi rảnh.
 */

export type HairStyle = "buns" | "spiky" | "ponytail" | "bowl" | "bob" | "pigtails" | "curly" | "short";
export type OutfitStyle = "hoodie" | "jacket" | "dress" | "overalls" | "tee" | "vest";
export type AccessoryId =
  | "none"
  | "glasses"
  | "goggles"
  | "backpack"
  | "scarf"
  | "headphones"
  | "beanie"
  | "beret"
  | "cap"
  | "bow"
  | "flower"
  | "catears";

export interface Personality {
  /** Biên độ nhún khi đứng yên. */
  bounce: number;
  /** Đung đưa thân người. */
  sway: number;
  /** Mức hay ngó nghiêng. */
  curiosity: number;
  /** Nhịp thở / nhịp điệu riêng. */
  tempo: number;
}

export interface CharacterLook {
  hair: HairStyle;
  hairColor: number;
  skin: number;
  outfit: OutfitStyle;
  top: number;
  bottom: number;
  shoes: number;
  accent: number;
  accessory: AccessoryId;
}

export interface CharacterPreset extends CharacterLook {
  id: string;
  name: string;
  title: string;
  gender: "female" | "male";
  bio: string;
  personality: Personality;
}

export const CHARACTER_PRESETS: readonly CharacterPreset[] = [
  {
    id: "miko",
    name: "Miko",
    title: "Cô nàng búi tóc",
    gender: "female",
    bio: "Nhanh nhảu, hay nhún nhảy. Giỏi nhất khoản đứng im giả làm chậu hoa.",
    hair: "buns",
    hairColor: 0x3a2a4d,
    skin: 0xffd9b8,
    outfit: "hoodie",
    top: 0xff6f7d,
    bottom: 0x2b8a9e,
    shoes: 0xfff4e0,
    accent: 0xffd23f,
    accessory: "flower",
    personality: { bounce: 1.35, sway: 0.7, curiosity: 0.9, tempo: 1.15 },
  },
  {
    id: "bolt",
    name: "Bolt",
    title: "Cậu nhóc tia chớp",
    gender: "male",
    bio: "Tóc dựng như sét đánh, chân không chịu đứng yên. Chạy Ma là sở trường.",
    hair: "spiky",
    hairColor: 0xf2a33a,
    skin: 0xf4c7a1,
    outfit: "jacket",
    top: 0xffc93c,
    bottom: 0x2d3561,
    shoes: 0xf05454,
    accent: 0x30c5d2,
    accessory: "goggles",
    personality: { bounce: 0.9, sway: 1.25, curiosity: 1.3, tempo: 1.3 },
  },
  {
    id: "luna",
    name: "Luna",
    title: "Phù thuỷ ánh trăng",
    gender: "female",
    bio: "Điềm tĩnh, mơ màng. Bảo rằng nguỵ trang là một dạng thiền.",
    hair: "ponytail",
    hairColor: 0xb9a4f5,
    skin: 0xffe3cf,
    outfit: "dress",
    top: 0x7353d6,
    bottom: 0x4a3aa0,
    shoes: 0x2f2552,
    accent: 0xffe27a,
    accessory: "glasses",
    personality: { bounce: 0.55, sway: 1.1, curiosity: 0.6, tempo: 0.82 },
  },
  {
    id: "taro",
    name: "Taro",
    title: "Thợ làm vườn tí hon",
    gender: "male",
    bio: "Đi đâu cũng mang ba lô. Thuộc tên mọi bụi cây trên mọi bản đồ.",
    hair: "bowl",
    hairColor: 0x5a3b26,
    skin: 0xe8b98f,
    outfit: "overalls",
    top: 0xf6f1d8,
    bottom: 0x3f9a58,
    shoes: 0x7a4a2b,
    accent: 0xe8574f,
    accessory: "backpack",
    personality: { bounce: 0.75, sway: 0.6, curiosity: 1.1, tempo: 0.95 },
  },
  {
    id: "pepper",
    name: "Pepper",
    title: "Hoạ sĩ đội bê-rê",
    gender: "female",
    bio: "Coi mỗi trận trốn tìm là một bức tranh. Tự tin pha màu chuẩn hơn tắc kè.",
    hair: "bob",
    hairColor: 0xd9483b,
    skin: 0xfbd5bd,
    outfit: "tee",
    top: 0xf7f3ea,
    bottom: 0x22262e,
    shoes: 0xd9483b,
    accent: 0x1f8a70,
    accessory: "beret",
    personality: { bounce: 0.85, sway: 0.95, curiosity: 0.75, tempo: 1.0 },
  },
  {
    id: "koda",
    name: "Koda",
    title: "DJ mái nhà",
    gender: "male",
    bio: "Lúc nào cũng gật gù theo nhạc. Thích Neon City vì ở đó ai cũng phát sáng.",
    hair: "curly",
    hairColor: 0x1f1b2e,
    skin: 0xb9805a,
    outfit: "vest",
    top: 0x24c3b0,
    bottom: 0x473a7a,
    shoes: 0xfafafa,
    accent: 0xff5da2,
    accessory: "headphones",
    personality: { bounce: 1.15, sway: 1.4, curiosity: 0.85, tempo: 1.22 },
  },
];

/** Bảng màu tuỳ biến. */
export const TOP_COLORS = [
  0xff6f7d, 0xffc93c, 0x7353d6, 0x3f9a58, 0x24c3b0, 0xf7f3ea, 0x4c8df6, 0xff8a3d, 0xef5da8, 0x2d3561,
] as const;
export const BOTTOM_COLORS = [
  0x2b8a9e, 0x2d3561, 0x4a3aa0, 0x3f9a58, 0x22262e, 0x473a7a, 0xb5651d, 0xd9483b, 0xe9e2cf, 0x6b7280,
] as const;
export const HAIR_COLORS = [
  0x3a2a4d, 0xf2a33a, 0xb9a4f5, 0x5a3b26, 0xd9483b, 0x1f1b2e, 0xf7e7a1, 0x4fc1b0, 0xff8fb8, 0xe5e7eb,
] as const;
export const SKIN_TONES = [0xffe3cf, 0xffd9b8, 0xf4c7a1, 0xe8b98f, 0xb9805a, 0x8b5a3c] as const;
export const ACCENT_COLORS = [
  0xffd23f, 0x30c5d2, 0xffe27a, 0xe8574f, 0x1f8a70, 0xff5da2, 0x8e6cff, 0xffffff,
] as const;

export const HAIR_STYLES: readonly { id: HairStyle; label: string }[] = [
  { id: "buns", label: "Búi đôi" },
  { id: "spiky", label: "Dựng" },
  { id: "ponytail", label: "Đuôi ngựa" },
  { id: "bowl", label: "Úp tô" },
  { id: "bob", label: "Bob" },
  { id: "pigtails", label: "Hai bím" },
  { id: "curly", label: "Xoăn" },
  { id: "short", label: "Ngắn" },
];

export const OUTFIT_STYLES: readonly { id: OutfitStyle; label: string }[] = [
  { id: "hoodie", label: "Hoodie" },
  { id: "jacket", label: "Áo khoác" },
  { id: "dress", label: "Váy" },
  { id: "overalls", label: "Yếm" },
  { id: "tee", label: "Áo thun" },
  { id: "vest", label: "Gi-lê" },
];

export const ACCESSORIES: readonly { id: AccessoryId; label: string }[] = [
  { id: "none", label: "Không" },
  { id: "glasses", label: "Kính tròn" },
  { id: "goggles", label: "Kính phi công" },
  { id: "backpack", label: "Ba lô" },
  { id: "scarf", label: "Khăn quàng" },
  { id: "headphones", label: "Tai nghe" },
  { id: "beanie", label: "Mũ len" },
  { id: "beret", label: "Bê-rê" },
  { id: "cap", label: "Mũ lưỡi trai" },
  { id: "bow", label: "Nơ" },
  { id: "flower", label: "Hoa cài" },
  { id: "catears", label: "Tai mèo" },
];

export function getPreset(id: string): CharacterPreset {
  return CHARACTER_PRESETS.find((p) => p.id === id) ?? CHARACTER_PRESETS[0];
}

export function lookOf(preset: CharacterPreset): CharacterLook {
  return {
    hair: preset.hair,
    hairColor: preset.hairColor,
    skin: preset.skin,
    outfit: preset.outfit,
    top: preset.top,
    bottom: preset.bottom,
    shoes: preset.shoes,
    accent: preset.accent,
    accessory: preset.accessory,
  };
}
