import { BALANCE } from "../config/balance";
import { getMode, type GameModeDef, type GameModeId } from "../config/modes";
import type { MatchPhase, Role, RoleChoice } from "./types";

/** Luật cụ thể của một trận, đã tính xong từ chế độ + bản đồ + lựa chọn của người chơi. */
export interface MatchRules {
  mode: GameModeDef;
  role: Role;
  practice: boolean;
  hiders: number;
  clonesPerHider: number;
  /** Thời lượng pha săn (giây). */
  huntTime: number;
  /** Hider ở Survival: không có đồng hồ đếm ngược, trận chỉ kết thúc khi Seeker hết đạn. */
  endless: boolean;
  totalAmmo: number;
  /** Độ tinh mắt của AI Seeker (1 = chuẩn). */
  aiSkill: number;
  /** Độ rõ các "sơ hở người thật" của AI Hider. */
  tell: number;
  phases: Record<Exclude<MatchPhase, "hunt" | "result">, number>;
}

export const PHASE_ORDER: readonly MatchPhase[] = ["roleReveal", "prepare", "camouflage", "deploy", "observe", "hunt", "result"];

export const PHASE_LABEL: Record<MatchPhase, string> = {
  roleReveal: "Nhận vai",
  prepare: "Chuẩn bị",
  camouflage: "Nguỵ trang",
  deploy: "Triển khai phân thân",
  observe: "Quan sát",
  hunt: "Săn tìm",
  result: "Kết quả",
};

/**
 * Quản lý chế độ chơi: biến (chế độ, độ khó bản đồ, vai, luyện tập) thành luật trận.
 * Thuần logic, không đụng tới hiển thị.
 */
export const GameModeManager = {
  resolveRole(choice: RoleChoice, roll: number): Role {
    if (choice === "random") return roll < 0.5 ? "hider" : "seeker";
    return choice;
  },

  rules(modeId: GameModeId, difficulty: number, role: Role, practice: boolean): MatchRules {
    const mode = getMode(modeId);
    const skills = BALANCE.aiSeeker.skillByDifficulty;
    const base = skills[Math.min(skills.length - 1, Math.max(0, Math.round(difficulty) - 1))];
    const seekerPractice = practice && role === "seeker";
    return {
      mode,
      role,
      practice,
      hiders: mode.hiders,
      clonesPerHider: Math.min(mode.clonesPerHider, BALANCE.clones.count),
      huntTime: Math.round(mode.huntTime * (seekerPractice ? BALANCE.practice.timeScale : 1)),
      endless: mode.endless && role === "hider",
      totalAmmo: mode.totalAmmo + (seekerPractice ? 2 : 0),
      aiSkill: base * (practice ? BALANCE.practice.aiSkill : 1),
      tell: mode.tellStrength * (seekerPractice ? 1.35 : 1),
      phases: { ...BALANCE.phases[role] },
    };
  },

  /** Seeker thắng khi bắt hết Hider thật; Hider thắng khi còn người sống sót lúc hết giờ / hết đạn. */
  outcome(state: { hidersLeft: number; timeLeft: number; endless: boolean; ammoLeft: number; playerCaptured: boolean }): "seeker" | "hiders" | null {
    if (state.hidersLeft <= 0 || state.playerCaptured) return "seeker";
    if (state.ammoLeft <= 0) return "hiders";
    if (!state.endless && state.timeLeft <= 0) return "hiders";
    return null;
  },
};
