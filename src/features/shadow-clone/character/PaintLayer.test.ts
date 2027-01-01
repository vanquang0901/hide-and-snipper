import { describe, expect, it } from "vitest";
import { PAINT_MIN, PAINT_RES, PAINT_SIZE, PaintLayer, paintVoxel } from "./PaintLayer";

/** Một dải ô dọc thân (x = 0, z = 0.2) làm "bề mặt" giả để thử thống kê. */
function column() {
  const cells: number[] = [];
  for (let y = 0.05; y < 1.5; y += 0.03) {
    const v = paintVoxel(0, y, 0.2);
    if (v >= 0 && !cells.includes(v)) cells.push(v);
  }
  return Uint32Array.from(cells);
}

describe("PaintLayer", () => {
  it("điểm ngoài khối sơn không có ô", () => {
    expect(paintVoxel(5, 0.5, 0)).toBe(-1);
    expect(paintVoxel(0, -1, 0)).toBe(-1);
    expect(paintVoxel(PAINT_MIN[0] + PAINT_SIZE[0] / 2, PAINT_MIN[1] + PAINT_SIZE[1] / 2, PAINT_MIN[2] + PAINT_SIZE[2] / 2)).toBeGreaterThanOrEqual(0);
    expect(PAINT_RES[0] * PAINT_RES[1] * PAINT_RES[2] * 4).toBeLessThan(1_500_000);
  });

  it("chưa vẽ gì thì độ phủ bằng 0", () => {
    const layer = new PaintLayer();
    expect(layer.stats(column()).coverage).toBe(0);
    expect(layer.canUndo).toBe(false);
  });

  it("chấm cọ chỉ tô quanh điểm chạm và ghi đúng màu", () => {
    const layer = new PaintLayer();
    const mask = column();
    layer.stamp(0, 0.5, 0.2, 0.12, 0x33aa55);
    const st = layer.stats(mask);
    expect(st.coverage).toBeGreaterThan(0.05);
    expect(st.coverage).toBeLessThan(0.4);
    const c = st.colors[0].hex;
    expect(Math.abs(((c >> 16) & 255) - 0x33)).toBeLessThan(6);
    expect(Math.abs(((c >> 8) & 255) - 0xaa)).toBeLessThan(6);
    expect(Math.abs((c & 255) - 0x55)).toBeLessThan(6);
  });

  it("phủ kín, tẩy và hoàn tác", () => {
    const layer = new PaintLayer();
    const mask = column();
    layer.checkpoint();
    layer.fill(0x8a6a48);
    expect(layer.stats(mask).coverage).toBe(1);
    expect(layer.stats(mask).colors[0].hex).toBe(0x8a6a48);

    layer.checkpoint();
    layer.stamp(0, 0.5, 0.2, 0.2, null);
    const erased = layer.stats(mask).coverage;
    expect(erased).toBeLessThan(1);

    expect(layer.undoLast()).toBe(true);
    expect(layer.stats(mask).coverage).toBe(1);
    expect(layer.undoLast()).toBe(true);
    expect(layer.stats(mask).coverage).toBe(0);
    expect(layer.undoLast()).toBe(false);
  });

  it("bản sao cho phân thân là ảnh chụp độc lập", () => {
    const a = new PaintLayer();
    const mask = column();
    a.fill(0x4fb3e8);
    const b = new PaintLayer(a);
    a.clear();
    expect(a.stats(mask).coverage).toBe(0);
    expect(b.stats(mask).coverage).toBe(1);
    expect(b.stats(mask).colors[0].hex).toBe(0x4fb3e8);
  });

  it("nhiều màu: thống kê xếp theo diện tích", () => {
    const layer = new PaintLayer();
    const mask = column();
    layer.fill(0x6cbd4e);
    layer.stamp(0, 0.3, 0.2, 0.1, 0xb8433a);
    const st = layer.stats(mask);
    expect(st.colors.length).toBeGreaterThanOrEqual(2);
    expect(st.colors[0].hex).toBe(0x6cbd4e);
    expect(st.colors[0].weight).toBeGreaterThan(st.colors[1].weight);
  });
});
