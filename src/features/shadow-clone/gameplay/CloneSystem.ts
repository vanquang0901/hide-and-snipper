import { BALANCE } from "../config/balance";
import type { Character } from "../character/Character";
import { dist2 } from "../core/math";
import type { Vec2 } from "../core/types";
import type { MatchContext } from "./context";

const K = BALANCE.clones;

export type CloneSlotState = "ready" | "active" | "destroyed";

export interface CloneSlot {
  index: number;
  state: CloneSlotState;
  char: Character | null;
  /** Thời gian chờ trước khi đặt lại / thu hồi (giây). */
  cooldown: number;
  /** Hướng mặt lúc được đặt: phân thân luôn quay về hướng này khi đứng im. */
  yaw: number;
  /** Ngồi thấp khi đứng im (chép theo chủ lúc đặt). */
  crouch: boolean;
  // Chạy Ma: đường chạy một lần rồi lại đứng im
  path: Vec2[];
  pathIndex: number;
  stuck: number;
  command: boolean;
}

export interface PlaceCheck {
  ok: boolean;
  reason: string;
}

export interface PlaceOptions {
  /** Không hiệu ứng xuất hiện (AI bày sẵn trước khi Seeker mở mắt). */
  silent?: boolean;
  /** Chép tư thế và toàn bộ nét vẽ từ nhân vật này tại thời điểm đặt. */
  copyFrom?: Character;
  crouch?: boolean;
}

/**
 * Hệ thống phân thân của một Hider: triệu hồi, đặt, thu hồi, hoán đổi.
 * Phân thân đứng im đúng chỗ được đặt, giữ nguyên tư thế và màu vẽ của chủ lúc đó;
 * chỉ rời chỗ khi được ra lệnh Chạy Ma. Dùng chung cho người chơi và AI.
 */
export class CloneSystem {
  readonly slots: CloneSlot[] = [];

  constructor(
    private ctx: MatchContext,
    readonly owner: Character,
    count: number,
  ) {
    for (let i = 0; i < count; i++) {
      this.slots.push({ index: i, state: "ready", char: null, cooldown: 0, yaw: 0, crouch: false, path: [], pathIndex: 0, stuck: 0, command: false });
    }
  }

  get activeCount() {
    return this.slots.filter((s) => s.state === "active").length;
  }
  get aliveCount() {
    return this.slots.filter((s) => s.state !== "destroyed").length;
  }

  slotOf(ch: Character) {
    return this.slots.find((s) => s.char === ch) ?? null;
  }

  /** Vị trí có đặt phân thân được không: trong bản đồ, không nằm trong vật thể, tới được, không sát ai. */
  validate(x: number, z: number, ignore?: Character | null): PlaceCheck {
    const { nav, def } = this.ctx.map;
    if (Math.abs(x) > def.hx - 0.6 || Math.abs(z) > def.hz - 0.6) return { ok: false, reason: "Ngoài bản đồ" };
    if (!nav.isWalkable(x, z)) return { ok: false, reason: "Vướng vật thể" };
    if (!nav.isReachable(x, z)) return { ok: false, reason: "Không tới được" };
    for (const b of this.ctx.bodies()) {
      if (b === ignore || !b.targetable) continue;
      if (dist2(b.x, b.z, x, z) < K.minSpacing) return { ok: false, reason: "Quá sát nhân vật khác" };
    }
    return { ok: true, reason: "" };
  }

  /** Đặt (hoặc đặt lại) phân thân tại (x, z), quay mặt theo `yaw`. */
  place(index: number, x: number, z: number, yaw: number, o: PlaceOptions = {}) {
    const s = this.slots[index];
    if (!s || s.state === "destroyed") return false;
    if (!this.validate(x, z, s.char).ok) return false;
    const silent = o.silent ?? false;
    if (s.char && s.state === "active") {
      // Đặt lại: phân thân cũ tan biến, cái mới hiện ra.
      this.dismiss(s, silent);
    }
    const ch = this.ctx.spawnClone(this.owner);
    ch.place(x, z, yaw);
    ch.ctrl.faceYaw = yaw;
    ch.sync = () => this.ctx.clock() + this.owner.id * 0.71;
    s.char = ch;
    s.state = "active";
    s.yaw = yaw;
    s.crouch = o.crouch ?? false;
    s.cooldown = K.repositionCooldown;
    s.path = [];
    s.pathIndex = 0;
    s.stuck = 0;
    s.command = false;
    const from = o.copyFrom;
    if (from) ch.copyDisguise(from);
    // Nguỵ trang tự động: bản sao của người đang nguỵ trang thì lấy màu bề mặt ngay chỗ nó đứng.
    if (!from || from.camo.active) {
      this.ctx.camo.activate(ch);
      ch.camo.amount = silent ? 1 : 0;
    }
    if (!silent) {
      ch.anim.playSpawn();
      ch.flash(0.9);
      this.ctx.vfx.cloneSpawn(x, ch.y, z);
      this.ctx.audio.play("cloneSpawn", { x, z });
    }
    return true;
  }

