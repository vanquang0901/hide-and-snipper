import { BALANCE } from "../config/balance";
import { clamp, colorDistance } from "../core/math";
import type { Surface } from "../core/types";
import type { Character } from "../character/Character";
import type { BuiltMap } from "../world/MapBuilder";

const K = BALANCE.camouflage;

/** Độ khớp màu giữa lớp nguỵ trang và bề mặt thực tế quanh nhân vật (0..1). Thuần logic. */
export function surfaceMatch(camo: Surface, env: Surface) {
  const d = colorDistance(camo.a, env.a) * 0.72 + colorDistance(camo.b, env.b) * 0.28;
  return 1 - clamp(d / K.mismatchFull, 0, 1);
}

/**
 * Độ "lộ" của một nhân vật trước mắt người quan sát (0..1), chỉ dựa trên thứ nhìn thấy được:
 * màu có khớp nền không, có đang ngồi thấp không, bản đồ có tối không.
 */
export function visibilityOf(quality: number, crouching: boolean, dark: boolean) {
  let v = Math.max(K.visibilityFloor, 1 - quality);
  if (crouching) v *= K.crouchVisibility;
  if (dark) v *= K.darkVisibility;
  return v;
}

/**
 * Độ khớp (0..1) giữa các màu người chơi tự vẽ lên mình và các màu của cảnh vật xung quanh:
 * mỗi màu vẽ được so với màu cảnh vật gần nó nhất, rồi lấy trung bình theo diện tích.
 */
export function paintMatch(colors: readonly { hex: number; weight: number }[], env: readonly number[]) {
  if (!colors.length || !env.length) return 0;
  let sum = 0;
  let total = 0;
  for (const c of colors) {
    let best = Infinity;
    for (const e of env) best = Math.min(best, colorDistance(c.hex, e));
    sum += c.weight * (1 - clamp(best / K.mismatchFull, 0, 1));
    total += c.weight;
  }
  return total > 0 ? sum / total : 0;
}

/**
 * Mức "phá dáng" (0..1) của hoa văn tự vẽ: phần diện tích được tô bằng một tông màu *khác*
 * màu chủ đạo mà vẫn khớp cảnh vật. Một màu trơn = 0; đủ `paintPatternShare` diện tích = 1.
 */
export function paintPattern(colors: readonly { hex: number; weight: number }[], env: readonly number[]) {
  if (colors.length < 2 || !env.length) return 0;
  const top = colors.reduce((a, b) => (b.weight > a.weight ? b : a));
  let other = 0;
  let total = 0;
  for (const c of colors) {
    total += c.weight;
    if (c === top || colorDistance(c.hex, top.hex) < 0.05) continue;
    let best = Infinity;
    for (const e of env) best = Math.min(best, colorDistance(c.hex, e));
    if (best < K.mismatchFull * 0.45) other += c.weight;
  }
  return total > 0 ? clamp(other / total / K.paintPatternShare, 0, 1) : 0;
}

/**
 * Bảng màu thật sự đang hiện trên một hình nhân: các màu đã vẽ (theo độ phủ) cộng với màu nền
 * còn lộ ra ở chỗ chưa vẽ. Nhờ vậy hình nhân trắng đứng trên nền trắng cũng được tính là hoà màu.
 */
export function withBase(colors: readonly { hex: number; weight: number }[], coverage: number, base: number) {
  const c = clamp(coverage, 0, 1);
  let total = 0;
  for (const k of colors) total += k.weight;
  const out = total > 0 ? colors.map((k) => ({ hex: k.hex, weight: (k.weight / total) * c })) : [];
  const bare = total > 0 ? 1 - c : 1;
  if (bare > 0.001) out.push({ hex: base, weight: bare });
  return out;
}

export interface CamoProbe {
  surface: Surface;
  /** Khoảng cách tới mép vật thể; 0 nếu là nền dưới chân. */
  dist: number;
  fromProp: boolean;
}

