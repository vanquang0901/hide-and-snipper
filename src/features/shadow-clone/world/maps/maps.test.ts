import { describe, expect, it } from "vitest";
import { getMap, MAPS } from "./index";

describe("danh sách bản đồ", () => {
  it("có đủ 6 bản đồ theo yêu cầu", () => {
    expect(MAPS.map((m) => m.name)).toEqual(["Little Village", "Wonder Park", "Mystic Forest", "Toy Factory", "Tropical Island", "Neon City"]);
  });

  it("id không trùng, có mô tả, độ khó 1..5 và chỗ nấp nổi bật", () => {
    expect(new Set(MAPS.map((m) => m.id)).size).toBe(MAPS.length);
    for (const m of MAPS) {
      expect(m.description.length, m.id).toBeGreaterThan(20);
      expect(m.difficulty, m.id).toBeGreaterThanOrEqual(1);
      expect(m.difficulty, m.id).toBeLessThanOrEqual(5);
      expect(m.features.length, m.id).toBeGreaterThanOrEqual(3);
      expect(m.hx, m.id).toBeGreaterThan(20);
      expect(m.hz, m.id).toBeGreaterThan(20);
    }
  });

  it("độ khó tăng dần theo thứ tự bản đồ", () => {
    const d = MAPS.map((m) => m.difficulty);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
  });

  it("getMap trả đúng bản đồ, id lạ thì về bản đồ đầu", () => {
    expect(getMap("neon").name).toBe("Neon City");
    expect(getMap("khong-co" as never).id).toBe(MAPS[0].id);
  });
});
