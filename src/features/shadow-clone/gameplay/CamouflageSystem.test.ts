import { describe, expect, it } from "vitest";
import { BALANCE } from "../config/balance";
import type { Surface } from "../core/types";
import { paintMatch, paintPattern, surfaceMatch, visibilityOf, withBase } from "./CamouflageSystem";

const grass: Surface = { kind: "grass", label: "Cỏ", a: 0x7cc85a, b: 0x66b54c };
const brick: Surface = { kind: "brick", label: "Gạch", a: 0xb4553f, b: 0x8a3f2f };
const moss: Surface = { kind: "grass", label: "Rêu", a: 0x74c052, b: 0x5fae46 };

describe("CamouflageSystem (logic thuần)", () => {
  it("cùng bề mặt thì khớp hoàn toàn", () => {
    expect(surfaceMatch(grass, grass)).toBe(1);
  });

  it("màu gần giống khớp cao, màu khác hẳn khớp thấp", () => {
    expect(surfaceMatch(grass, moss)).toBeGreaterThan(0.8);
    expect(surfaceMatch(grass, brick)).toBeLessThan(0.3);
  });

  it("nguỵ trang hoàn hảo vẫn không tàng hình hẳn", () => {
    const v = visibilityOf(1, true, true);
    expect(v).toBeGreaterThan(0);
    expect(visibilityOf(1, false, false)).toBe(BALANCE.camouflage.visibilityFloor);
    // Mức hoà màu tối đa luôn < 1 nên hình dáng nhân vật vẫn còn nhìn ra.
    expect(BALANCE.camouflage.effectiveness).toBeLessThan(1);
  });

  it("không nguỵ trang thì lộ hoàn toàn; ngồi thấp và bóng tối giúp khó thấy hơn", () => {
    expect(visibilityOf(0, false, false)).toBe(1);
    expect(visibilityOf(0, true, false)).toBeLessThan(1);
    expect(visibilityOf(0, false, true)).toBeLessThan(1);
    expect(visibilityOf(0.5, true, true)).toBeLessThan(visibilityOf(0.5, false, false));
  });

  it("chất lượng nguỵ trang càng cao càng khó thấy", () => {
    expect(visibilityOf(0.8, false, false)).toBeLessThan(visibilityOf(0.3, false, false));
  });

  it("nét vẽ tay: màu giống cảnh vật thì khớp, màu lạc tông thì không", () => {
    const env = [grass.a, grass.b, brick.a];
    expect(paintMatch([{ hex: grass.a, weight: 1 }], env)).toBe(1);
    // Xanh dương giữa cỏ và gạch: lạc tông hẳn.
    expect(paintMatch([{ hex: 0x2d6fb7, weight: 1 }], env)).toBeLessThan(0.3);
    expect(paintMatch([{ hex: 0xff3d9a, weight: 1 }], env)).toBeLessThan(paintMatch([{ hex: moss.a, weight: 1 }], env));
    // Vẽ hai mảng màu, mỗi mảng khớp một thứ xung quanh: vẫn là nguỵ trang tốt.
    expect(paintMatch([{ hex: moss.a, weight: 0.5 }, { hex: brick.b, weight: 0.5 }], env)).toBeGreaterThan(0.7);
    // Một nửa thân lạc tông kéo điểm xuống tương ứng.
    const half = paintMatch([{ hex: grass.a, weight: 0.5 }, { hex: 0x2d6fb7, weight: 0.5 }], env);
    expect(half).toBeGreaterThan(0.45);
    expect(half).toBeLessThan(0.8);
    expect(paintMatch([], env)).toBe(0);
  });

  it("hoa văn phá dáng: phải có mảng màu thứ hai khớp cảnh vật", () => {
    const env = [grass.a, grass.b, brick.a, brick.b];
    // Một màu trơn, dù khớp hoàn toàn, vẫn lộ nguyên dáng người.
    expect(paintPattern([{ hex: grass.a, weight: 1 }], env)).toBe(0);
    // Thêm mảng gạch chiếm 1/4 thân: hoa văn đủ phá dáng.
    expect(paintPattern([{ hex: grass.a, weight: 0.75 }, { hex: brick.a, weight: 0.25 }], env)).toBe(1);
    // Mảng thứ hai quá nhỏ thì chỉ được một phần.
    const small = paintPattern([{ hex: grass.a, weight: 0.94 }, { hex: brick.a, weight: 0.06 }], env);
    expect(small).toBeGreaterThan(0);
    expect(small).toBeLessThan(0.5);
    // Mảng thứ hai lạc tông (xanh dương) thì không tính.
    expect(paintPattern([{ hex: grass.a, weight: 0.7 }, { hex: 0x2d6fb7, weight: 0.3 }], env)).toBe(0);
    expect(BALANCE.camouflage.paintFlat).toBeLessThan(BALANCE.camouflage.effectiveness);
    expect(BALANCE.camouflage.paintEffectiveness).toBeGreaterThan(BALANCE.camouflage.effectiveness);
  });

  it("hình nhân trắng: chỗ chưa vẽ vẫn tính theo màu nền trắng", () => {
    const white = 0xf3f0ea;
    // Chưa vẽ gì: cả người là màu nền.
    expect(withBase([], 0, white)).toEqual([{ hex: white, weight: 1 }]);
    // Vẽ nửa người màu cỏ: nửa cỏ, nửa trắng.
    const half = withBase([{ hex: grass.a, weight: 3 }], 0.5, white);
    expect(half).toHaveLength(2);
    expect(half[0].weight).toBeCloseTo(0.5);
    expect(half[1]).toEqual({ hex: white, weight: 0.5 });
    // Phủ kín thì không còn nền.
    expect(withBase([{ hex: grass.a, weight: 1 }], 1, white)).toEqual([{ hex: grass.a, weight: 1 }]);
    // Trên cỏ: hình nhân trắng trơn lộ rõ, vẽ nửa người đỡ hơn, phủ kín màu cỏ là tốt nhất.
    const env = [grass.a, grass.b];
    const bare = paintMatch(withBase([], 0, white), env);
    const mid = paintMatch(half, env);
    const full = paintMatch(withBase([{ hex: grass.a, weight: 1 }], 1, white), env);
    expect(bare).toBeLessThan(0.3);
    expect(mid).toBeGreaterThan(bare);
    expect(full).toBeGreaterThan(mid);
  });
});