/**
 * Nguỵ trang theo môi trường: dò bề mặt gần nhất (vật thể trong tầm, nếu không thì nền dưới
 * chân), lấy màu chủ đạo của nó và pha lên nhân vật. Độ hiệu quả phụ thuộc việc nhân vật
 * có còn đứng cạnh thứ cùng màu hay không.
 */
export class CamouflageSystem {
  constructor(private map: BuiltMap) {}

  probe(x: number, z: number): CamoProbe {
    const near = this.map.colliders.nearestSurface(x, z, K.range);
    if (near) return { surface: near.surface, dist: near.dist, fromProp: true };
    return { surface: this.map.ground.surfaceAt(x, z), dist: 0, fromProp: false };
  }

  /** Bật nguỵ trang theo bề mặt gần nhất. Trả về bề mặt đã lấy mẫu. */
  activate(ch: Character, surface?: Surface): Surface {
    const s = surface ?? this.probe(ch.x, ch.z).surface;
    ch.camo.active = true;
    ch.camo.surface = s;
    ch.camo.cooldown = K.cooldown;
    ch.camo.probeTimer = 0;
    ch.model.setCamo(ch.camo.amount * K.effectiveness, s.a, s.b);
    return s;
  }

  deactivate(ch: Character) {
    ch.camo.active = false;
    ch.camo.cooldown = K.cooldown * 0.5;
  }

  /** Cập nhật độ khớp màu (5 lần/giây mỗi nhân vật là đủ). */
  update(ch: Character, dt: number) {
    const cm = ch.camo;
    cm.probeTimer -= dt;
    if (cm.probeTimer > 0) return;
    cm.probeTimer = 0.2;
    const stats = ch.paintStats;
    const painted = stats ? stats.coverage : 0;
    const auto = !!cm.surface && cm.amount > 0.01;
    const base = ch.model.baseColor;
    if (!auto && painted < 0.01 && base === null) {
      cm.quality = 0;
      return;
    }
    // So với cả vật thể gần nhất lẫn nền dưới chân, lấy cái khớp hơn:
    // đứng trên cỏ với màu cỏ vẫn là nguỵ trang tốt dù cạnh đó có thùng gỗ.
    const near = this.map.colliders.nearestSurface(ch.x, ch.z, K.range);
    const ground = this.map.ground.surfaceAt(ch.x, ch.z);
    let autoQ = 0;
    if (auto && cm.surface) {
      let match = surfaceMatch(cm.surface, ground) * 0.85;
      if (near) {
        const closeness = 1 - clamp(near.dist / K.range, 0, 1) * 0.35;
        match = Math.max(match, surfaceMatch(cm.surface, near.surface) * closeness);
      }
      autoQ = match * cm.amount * K.effectiveness;
    }
    const env = near ? [near.surface.a, near.surface.b, ground.a, ground.b] : [ground.a, ground.b];
    const score = (colors: readonly { hex: number; weight: number }[]) =>
      paintMatch(colors, env) * (K.paintFlat + (K.paintEffectiveness - K.paintFlat) * paintPattern(colors, env));
    if (base !== null && !auto) {
      // Hình nhân: chấm theo toàn bộ màu đang hiện trên người, kể cả nền trắng ở chỗ chưa vẽ.
      cm.quality = score(withBase(stats ? stats.colors : [], painted, base));
      return;
    }
    // Nét vẽ tay: phần đã sơn được chấm theo màu thật sự vẽ lên, phần còn lại theo nguỵ trang tự động.
    const paintQ = stats && painted >= 0.01 ? score(stats.colors) : 0;
    cm.quality = painted * paintQ + (1 - painted) * autoQ;
  }

  visibility(ch: Character) {
    return visibilityOf(ch.camo.quality, ch.ctrl.crouching || ch.low, !!this.map.def.lighting.dark);
  }
}