  private dismiss(s: CloneSlot, silent: boolean) {
    const ch = s.char;
    if (!ch) return;
    if (!silent) {
      this.ctx.vfx.cloneVanish(ch.x, ch.y, ch.z, false);
      this.ctx.audio.play("cloneVanish", { x: ch.x, z: ch.z });
    }
    ch.vanish();
    s.char = null;
  }

  /** Thu hồi phân thân về trạng thái sẵn sàng. */
  recall(index: number) {
    const s = this.slots[index];
    if (!s || s.state !== "active") return false;
    this.dismiss(s, false);
    s.state = "ready";
    s.cooldown = K.recallCooldown;
    return true;
  }

  /** Ra lệnh phân thân chạy tới một điểm rồi đứng im ở đó (đánh lạc hướng). */
  ghostRun(index: number, x: number, z: number) {
    const s = this.slots[index];
    if (!s || s.state !== "active" || !s.char) return false;
    const path = this.ctx.map.nav.findPath(s.char.x, s.char.z, x, z);
    if (!path || !path.length) return false;
    s.path = path;
    s.pathIndex = 0;
    s.command = true;
    s.stuck = 0;
    s.char.ctrl.faceYaw = null;
    return true;
  }

  /**
   * Đổi chỗ người thật với phân thân. Tư thế, nét vẽ và màu nguỵ trang đi theo *vị trí*,
   * nên hai chỗ trông y như cũ: người ngoài không thấy gì thay đổi.
   */
  swapWithOwner(index: number) {
    const s = this.slots[index];
    const ch = s?.char;
    if (!s || s.state !== "active" || !ch) return null;
    const o = this.owner;
    const ox = o.x;
    const oz = o.z;
    const oy = o.y;
    const oyaw = o.ctrl.yaw;
    const cyaw = ch.ctrl.yaw;
    o.place(ch.x, ch.z, cyaw, ch.y);
    ch.place(ox, oz, oyaw, oy);
    o.ctrl.faceYaw = cyaw;
    ch.ctrl.faceYaw = oyaw;
    o.swapDisguise(ch);
    const oc = { ...o.camo };
    const cc = { ...ch.camo };
    Object.assign(o.camo, cc);
    Object.assign(ch.camo, oc);
    if (o.camo.surface) o.model.setCamo(o.camo.amount, o.camo.surface.a, o.camo.surface.b);
    if (ch.camo.surface) ch.model.setCamo(ch.camo.amount, ch.camo.surface.a, ch.camo.surface.b);
    const sus = o.suspicion;
    o.suspicion = ch.suspicion;
    ch.suspicion = sus;
    s.yaw = oyaw;
    s.path = [];
    s.command = false;
    o.flash(0.5);
    ch.flash(0.5);
    return ch;
  }

  /** Gọi khi một phân thân bị bắn trúng. */
  destroy(ch: Character) {
    const s = this.slotOf(ch);
    if (!s) return false;
    s.state = "destroyed";
    s.char = null;
    ch.vanish();
    return true;
  }

  update(dt: number) {
    for (const s of this.slots) {
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
      if (s.state !== "active" || !s.char) continue;
      const ch = s.char;
      const it = ch.intent;
      if (s.command) {
        if (this.follow(s, ch, dt)) {
          // Tới nơi: đứng im tại đó, giữ nguyên tư thế.
          s.command = false;
          s.path = [];
          s.yaw = ch.ctrl.yaw;
          ch.ctrl.faceYaw = s.yaw;
        }
        continue;
      }
      it.x = it.z = 0;
      it.run = false;
      it.jump = false;
      it.crouch = s.crouch;
    }
  }

  /** Đi theo đường đã tìm. Trả về true khi tới nơi (hoặc kẹt). */
  private follow(s: CloneSlot, ch: Character, dt: number): boolean {
    const it = ch.intent;
    while (s.pathIndex < s.path.length) {
      const p = s.path[s.pathIndex];
      const dx = p.x - ch.x;
      const dz = p.z - ch.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        s.pathIndex++;
        continue;
      }
      it.x = dx / d;
      it.z = dz / d;
      it.run = true;
      it.crouch = false;
      it.jump = false;
      s.stuck = ch.ctrl.speed < 0.25 ? s.stuck + dt : 0;
      if (s.stuck > 1.1) break;
      return false;
    }
    it.x = it.z = 0;
    it.run = false;
    return true;
  }
}
