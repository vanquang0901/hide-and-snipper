import { BALANCE } from "../config/balance";
import type { Character } from "../character/Character";
import { clamp, dist2, wrapAngle } from "../core/math";
import type { PoseId } from "../config/poses";
import type { HideSpot, Vec2 } from "../core/types";
import type { HiderTeam, MatchContext, SeekerSense } from "../gameplay/context";

const K = BALANCE.aiHider;

/**
 * Tư thế máy hay dùng. Không có "nằm" và "cúi gập": chỗ nấp thường sát vật thể, thân duỗi dài
 * sẽ xuyên vào trong.
 */
const AI_POSES: readonly PoseId[] = ["stand", "stand", "stand", "tpose", "handsUp", "wave", "flex", "star", "kneel", "ball", "sit"];

/**
 * Bộ não của một Hider máy: chọn chỗ nấp, nguỵ trang, bày phân thân, rồi trong lúc bị săn thì
 * cư xử như "người thật" với những sơ hở nhỏ mà Seeker tinh mắt bắt được:
 * liếc theo Seeker, run khi bị soi lâu, giật mình khi đạn nổ gần, lén đổi chỗ khi không ai nhìn.
 * Phân thân thì đứng im như tượng: thứ gì vừa nhúc nhích chính là người thật.
 */
export class AIHider {
  private state: "hide" | "move" = "hide";
  private path: Vec2[] = [];
  private pathIndex = 0;
  private stuck = 0;
  private running = false;
  private target: HideSpot | null = null;
  private relocateTimer: number;
  private glanceTimer: number;
  private glanceHold = 0;
  private nervousCd = 2;
  private nervousHold = 0;
  private panicTimer = -1;
  private flinchDelay = -1;
  private distractTimer = -1;

  constructor(
    private ctx: MatchContext,
    readonly team: HiderTeam,
    private tell: number,
  ) {
    const r = ctx.rng;
    this.relocateTimer = r.range(K.relocateInterval[0], K.relocateInterval[1]);
    this.glanceTimer = r.range(K.glanceInterval[0], K.glanceInterval[1]) * 0.6;
  }

  private get real() {
    return this.team.real;
  }

  private pickSpot(used: Vec2[], minGap: number, near?: { x: number; z: number; min: number; max: number }): HideSpot | null {
    const spots = this.ctx.map.hideSpots;
    const r = this.ctx.rng;
    for (let i = 0; i < 80; i++) {
      const s = r.pick(spots);
      if (s.propId < 0 && r.chance(0.7)) continue;
      if (near) {
        const d = dist2(s.x, s.z, near.x, near.z);
        if (d < near.min || d > near.max) continue;
      }
      if (used.some((u) => dist2(u.x, u.z, s.x, s.z) < minGap)) continue;
      return s;
    }
    return null;
  }

  /** Chọn chỗ nấp, nguỵ trang và bày phân thân. `used` là các vị trí đã có người. */
  setup(used: Vec2[]) {
    const { rng, map, camo } = this.ctx;
    const real = this.real;
    const spot = this.pickSpot(used, 7) ?? map.hideSpots[0];
    real.place(spot.x, spot.z, spot.facing);
    real.ctrl.faceYaw = spot.facing;
    camo.activate(real, spot.surface);
    real.camo.amount = 1;
    used.push({ x: spot.x, z: spot.z });
    const pose = rng.pick(AI_POSES);
    real.setPose(pose, true);

    const clones = this.team.clones;
    clones.slots.forEach((slot, i) => {
      for (let tries = 0; tries < 12; tries++) {
        const s = this.pickSpot(used, 4.5, i === 0 ? { x: spot.x, z: spot.z, min: 4, max: 22 } : undefined);
        if (!s) continue;
        if (clones.place(i, s.x, s.z, s.facing, { silent: true, copyFrom: real })) {
          // Như người chơi: mỗi phân thân có thể được tạo dáng riêng trước khi đặt.
          const own = rng.chance(0.5) ? pose : rng.pick(AI_POSES);
          slot.char?.setPose(own, true);
          used.push({ x: s.x, z: s.z });
          break;
        }
      }
    });
  }

  /** Có viên đạn vừa nổ tại (x, z). `victim` là nhân vật trúng đạn (nếu có). */
  onShot(x: number, z: number, victim: Character | null) {
    const real = this.real;
    if (!real.targetable || victim === real) return;
    const r = this.ctx.rng;
    const d = dist2(real.x, real.z, x, z);
    if (d < K.flinchRadius && r.chance(K.flinchChance * this.tell)) this.flinchDelay = r.range(0.08, 0.32);
    const mine = !!victim && this.team.clones.slots.some((s) => s.char === victim);
    if (mine) {
      if (d < K.panicRadius && r.chance(K.panicChance)) this.panicTimer = r.range(0.9, 2.4);
      if (this.ctx.mode.ghostRun && r.chance(0.55)) this.distractTimer = r.range(0.8, 2);
    }
  }

  private goTo(x: number, z: number, run: boolean) {
    const path = this.ctx.map.nav.findPath(this.real.x, this.real.z, x, z);
    if (!path) return false;
    this.path = path;
    this.pathIndex = 0;
    this.running = run;
    this.stuck = 0;
    this.real.ctrl.faceYaw = null;
    return true;
  }

