import { describe, expect, it } from "vitest";
import { Rng } from "../core/math";
import type { Surface } from "../core/types";
import { ColliderWorld } from "./Colliders";
import { NavGrid } from "./NavGrid";

const wood: Surface = { kind: "wood", label: "Thùng gỗ", a: 0xb07a45, b: 0x8a5a30 };

function worldWithCrate() {
  const w = new ColliderWorld();
  // thùng 2×2 m, cao 1.5 m, đặt tại (5, 0)
  w.addBox(5, 0, 1, 1, 0, 0, 1.5, wood, 1);
  w.build();
  return w;
}

describe("ColliderWorld", () => {
  it("tia ngắm chạm mặt gần nhất của vật cản", () => {
    const w = worldWithCrate();
    const hit = w.raycast(0, 1, 0, 1, 0, 0, 20);
    expect(hit).not.toBeNull();
    expect(hit!.t).toBeCloseTo(4, 3);
  });

  it("tia bay cao hơn vật cản thì không chạm", () => {
    const w = worldWithCrate();
    expect(w.raycast(0, 2, 0, 1, 0, 0, 20)).toBeNull();
  });

  it("lineOfSight bị vật cản chặn, nhìn vòng qua thì thấy", () => {
    const w = worldWithCrate();
    expect(w.lineOfSight(0, 1, 0, 10, 1, 0)).toBe(false);
    expect(w.lineOfSight(0, 1, 5, 10, 1, 5)).toBe(true);
    // nhìn từ trên cao xuống qua nóc thùng
    expect(w.lineOfSight(0, 12, 0, 10, 1, 0)).toBe(true);
  });

  it("vật không chặn tầm nhìn (hàng rào thưa) không cản tia", () => {
    const w = new ColliderWorld();
    w.addBox(5, 0, 1, 1, 0, 0, 1.5, wood, 1, true, false);
    w.build();
    expect(w.raycast(0, 1, 0, 1, 0, 0, 20)).toBeNull();
    expect(w.lineOfSight(0, 1, 0, 10, 1, 0)).toBe(true);
  });

  it("hộp xoay vẫn tính đúng va chạm tia", () => {
    const w = new ColliderWorld();
    w.addBox(5, 0, 2, 0.1, Math.PI / 2, 0, 2, null, 1);
    w.build();
    // tấm ván dài 4 m xoay 90°: giờ chắn ngang trục X, rộng theo Z
    expect(w.raycast(0, 1, 1.5, 1, 0, 0, 20)).not.toBeNull();
    expect(w.raycast(0, 1, 2.5, 1, 0, 0, 20)).toBeNull();
  });

  it("nearestSurface chỉ trả bề mặt trong tầm nguỵ trang", () => {
    const w = worldWithCrate();
    const near = w.nearestSurface(3.2, 0, 2.3);
    expect(near?.surface.label).toBe("Thùng gỗ");
    expect(near!.dist).toBeCloseTo(0.8, 3);
    expect(w.nearestSurface(-3, 0, 2.3)).toBeNull();
  });

  it("trụ tròn chặn tia đúng theo bán kính", () => {
    const w = new ColliderWorld();
    w.addCyl(6, 0, 1, 0, 3, null, 1);
    w.build();
    expect(w.raycast(0, 1, 0, 1, 0, 0, 20)!.t).toBeCloseTo(5, 3);
    expect(w.raycast(0, 1, 1.2, 1, 0, 0, 20)).toBeNull();
  });
});

describe("NavGrid", () => {
  function gridWithWall() {
    const w = new ColliderWorld();
    // bức tường dài chắn giữa bản đồ, chừa lối đi ở phía z dương
    w.addBox(0, -3, 0.3, 7, 0, 0, 2, null, 1);
    w.build();
    const nav = new NavGrid(10, 10, 0.5);
    nav.build(w, 0.35, 0.3, { x: -6, z: 0 });
    return nav;
  }

  it("ô nằm trong vật cản không đi được, ô trống thì đi được", () => {
    const nav = gridWithWall();
    expect(nav.isWalkable(0, -3)).toBe(false);
    expect(nav.isWalkable(-6, 0)).toBe(true);
    expect(nav.isReachable(6, 0)).toBe(true);
  });

  it("tìm đường vòng qua tường thay vì đi xuyên", () => {
    const nav = gridWithWall();
    expect(nav.lineClear(-6, 0, 6, 0)).toBe(false);
    const path = nav.findPath(-6, 0, 6, 0);
    expect(path).not.toBeNull();
    const pts = [{ x: -6, z: 0 }, ...path!];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      expect(nav.lineClear(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z)).toBe(true);
      len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    expect(len).toBeGreaterThan(12.5);
    const last = path![path!.length - 1];
    expect(Math.hypot(last.x - 6, last.z)).toBeLessThan(0.8);
  });

  it("đường thẳng trống thì đi thẳng", () => {
    const nav = gridWithWall();
    const path = nav.findPath(-6, 6, 6, 6);
    expect(path).not.toBeNull();
    expect(path!.length).toBeLessThanOrEqual(2);
  });

  it("randomReachable luôn trả điểm tới được và tôn trọng bán kính", () => {
    const nav = gridWithWall();
    const rng = new Rng(3);
    for (let i = 0; i < 40; i++) {
      const p = nav.randomReachable(rng, { x: -5, z: 5, r: 3 });
      expect(p).not.toBeNull();
      expect(nav.isReachable(p!.x, p!.z)).toBe(true);
      expect(Math.hypot(p!.x + 5, p!.z - 5)).toBeLessThan(3.8);
    }
  });

  it("ngoài biên bản đồ thì không có đường", () => {
    const nav = gridWithWall();
    expect(nav.findPath(-6, 0, 40, 0)).toBeNull();
  });
});
