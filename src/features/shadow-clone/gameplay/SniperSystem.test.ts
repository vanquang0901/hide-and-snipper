import { describe, expect, it } from "vitest";
import { SniperSystem } from "./SniperSystem";

describe("SniperSystem", () => {
  it("chia đạn thành băng đầu và dự trữ", () => {
    const s = new SniperSystem(5, 3, 1, 2);
    expect(s.mag).toBe(3);
    expect(s.reserve).toBe(2);
    expect(s.total).toBe(5);
  });

  it("tổng đạn ít hơn một băng thì không có dự trữ", () => {
    const s = new SniperSystem(2, 3, 1, 2);
    expect(s.mag).toBe(2);
    expect(s.reserve).toBe(0);
  });

  it("phải chờ hết nhịp bắn mới bắn tiếp được", () => {
    const s = new SniperSystem(5, 3, 1, 2);
    expect(s.fire()).toBe(true);
    expect(s.fire()).toBe(false);
    expect(s.mag).toBe(2);
    s.update(0.5);
    expect(s.canFire).toBe(false);
    expect(s.update(0.6)).toBe("ready");
    expect(s.fire()).toBe(true);
    expect(s.shots).toBe(2);
  });

  it("nạp đạn mất thời gian, không bắn được trong lúc nạp", () => {
    const s = new SniperSystem(5, 3, 0, 2);
    s.fire();
    s.fire();
    s.fire();
    expect(s.mag).toBe(0);
    expect(s.startReload()).toBe(true);
    expect(s.startReload()).toBe(false);
    s.update(1);
    expect(s.isReloading).toBe(true);
    expect(s.reloadProgress).toBeCloseTo(0.5, 5);
    expect(s.fire()).toBe(false);
    expect(s.update(1.01)).toBe("reloaded");
    expect(s.mag).toBe(2);
    expect(s.reserve).toBe(0);
  });

  it("không nạp khi băng còn đầy hoặc hết dự trữ", () => {
    const full = new SniperSystem(5, 3, 0, 2);
    expect(full.startReload()).toBe(false);
    const empty = new SniperSystem(3, 3, 0, 2);
    empty.fire();
    expect(empty.startReload()).toBe(false);
  });

  it("depleted khi hết sạch cả băng lẫn dự trữ", () => {
    const s = new SniperSystem(1, 3, 0, 2);
    expect(s.depleted).toBe(false);
    s.fire();
    expect(s.depleted).toBe(true);
    expect(s.fire()).toBe(false);
  });
});