  private follow(dt: number) {
    const real = this.real;
    const it = real.intent;
    while (this.pathIndex < this.path.length) {
      const p = this.path[this.pathIndex];
      const dx = p.x - real.x;
      const dz = p.z - real.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        this.pathIndex++;
        continue;
      }
      it.x = dx / d;
      it.z = dz / d;
      it.run = this.running;
      it.crouch = false;
      this.stuck = real.ctrl.speed < 0.25 ? this.stuck + dt : 0;
      if (this.stuck > 1.1) this.pathIndex = this.path.length;
      return false;
    }
    it.x = it.z = 0;
    it.run = false;
    return true;
  }

  private relocate(run: boolean) {
    const real = this.real;
    const others = this.ctx.bodies().filter((b) => b !== real && b.targetable);
    const spot = this.pickSpot(others, 2.2, { x: real.x, z: real.z, min: 4.5, max: 17 });
    if (!spot || !this.goTo(spot.x, spot.z, run)) return false;
    this.target = spot;
    this.state = "move";
    return true;
  }

  update(dt: number, sense: SeekerSense | null, hunting: boolean) {
    const real = this.real;
    if (!real.targetable) return;
    const r = this.ctx.rng;
    const it = real.intent;

    // ---- góc lệch giữa hướng nhìn của Seeker và mình
    let offAngle = Math.PI;
    let seekerYaw = 0;
    let seekerDist = Infinity;
    if (sense) {
      const dx = real.x - sense.eyeX;
      const dy = real.chestY - sense.eyeY;
      const dz = real.z - sense.eyeZ;
      const len = Math.hypot(dx, dy, dz) || 1;
      offAngle = Math.acos(clamp((dx * sense.dirX + dy * sense.dirY + dz * sense.dirZ) / len, -1, 1));
      seekerYaw = Math.atan2(-dx, -dz);
      seekerDist = Math.hypot(dx, dz);
    }
    const aimedAway = !sense || (sense.scoped ? offAngle > sense.halfFov * 1.25 + K.relocateUnseenAngle : r.chance(0.35));

    // ---- sơ hở của người thật: Seeker lại gần thì hay liếc theo
    this.glanceTimer -= dt * (seekerDist < K.watchRadius ? 2.6 : 1);
    if (this.glanceTimer <= 0 && sense) {
      this.glanceHold = r.range(0.9, 1.6);
      this.glanceTimer = r.range(K.glanceInterval[0], K.glanceInterval[1]) / Math.max(0.4, this.tell);
    }
    if (this.glanceHold > 0) {
      this.glanceHold -= dt;
      real.lookYaw = clamp(wrapAngle(seekerYaw - real.ctrl.yaw), -1.25, 1.25);
    } else {
      real.lookYaw = 0;
    }
    if (this.nervousCd > 0) this.nervousCd -= dt;
    if (hunting && real.watched > 1.5 && this.nervousCd <= 0) {
      if (r.chance(K.nervousChance * this.tell)) {
        this.nervousHold = 1.4;
        this.ctx.vfx.sweat(real.x, real.headY + 0.25, real.z);
        this.nervousCd = r.range(K.nervousCooldown[0], K.nervousCooldown[1]);
      } else {
        this.nervousCd = 2.2;
      }
    }
    if (this.nervousHold > 0) this.nervousHold -= dt;
    real.nervous = this.nervousHold > 0 ? 1 : 0;

    if (this.flinchDelay >= 0) {
      this.flinchDelay -= dt;
      if (this.flinchDelay < 0) real.anim.playFlinch(1);
    }
    if (this.distractTimer >= 0) {
      this.distractTimer -= dt;
      if (this.distractTimer < 0) {
        const slot = r.pick(this.team.clones.slots.filter((s) => s.state === "active" && s.char));
        if (slot?.char) {
          const p = this.ctx.map.nav.randomReachable(r, { x: slot.char.x, z: slot.char.z, r: 15, minR: 8 });
          if (p) this.team.clones.ghostRun(slot.index, p.x, p.z);
        }
      }
    }
    if (this.panicTimer >= 0) {
      this.panicTimer -= dt;
      if (this.panicTimer < 0 && this.state !== "move") this.relocate(true);
    }

    // ---- di chuyển
    switch (this.state) {
      case "hide": {
        it.x = it.z = 0;
        it.run = false;
        it.crouch = false;
        if (!hunting) break;
        this.relocateTimer -= dt;
        if (this.relocateTimer <= 0) {
          this.relocateTimer = r.range(K.relocateInterval[0], K.relocateInterval[1]);
          // Chỉ dám đổi chỗ khi Seeker đang nhìn đi nơi khác và ở đủ xa (hoặc bị che khuất).
          const c = this.ctx.map.colliders;
          const hidden = !sense || seekerDist > K.relocateSafeDistance || !c.lineOfSight(sense.eyeX, sense.eyeY, sense.eyeZ, real.x, real.chestY, real.z);
          if (aimedAway && hidden && r.chance(K.relocateChance)) this.relocate(false);
          else this.relocateTimer *= 0.35;
        }
        break;
      }
      case "move": {
        if (this.follow(dt)) {
          this.state = "hide";
          if (this.target) {
            real.ctrl.faceYaw = this.target.facing;
            this.ctx.camo.activate(real, this.target.surface);
            real.camo.amount = Math.min(real.camo.amount, 0.35);
            const pose = r.pick(AI_POSES);
            real.setPose(pose);
          }
          this.target = null;
        }
        break;
      }
    }
  }
}
