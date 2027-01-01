import {
  ACCENT_COLORS,
  ACCESSORIES,
  BOTTOM_COLORS,
  CHARACTER_PRESETS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_STYLES,
  SKIN_TONES,
  TOP_COLORS,
  lookOf,
  type CharacterLook,
  type CharacterPreset,
} from "../config/characters";
import { shadeHex } from "../core/math";

export type LookField = keyof CharacterLook;

export interface CustomOption<T> {
  value: T;
  label: string;
}

export interface CustomGroup {
  id: string;
  label: string;
  icon: string;
  /** Các lựa chọn kiểu dáng (tóc, trang phục, phụ kiện). */
  styles?: { field: LookField; options: readonly CustomOption<string>[] };
  /** Các hàng chọn màu. */
  colors: { field: LookField; label: string; palette: readonly number[] }[];
}

/** Sơ đồ tuỳ biến nhân vật: giao diện chỉ việc vẽ theo bảng này. */
export const CUSTOM_GROUPS: readonly CustomGroup[] = [
  {
    id: "hair",
    label: "Tóc",
    icon: "💇",
    styles: { field: "hair", options: HAIR_STYLES.map((h) => ({ value: h.id, label: h.label })) },
    colors: [{ field: "hairColor", label: "Màu tóc", palette: HAIR_COLORS }],
  },
  {
    id: "outfit",
    label: "Trang phục",
    icon: "👕",
    styles: { field: "outfit", options: OUTFIT_STYLES.map((o) => ({ value: o.id, label: o.label })) },
    colors: [
      { field: "top", label: "Áo", palette: TOP_COLORS },
      { field: "bottom", label: "Quần / váy", palette: BOTTOM_COLORS },
    ],
  },
  {
    id: "accessory",
    label: "Phụ kiện",
    icon: "🎒",
    styles: { field: "accessory", options: ACCESSORIES.map((a) => ({ value: a.id, label: a.label })) },
    colors: [{ field: "accent", label: "Màu nhấn", palette: ACCENT_COLORS }],
  },
  {
    id: "skin",
    label: "Màu da",
    icon: "🎨",
    colors: [{ field: "skin", label: "Màu da", palette: SKIN_TONES }],
  },
];

/**
 * Logic tuỳ biến nhân vật, tách khỏi hiển thị: áp bộ mặc định, đổi một thuộc tính,
 * sinh ngẫu nhiên, và nhận biết một diện mạo đã bị chỉnh khác bộ gốc hay chưa.
 */
export const CharacterCustomization = {
  presets: CHARACTER_PRESETS,
  groups: CUSTOM_GROUPS,

  fromPreset(preset: CharacterPreset): CharacterLook {
    return lookOf(preset);
  },

  patch<K extends LookField>(look: CharacterLook, field: K, value: CharacterLook[K]): CharacterLook {
    if (look[field] === value) return look;
    const next = { ...look, [field]: value };
    // Giày đi theo màu quần cho hài hoà.
    if (field === "bottom") next.shoes = shadeHex(value as number, 0.55);
    return next;
  },

  random(rand: () => number = Math.random): CharacterLook {
    const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
    const bottom = pick(BOTTOM_COLORS);
    return {
      hair: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_COLORS),
      skin: pick(SKIN_TONES),
      outfit: pick(OUTFIT_STYLES).id,
      top: pick(TOP_COLORS),
      bottom,
      shoes: shadeHex(bottom, 0.55),
      accent: pick(ACCENT_COLORS),
      accessory: pick(ACCESSORIES).id,
    };
  },

  isCustomized(look: CharacterLook, preset: CharacterPreset): boolean {
    const base = lookOf(preset);
    return (Object.keys(base) as LookField[]).some((k) => base[k] !== look[k]);
  },
};
