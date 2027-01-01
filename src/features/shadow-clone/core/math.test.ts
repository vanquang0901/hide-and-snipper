import { describe, expect, it } from "vitest";
import { clamp, colorDistance, damp, dampAngle, dist2, formatTime, mixHex, Rng, wrapAngle } from "./math";

describe("math", () => {
  it("clamp giữ giá trị trong khoảng", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });

  it("wrapAngle đưa góc về [-π, π]", () => {
    // 3π và π là cùng một hướng; ở đúng mốc biên thì dấu nào cũng hợp lệ.
    expect(Math.abs(wrapAngle(Math.PI * 3))).toBeCloseTo(Math.PI, 5);
    expect(Math.abs(wrapAngle(Math.PI * 2 + 0.3) - 0.3)).toBeLessThan(1e-9);
    expect(Math.abs(wrapAngle(-Math.PI * 2 - 0.3) + 0.3)).toBeLessThan(1e-9);
  });

  it("damp hội tụ về đích và không phụ thuộc cách chia khung hình", () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 10, 8, 1 / 60);
    let b = 0;
    for (let i = 0; i < 120; i++) b = damp(b, 10, 8, 1 / 120);
    expect(a).toBeCloseTo(b, 3);
    expect(a).toBeGreaterThan(9.9);
  });

  it("dampAngle quay theo cung ngắn nhất", () => {
    const next = dampAngle(3.1, -3.1, 10, 0.016);
    // 3.1 -> -3.1 qua mốc π chỉ cách nhau ~0.08 rad, không được quay ngược cả vòng.
    expect(Math.abs(wrapAngle(next - 3.1))).toBeLessThan(0.1);
  });

  it("dist2 là khoảng cách phẳng (không bình phương)", () => {
    expect(dist2(0, 0, 3, 4)).toBe(5);
  });

  it("Rng cùng seed cho cùng chuỗi, khác seed cho chuỗi khác", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const c = new Rng(43);
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    const seqC = Array.from({ length: 8 }, () => c.next());
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("Rng.int bao cả hai đầu mút", () => {
    const r = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(r.int(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it("colorDistance: 0 khi trùng màu, lớn khi đen so với trắng, đối xứng", () => {
    expect(colorDistance(0x7cc85a, 0x7cc85a)).toBe(0);
    expect(colorDistance(0x000000, 0xffffff)).toBeGreaterThan(0.9);
    expect(colorDistance(0xff0000, 0x00ff00)).toBeCloseTo(colorDistance(0x00ff00, 0xff0000), 6);
  });

  it("mixHex pha hai màu theo tỉ lệ", () => {
    expect(mixHex(0x000000, 0xffffff, 0)).toBe(0x000000);
    expect(mixHex(0x000000, 0xffffff, 1)).toBe(0xffffff);
  });

  it("formatTime làm tròn lên và không âm", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(59.2)).toBe("1:00");
    expect(formatTime(150)).toBe("2:30");
    expect(formatTime(-4)).toBe("0:00");
  });
});
