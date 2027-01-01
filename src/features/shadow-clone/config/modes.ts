import type { SeekerView } from "../core/types";

export type GameModeId = "classic" | "triple" | "sniper" | "survival";

export interface GameModeDef {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  rules: string[];
  accent: number;
  icon: string;
  /** Số Hider thật trong trận (kể cả người chơi nếu làm Hider). */
  hiders: number;
  clonesPerHider: number;
  /** Thời lượng pha săn (giây). 0 = không giới hạn (Survival khi làm Hider). */
  huntTime: number;
  /** Tổng số đạn của Seeker, tính cả băng đầu tiên. */
  totalAmmo: number;
  ghostRun: boolean;
  swap: boolean;
  seekerViews: SeekerView[];
  /** Được bắn khi không nhìn qua ống ngắm (góc nhìn qua vai). */
  hipFire: boolean;
  /** Hiện khung nhận diện mục tiêu khi tâm ngắm lướt qua nhân vật. */
  highlight: boolean;
  swayScale: number;
  /** Độ rõ của các dấu hiệu phân biệt người thật (1 = chuẩn). */
  tellStrength: number;
  /** AI Seeker khôn dần theo thời gian (chỉ Survival). */
  escalation: number;
  endless: boolean;
}

export const GAME_MODES: readonly GameModeDef[] = [
  {
    id: "classic",
    name: "Classic Hide & Seek",
    tagline: "Trốn tìm nguyên bản",
    description:
      "Ba Hider hoà vào cảnh vật, mỗi người chỉ có một phân thân. Seeker có 5 viên cho 6 mục tiêu: chỉ được phép nhầm hai lần.",
    rules: ["3 Hider · 1 phân thân mỗi người", "Seeker có 5 viên đạn", "Săn trong 2:30"],
    accent: 0x3ddc97,
    icon: "👀",
    hiders: 3,
    clonesPerHider: 1,
    huntTime: 150,
    totalAmmo: 5,
    ghostRun: false,
    swap: false,
    seekerViews: ["shoulder", "scope", "overview"],
    hipFire: true,
    highlight: true,
    swayScale: 1,
    tellStrength: 1,
    escalation: 0,
    endless: false,
  },
  {
    id: "triple",
    name: "Triple Deception",
    tagline: "Ba phân thân, một sự thật",
    description:
      "Chế độ đặc trưng. Mỗi Hider bày ba phân thân đứng im, có thêm Chạy Ma và Hoán Đổi để đánh lừa ống ngắm.",
    rules: ["2 Hider · 3 phân thân mỗi người", "Mở khoá Chạy Ma (G) và Hoán Đổi (F)", "Seeker có 6 viên · săn 3:00"],
    accent: 0x8e6cff,
    icon: "🎭",
    hiders: 2,
    clonesPerHider: 3,
    huntTime: 180,
    totalAmmo: 6,
    ghostRun: true,
    swap: true,
    seekerViews: ["shoulder", "scope", "overview"],
    hipFire: true,
    highlight: true,
    swayScale: 1,
    tellStrength: 1,
    escalation: 0,
    endless: false,
  },
  {
    id: "sniper",
    name: "Sniper Only",
    tagline: "Chỉ có ống ngắm và sự kiên nhẫn",
    description:
      "Seeker chỉ bắn được qua ống ngắm: không bắn ngang hông, không camera trên cao, không khung nhận diện. Chỉ còn quan sát.",
    rules: ["2 Hider · 2 phân thân mỗi người", "Chỉ bắn qua ống ngắm, rung tay mạnh hơn", "Seeker có 4 viên · săn 2:45"],
    accent: 0xff6b6b,
    icon: "🎯",
    hiders: 2,
    clonesPerHider: 2,
    huntTime: 165,
    totalAmmo: 4,
    ghostRun: true,
    swap: false,
    seekerViews: ["shoulder", "scope"],
    hipFire: false,
    highlight: false,
    swayScale: 1.45,
    tellStrength: 0.8,
    escalation: 0,
    endless: false,
  },
  {
    id: "survival",
    name: "Survival",
    tagline: "Sống sót đến viên đạn cuối",
    description:
      "Seeker chỉ có 6 viên cho cả trận. Làm Hider: không có đồng hồ, trụ đến khi Seeker cạn đạn và AI ngày càng tinh mắt.",
    rules: ["3 Hider · 3 phân thân mỗi người", "Seeker chỉ có 6 viên, không tiếp đạn", "Hider: không giới hạn giờ, AI tinh dần"],
    accent: 0xffb13d,
    icon: "🔥",
    hiders: 3,
    clonesPerHider: 3,
    huntTime: 210,
    totalAmmo: 6,
    ghostRun: true,
    swap: true,
    seekerViews: ["shoulder", "scope", "overview"],
    hipFire: true,
    highlight: true,
    swayScale: 1.1,
    tellStrength: 1,
    escalation: 0.0045,
    endless: true,
  },
];

export function getMode(id: GameModeId): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}
