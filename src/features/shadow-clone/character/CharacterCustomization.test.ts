import { describe, expect, it } from "vitest";
import { CharacterCustomization as CC } from "./CharacterCustomization";

describe("CharacterCustomization", () => {
  it("có ít nhất 4 nhân vật gốc, đủ cả nam và nữ, không trùng id", () => {
    expect(CC.presets.length).toBeGreaterThanOrEqual(4);
    expect(CC.presets.some((p) => p.gender === "female")).toBe(true);
    expect(CC.presets.some((p) => p.gender === "male")).toBe(true);
    expect(new Set(CC.presets.map((p) => p.id)).size).toBe(CC.presets.length);
  });

  it("mỗi nhân vật gốc có diện mạo khác nhau", () => {
    const looks = CC.presets.map((p) => JSON.stringify(CC.fromPreset(p)));
    expect(new Set(looks).size).toBe(looks.length);
  });

  it("patch trả về bản mới và không sửa bản cũ", () => {
    const base = CC.fromPreset(CC.presets[0]);
    const next = CC.patch(base, "hairColor", 0x123456);
    expect(next).not.toBe(base);
    expect(next.hairColor).toBe(0x123456);
    expect(base.hairColor).not.toBe(0x123456);
  });

  it("patch cùng giá trị thì giữ nguyên tham chiếu (tránh render thừa)", () => {
    const base = CC.fromPreset(CC.presets[0]);
    expect(CC.patch(base, "hair", base.hair)).toBe(base);
  });

  it("đổi màu quần thì giày đổi theo", () => {
    const base = CC.fromPreset(CC.presets[0]);
    const next = CC.patch(base, "bottom", 0x204080);
    expect(next.bottom).toBe(0x204080);
    expect(next.shoes).not.toBe(base.shoes);
  });

  it("isCustomized nhận ra diện mạo đã chỉnh", () => {
    const preset = CC.presets[1];
    const base = CC.fromPreset(preset);
    expect(CC.isCustomized(base, preset)).toBe(false);
    expect(CC.isCustomized(CC.patch(base, "accent", 0xabcdef), preset)).toBe(true);
  });

  it("random chỉ dùng lựa chọn hợp lệ và lặp lại được với cùng nguồn ngẫu nhiên", () => {
    const seq = (seed: number) => {
      let s = seed;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    };
    const a = CC.random(seq(5));
    const b = CC.random(seq(5));
    expect(a).toEqual(b);
    const hairIds = CC.groups.find((g) => g.id === "hair")!.styles!.options.map((o) => o.value);
    expect(hairIds).toContain(a.hair);
  });
});
