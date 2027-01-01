import { describe, expect, it } from "vitest";
import { BALANCE } from "../config/balance";
import { GAME_MODES } from "../config/modes";
import { GameModeManager, PHASE_ORDER } from "./GameModeManager";

describe("GameModeManager", () => {
  it("có đủ bốn chế độ theo yêu cầu", () => {
    expect(GAME_MODES.map((m) => m.id)).toEqual(["classic", "triple", "sniper", "survival"]);
  });

  it("Triple Deception: mỗi Hider đúng 3 phân thân", () => {
    const r = GameModeManager.rules("triple", 3, "hider", false);
    expect(r.clonesPerHider).toBe(3);
  });

  it("không chế độ nào cho phép quá 3 phân thân", () => {
    for (const m of GAME_MODES) {
      expect(GameModeManager.rules(m.id, 3, "hider", false).clonesPerHider).toBeLessThanOrEqual(BALANCE.clones.count);
    }
  });

  it("Seeker không thể thắng bằng cách bắn bừa mọi thân xác", () => {
    for (const m of GAME_MODES) {
      const r = GameModeManager.rules(m.id, 3, "seeker", false);
      const bodies = r.hiders * (1 + r.clonesPerHider);
      expect(r.totalAmmo, m.id).toBeLessThan(bodies);
      // ...nhưng vẫn phải đủ đạn để bắt hết Hider thật.
      expect(r.totalAmmo, m.id).toBeGreaterThanOrEqual(r.hiders);
    }
  });

  it("Sniper Only chỉ cho bắn qua ống ngắm, không có camera trên cao", () => {
    const r = GameModeManager.rules("sniper", 3, "seeker", false);
    expect(r.mode.hipFire).toBe(false);
    expect(r.mode.seekerViews).not.toContain("overview");
    expect(r.mode.highlight).toBe(false);
  });

  it("mọi chế độ đều cho Seeker tắt ống ngắm để đi lại", () => {
    for (const id of ["classic", "triple", "sniper", "survival"] as const) {
      const views = GameModeManager.rules(id, 3, "seeker", false).mode.seekerViews;
      expect(views).toContain("shoulder");
      expect(views).toContain("scope");
    }
  });

  it("Survival: Hider không có đồng hồ, Seeker thì có", () => {
    expect(GameModeManager.rules("survival", 3, "hider", false).endless).toBe(true);
    expect(GameModeManager.rules("survival", 3, "seeker", false).endless).toBe(false);
  });

  it("luyện tập: Seeker thêm đạn và thời gian, AI Seeker kém tinh mắt hơn", () => {
    const base = GameModeManager.rules("classic", 3, "seeker", false);
    const prac = GameModeManager.rules("classic", 3, "seeker", true);
    expect(prac.totalAmmo).toBe(base.totalAmmo + 2);
    expect(prac.huntTime).toBeGreaterThan(base.huntTime);
    const hBase = GameModeManager.rules("classic", 3, "hider", false);
    const hPrac = GameModeManager.rules("classic", 3, "hider", true);
    expect(hPrac.aiSkill).toBeLessThan(hBase.aiSkill);
    expect(hPrac.totalAmmo).toBe(hBase.totalAmmo);
  });

  it("bản đồ khó hơn thì AI Seeker tinh mắt hơn", () => {
    const easy = GameModeManager.rules("classic", 1, "hider", false).aiSkill;
    const hard = GameModeManager.rules("classic", 5, "hider", false).aiSkill;
    expect(hard).toBeGreaterThan(easy);
  });

  it("resolveRole: chọn ngẫu nhiên chia đôi theo roll", () => {
    expect(GameModeManager.resolveRole("random", 0.2)).toBe("hider");
    expect(GameModeManager.resolveRole("random", 0.8)).toBe("seeker");
    expect(GameModeManager.resolveRole("seeker", 0.1)).toBe("seeker");
  });

  it("các pha đi đúng thứ tự của luồng trận", () => {
    expect(PHASE_ORDER).toEqual(["roleReveal", "prepare", "camouflage", "deploy", "observe", "hunt", "result"]);
  });

  describe("outcome", () => {
    const base = { hidersLeft: 2, timeLeft: 60, endless: false, ammoLeft: 3, playerCaptured: false };
    it("trận đang diễn ra thì chưa có kết quả", () => {
      expect(GameModeManager.outcome(base)).toBeNull();
    });
    it("Seeker thắng khi bắt hết Hider hoặc bắt được người chơi", () => {
      expect(GameModeManager.outcome({ ...base, hidersLeft: 0 })).toBe("seeker");
      expect(GameModeManager.outcome({ ...base, playerCaptured: true })).toBe("seeker");
    });
    it("Hider thắng khi Seeker hết đạn hoặc hết giờ", () => {
      expect(GameModeManager.outcome({ ...base, ammoLeft: 0 })).toBe("hiders");
      expect(GameModeManager.outcome({ ...base, timeLeft: 0 })).toBe("hiders");
    });
    it("viên đạn cuối bắt được Hider cuối thì Seeker vẫn thắng", () => {
      expect(GameModeManager.outcome({ ...base, hidersLeft: 0, ammoLeft: 0 })).toBe("seeker");
    });
    it("Survival vô hạn: hết giờ không kết thúc trận", () => {
      expect(GameModeManager.outcome({ ...base, endless: true, timeLeft: 0 })).toBeNull();
    });
  });
});
