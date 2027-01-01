import * as THREE from "three";
import { BALANCE } from "../config/balance";
import type { Character } from "../character/Character";
import { clamp, damp, dist2, wrapAngle } from "../core/math";
import type { Vec2 } from "../core/types";
import type { MatchContext, SeekerSense } from "../gameplay/context";
import { SniperSystem } from "../gameplay/SniperSystem";
import { geo } from "../world/kit";

const K = BALANCE.aiSeeker;
const EYE = 1.32;

interface Lock {
  target: Character;
  t: number;
  x: number;
  z: number;
  beep: number;
  /** Số nhịp đã nán lại vì tia ngắm chưa bám kịp mục tiêu. */
  holds: number;
}

export type AIShot = (target: Character | null, from: THREE.Vector3, to: THREE.Vector3) => void;

/**
 * Seeker máy (khi người chơi làm Hider). Nó đi tuần khắp bản đồ, dừng lại rà soát từng góc,
 * và không biết ai là người thật: mức nghi ngờ từng thân xác tăng theo thứ *nhìn thấy được* —
 * màu lệch nền, đang cử động, đứng lộ, ở gần. Đủ nghi thì khoá mục tiêu (có tia ngắm báo trước) rồi bắn.
 */
export class AISeeker {
  readonly sniper: SniperSystem;
  /** Điểm mà ống ngắm đang soi. */
  readonly aim = new THREE.Vector3();
  lock: Lock | null = null;
  /** Thân xác đang nằm trong vùng soi (để HUD báo "đang bị nhìn"). */
  gazing: Character | null = null;
  readonly eye = new THREE.Vector3();

  private gazeChar: Character | null = null;
  private gazeX = 0;
  private gazeZ = 0;
  private dwell = 0;
  private peripheral = 0;
  private state: "walk" | "scan" = "scan";
  private scanTimer = 1.2;
  private path: Vec2[] = [];
  private pathIndex = 0;
  private stuck = 0;
  private recent: Vec2[] = [];
  private inspected = new Map<number, number>();
  /** Những thân xác đã từng nhìn thấy (theo id): Seeker nhớ để quay lại soi. */
  private seen = new Set<number>();
  /** Lần gần nhất lại sát từng thân xác để soi. */
  private visited = new Map<number, number>();
  /** Thân xác đang được lại gần để soi kỹ. */
  private inspectTarget: Character | null = null;
  /** Vừa mất tầm nhìn đúng lúc định bắn: phải vòng sang góc khác soi lại thân xác này. */
  private reposition: Character | null = null;
  /** Tiến độ trận (0..1) ở khung hình gần nhất. */
  private pressure = 0;
  private los = new Map<number, { t: number; v: boolean }>();
  private time = 0;
  private readonly startAmmo: number;
  private laser: THREE.Mesh;
  private laserMat: THREE.MeshBasicMaterial;
  private ring: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private readonly tmp = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(
    private ctx: MatchContext,
    readonly avatar: Character,
    totalAmmo: number,
    private skill: number,
    private onFire: AIShot,
  ) {
    this.sniper = new SniperSystem(totalAmmo, BALANCE.sniper.magazine, K.shotCooldown, K.reloadTime);
    this.startAmmo = totalAmmo;
    this.laserMat = new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    this.laser = new THREE.Mesh(geo("cyl8"), this.laserMat);
    this.laser.frustumCulled = false;
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    this.ring = new THREE.Mesh(geo("torus"), this.ringMat);
    this.ring.frustumCulled = false;
    ctx.world.add(this.laser, this.ring);
    avatar.frozen = false;
    this.syncEye();
    const yaw = avatar.ctrl.yaw;
    this.gazeX = avatar.x + Math.sin(yaw) * 8;
    this.gazeZ = avatar.z + Math.cos(yaw) * 8;
    this.aim.set(this.gazeX, 0.5, this.gazeZ);
  }

  private syncEye() {
    const av = this.avatar;
    this.eye.set(av.x, av.y + EYE, av.z);
  }

  get sense(): SeekerSense {
    this.tmp.copy(this.aim).sub(this.eye).normalize();
    return {
      eyeX: this.eye.x,
      eyeY: this.eye.y,
      eyeZ: this.eye.z,
      dirX: this.tmp.x,
      dirY: this.tmp.y,
      dirZ: this.tmp.z,
      scoped: true,
      halfFov: 0.09,
    };
  }

  /** Người chơi vừa hoán đổi hai thân xác: mục tiêu đang khoá vẫn là *vị trí* cũ. */
  onSwap(a: Character, b: Character) {
    if (this.lock) {
      if (this.lock.target === a) this.lock.target = b;
      else if (this.lock.target === b) this.lock.target = a;
    }
    if (this.gazeChar === a) this.gazeChar = b;
    else if (this.gazeChar === b) this.gazeChar = a;
    if (this.inspectTarget === a) this.inspectTarget = b;
    else if (this.inspectTarget === b) this.inspectTarget = a;
    if (this.reposition === a) this.reposition = b;
    else if (this.reposition === b) this.reposition = a;
  }

  private distTo(ch: Character) {
    return dist2(ch.x, ch.z, this.eye.x, this.eye.z);
  }

  private canSee(ch: Character) {
    let e = this.los.get(ch.id);
    if (!e || this.time - e.t > 0.3) {
      const v = this.sees(ch);
      e = { t: this.time + (ch.id % 5) * 0.04, v };
      this.los.set(ch.id, e);
    }
    return e.v;
  }

  /** Thấy được đầu hoặc ngực là đủ để nhận ra (và bắn trúng) một thân xác. */
  private sees(ch: Character) {
    if (this.distTo(ch) > K.sightRange) return false;
    const c = this.ctx.map.colliders;
    const e = this.eye;
    return c.lineOfSight(e.x, e.y, e.z, ch.headX, ch.headY, ch.headZ) || c.lineOfSight(e.x, e.y, e.z, ch.x, ch.chestY, ch.z);
  }

  /** Độ gây chú ý của một thân xác, chỉ từ những gì quan sát được. */
  private notice(ch: Character) {
    if (!this.canSee(ch)) return 0;
    this.seen.add(ch.id);
    const d = this.distTo(ch);
    let n = this.ctx.camo.visibility(ch);
    // Sát sạt thì dáng người lộ ra dù có thu mình; chỉ có màu khớp cảnh vật mới cứu được.
    if (d < K.closeRadius) {
      const floor = K.closeNotice * (1 - K.closeCamo * clamp(ch.camo.quality, 0, 1));
      n = Math.max(n, floor * (1 - (d / K.closeRadius) * 0.5));
    }
    const sp = ch.ctrl.speed;
    if (!ch.ctrl.grounded) n *= K.runBoost;
    else if (sp > 4) n *= K.runBoost;
    else if (sp > 0.4) n *= K.moveBoost;
    return n * (K.farFactor + (K.nearFactor - K.farFactor) * (1 - clamp(d / K.sightRange, 0, 1)));
  }

  private pickGaze() {
    const r = this.ctx.rng;
    const bodies = this.ctx.bodies().filter((b) => b.targetable && this.canSee(b));
    let total = 0.7;
    const weights = bodies.map((b) => {
      const w = 0.1 + this.notice(b) * 1.2 + b.suspicion * 2.2;
      total += w;
      return w;
    });
    let roll = r.next() * total;
    this.gazeChar = null;
    for (let i = 0; i < bodies.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        this.gazeChar = bodies[i];
        break;
      }
    }
    if (this.gazeChar) {
      this.inspected.set(this.gazeChar.id, this.time);
    } else {
      // Không có gì đáng ngờ: đảo mắt quanh chỗ đang đứng như người thật rà soát.
      const a = this.avatar.ctrl.yaw + r.range(-1.5, 1.5);
      const d = r.range(5, 15);
      this.gazeX = this.eye.x + Math.sin(a) * d;
      this.gazeZ = this.eye.z + Math.cos(a) * d;
    }
    this.dwell = r.range(K.glanceDwell[0], K.glanceDwell[1]) * (this.gazeChar ? 1 : 0.55);
  }

  // ------------------------------------------------------------------ đi tuần

  /**
   * Chỗ đứng để soi (và bắn) một thân xác: cách chừng `inspectDistance`, đi tới được và nhìn rõ
   * ngực nó. Ưu tiên hướng đang đứng, không được thì vòng dần sang hai bên.
   */
  private vantage(b: Character, skipFront: boolean): Vec2 | null {
    const { map } = this.ctx;
    const av = this.avatar;
    const base = Math.atan2(av.x - b.x, av.z - b.z);
    const d = dist2(av.x, av.z, b.x, b.z);
    const dists = [Math.min(d, K.inspectDistance), K.inspectDistance * 0.7];
    for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
      if (skipFront && off === 0) continue;
      for (const r of dists) {
        if (r < 1.6) continue;
        const x = b.x + Math.sin(base + off) * r;
        const z = b.z + Math.cos(base + off) * r;
        if (!map.nav.isReachable(x, z)) continue;
        if (!map.colliders.lineOfSight(x, EYE, z, b.x, b.chestY, b.z)) continue;
        return { x, z };
      }
    }
    return null;
  }

  /** Chọn điểm tuần kế tiếp: thân xác đang ngờ, một chỗ nấp quen thuộc, hoặc một góc bất kỳ. */
  private pickDestination() {
    const { rng, map } = this.ctx;
    const av = this.avatar;
    const roll = rng.next();
    let goal: Vec2 | null = null;
    this.inspectTarget = null;
    const again = this.reposition;
    this.reposition = null;
    if (again && again.targetable) {
      goal = this.vantage(again, true);
      if (goal) this.inspectTarget = again;
    }
    const inspect = K.inspectChance[0] + (K.inspectChance[1] - K.inspectChance[0]) * this.pressure;
    if (!goal && roll < inspect) {
      // Lại gần thân xác đáng ngờ nhất từng thấy để soi cho rõ.
      let best: Character | null = null;
      let bestW = 0.1;
      for (const b of this.ctx.bodies()) {
        if (!b.targetable || !this.seen.has(b.id)) continue;
        const last = this.visited.get(b.id) ?? -99;
        if (this.time - last < K.revisitCooldown && b.suspicion < 0.6) continue;
        const w = b.suspicion * 2 + this.notice(b) * 0.6 + rng.range(0, 0.14);
        if (w > bestW) {
          bestW = w;
          best = b;
        }
      }
      if (best) {
        const dx = av.x - best.x;
        const dz = av.z - best.z;
        const d = Math.hypot(dx, dz) || 1;
        const stop = Math.min(d, K.inspectDistance);
        goal = this.vantage(best, false) ?? { x: best.x + (dx / d) * stop, z: best.z + (dz / d) * stop };
        this.inspectTarget = best;
      }
    }
    for (let i = 0; i < 10 && !goal; i++) {
      const spots = map.hideSpots;
      const p = roll < 0.75 && spots.length ? rng.pick(spots) : map.nav.randomReachable(rng);
      if (!p) continue;
      if (dist2(p.x, p.z, av.x, av.z) < 9) continue;
      if (i < 7 && this.recent.some((q) => dist2(q.x, q.z, p.x, p.z) < 12)) continue;
      goal = { x: p.x, z: p.z };
    }
    if (!goal) return false;
    // Điểm đích có thể nằm sát vật thể: lấy một ô đi được gần đó.
    const near = map.nav.isReachable(goal.x, goal.z) ? goal : map.nav.randomReachable(rng, { x: goal.x, z: goal.z, r: 3.5 });
    const path = near ? map.nav.findPath(av.x, av.z, near.x, near.z) : null;
    if (!near || !path || !path.length) return false;
    this.path = path;
    this.pathIndex = 0;
    this.stuck = 0;
    this.state = "walk";
    this.recent.push(near);
    if (this.recent.length > 4) this.recent.shift();
    return true;
  }

  /** Đi theo đường đã tìm. Trả về true khi tới nơi (hoặc kẹt). */
  private follow(dt: number) {
    const av = this.avatar;
    const it = av.intent;
    while (this.pathIndex < this.path.length) {
      const p = this.path[this.pathIndex];
      const dx = p.x - av.x;
      const dz = p.z - av.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        this.pathIndex++;
        continue;
      }
      it.x = dx / d;
      it.z = dz / d;
      this.stuck = av.ctrl.speed < 0.25 ? this.stuck + dt : 0;
      if (this.stuck > 1.2) break;
      return false;
    }
    it.x = it.z = 0;
    return true;
  }

  private stop() {
    const it = this.avatar.intent;
    it.x = it.z = 0;
    it.run = false;
  }

  /**
   * @param canShoot chỉ được bắn trong pha săn
   * @param pressure 0..1 tiến độ trận (càng cuối càng quyết liệt) + leo thang ở Survival
   */
  update(dt: number, canShoot: boolean, pressure: number) {
    this.time += dt;
    this.pressure = clamp(pressure, 0, 1);
    this.syncEye();
    const av = this.avatar;
    const rng = this.ctx.rng;
    const ev = this.sniper.update(dt);
    if (ev === "reloaded") this.ctx.audio.play("reloadDone", { x: this.eye.x, z: this.eye.z, volume: 0.6 });
    if (this.sniper.mag === 0 && this.sniper.reserve > 0 && !this.sniper.isReloading && this.sniper.cooldown <= 0) {
      this.sniper.startReload();
      av.anim.playReload(K.reloadTime);
      this.ctx.audio.play("reload", { x: this.eye.x, z: this.eye.z, volume: 0.7 });
    }

    const bodies = this.ctx.bodies();
    const rate = K.suspicionRate * this.skill * (1 + (K.desperation - 1) * clamp(pressure, 0, 1)) * Math.max(1, pressure);

    // ---- khoá mục tiêu & bắn
    if (this.lock) {
      const L = this.lock;
      const tg = L.target;
      this.stop();
      if (!tg.targetable) {
        this.lock = null;
      } else {
        // Tia ngắm bám theo mục tiêu nhưng có độ trễ: chạy/nhảy đúng lúc là né được.
        const dx = tg.x - L.x;
        const dz = tg.z - L.z;
        const d = Math.hypot(dx, dz);
        const stepLen = Math.min(d, K.lockTrackSpeed * this.skill * (1 + L.holds * 0.8) * dt);
        if (d > 1e-4) {
          L.x += (dx / d) * stepLen;
          L.z += (dz / d) * stepLen;
        }
        L.t -= dt;
        L.beep -= dt;
        if (L.beep <= 0) {
          this.ctx.audio.play("lockBeep", { x: tg.x, z: tg.z, volume: 0.9, pitch: 1 + (1 - L.t / K.lockTime) * 0.5 });
          L.beep = 0.08 + 0.3 * clamp(L.t / K.lockTime, 0, 1);
        }
        this.aim.set(L.x, tg.chestY, L.z);
        if (L.t <= 0) {
          // Tia ngắm chưa bám kịp (mục tiêu đang chạy/nhảy): AI giỏi sẽ nán thêm một nhịp thay vì bắn bừa.
          const off = dist2(tg.x, tg.z, L.x, L.z) > K.hitRadius || !tg.ctrl.grounded;
          if (!this.sees(tg)) {
            // Mất tầm nhìn đúng lúc bóp cò (mục tiêu lấp ló sau mép vật cản): không bắn bừa phí đạn,
            // vòng sang góc khác rồi soi lại.
            this.lock = null;
            this.reposition = tg;
            this.los.set(tg.id, { t: this.time, v: false });
            this.gazeChar = null;
            this.state = "scan";
            this.scanTimer = 0;
            this.dwell = 0;
          } else if (off && L.holds < K.lockHolds && rng.chance(Math.min(0.9, 0.6 * this.skill))) {
            L.holds++;
            L.t = 0.45;
          } else {
            this.fire(tg, L);
            this.lock = null;
          }
        }
      }
    } else {
      // ---- liếc thấy thứ gì đáng ngờ thì dừng lại nhìn
      this.dwell -= dt;
      this.peripheral -= dt;
      if (this.gazeChar && !this.gazeChar.targetable) this.dwell = 0;
      if (this.peripheral <= 0) {
        this.peripheral = 0.25;
        for (const b of bodies) {
          if (!b.targetable || b === this.gazeChar || !this.canSee(b)) continue;
          const moving = b.ctrl.speed > 0.6 || !b.ctrl.grounded;
          const fresh = this.time - (this.inspected.get(b.id) ?? -99) > K.inspectCooldown;
          if (!moving && !fresh) continue;
          const chance = moving ? 0.5 * this.skill : 0.16 * this.skill * this.notice(b) * (this.state === "walk" ? 1.6 : 1);
          if (rng.chance(chance)) {
            this.gazeChar = b;
            this.inspected.set(b.id, this.time);
            this.dwell = rng.range(1.2, 2.6);
            if (this.state === "walk") {
              // Đang đi thì khựng lại để nhìn cho kỹ, xong mới đi tiếp.
              this.state = "scan";
              this.scanTimer = this.dwell + 0.4;
            }
            break;
          }
        }
      }

      if (this.state === "walk") {
        if (this.follow(dt)) {
          this.state = "scan";
          this.scanTimer = rng.range(K.scanTime[0], K.scanTime[1]);
          this.dwell = 0;
          // Tới nơi: nhìn chằm chằm vào thứ định soi suốt lượt dừng này.
          const t = this.inspectTarget;
          if (t && t.targetable && this.canSee(t)) {
            this.gazeChar = t;
            this.dwell = this.scanTimer;
            this.visited.set(t.id, this.time);
            this.inspected.set(t.id, this.time);
          }
          this.inspectTarget = null;
        } else {
          // Vừa đi vừa đưa mắt về phía trước.
          const yaw = av.ctrl.yaw + Math.sin(this.time * 0.9) * 0.55;
          this.gazeChar = null;
          this.gazeX = this.eye.x + Math.sin(yaw) * 9;
          this.gazeZ = this.eye.z + Math.cos(yaw) * 9;
        }
      } else {
        this.stop();
        this.scanTimer -= dt;
        if (this.dwell <= 0) this.pickGaze();
        if (this.scanTimer <= 0) {
          if (this.pathIndex < this.path.length) this.state = "walk";
          else if (!this.pickDestination()) this.scanTimer = 1.5;
          this.stuck = 0;
        }
      }
      if (this.gazeChar) {
        this.gazeX = this.gazeChar.x;
        this.gazeZ = this.gazeChar.z;
      }
      const ax = this.gazeX - this.aim.x;
      const az = this.gazeZ - this.aim.z;
      const ad = Math.hypot(ax, az);
      const move = Math.min(ad, K.aimSpeed * dt * (0.35 + Math.min(1, ad / 8)));
      if (ad > 1e-4) {
        this.aim.x += (ax / ad) * move;
        this.aim.z += (az / ad) * move;
      }
      this.aim.y = damp(this.aim.y, 0.5, 6, dt);
    }

    this.gazing = null;
    // Đầu trận chỉ bắn khi chắc chắn; càng hết giờ càng dám bắn theo linh cảm.
    const threshold = 1 - (1 - K.gutShotThreshold) * Math.pow(clamp(pressure, 0, 1), 1.6);
    let hottest: Character | null = null;
    let near: number = K.gazeRadius;
    for (const b of bodies) {
      if (!b.targetable) continue;
      const d = dist2(b.x, b.z, this.aim.x, this.aim.z);
      const n = d < K.gazeRadius ? this.notice(b) : 0;
      if (n > 0) {
        b.suspicion = Math.min(1.2, b.suspicion + rate * n * (1 - (d / K.gazeRadius) * 0.5) * dt);
        if (d < near) {
          near = d;
          this.gazing = b;
        }
      } else {
        b.suspicion = Math.max(0, b.suspicion - K.suspicionDecay * dt);
      }
      if (b.suspicion >= threshold && (!hottest || b.suspicion > hottest.suspicion)) hottest = b;
    }
    // Giữ đạn: không xả hết băng ngay đầu trận, phần dự trữ cho phép tiêu dần theo thời gian.
    const keep = Math.floor(this.startAmmo * (1 - clamp(pressure, 0, 1)) * K.ammoReserve);
    const mayShoot = this.sniper.total > keep;
    if (!this.lock && hottest && hottest !== this.reposition && canShoot && mayShoot && this.sniper.canFire && this.canSee(hottest)) {
      this.lock = { target: hottest, t: K.lockTime / Math.sqrt(this.skill), x: this.aim.x, z: this.aim.z, beep: 0, holds: 0 };
      this.ctx.audio.play("alert", { x: hottest.x, z: hottest.z });
    }

    this.updateVisuals(dt);
  }

  private fire(tg: Character, L: Lock) {
    if (!this.sniper.fire()) return;
    const from = this.tmp.copy(this.aim).sub(this.eye).normalize().multiplyScalar(0.9).add(this.eye).clone();
    const miss = dist2(tg.x, tg.z, L.x, L.z) > K.hitRadius || !tg.ctrl.grounded || !this.sees(tg);
    const to = new THREE.Vector3(miss ? L.x : tg.x, miss ? 0.05 : tg.chestY, miss ? L.z : tg.z);
    this.avatar.anim.playRecoil();
    for (const b of this.ctx.bodies()) if (b !== tg) b.suspicion *= 0.8;
    if (miss) tg.suspicion = K.afterMissSuspicion;
    this.dwell = 1.6;
    this.state = "scan";
    this.scanTimer = Math.max(this.scanTimer, 2.2);
    this.gazeChar = miss ? tg : null;
    this.onFire(miss ? null : tg, from, to);
  }

  private updateVisuals(dt: number) {
    const av = this.avatar;
    const dx = this.aim.x - this.eye.x;
    const dz = this.aim.z - this.eye.z;
    const flat = Math.hypot(dx, dz);
    // Đứng yên thì cả người xoay theo hướng ngắm; đang đi thì thân theo hướng đi.
    const walking = Math.hypot(av.intent.x, av.intent.z) > 0.1;
    if (walking || flat < 0.6) {
      av.ctrl.aimYaw = null;
    } else {
      const cur = av.ctrl.aimYaw ?? av.ctrl.yaw;
      av.ctrl.aimYaw = cur + wrapAngle(Math.atan2(dx, dz) - cur) * Math.min(1, 7 * dt);
    }
    av.aim = true;
    av.aimPitch = clamp(Math.atan2(this.aim.y - this.eye.y, Math.max(0.5, flat)), -0.9, 0.5);

    this.tmp.copy(this.aim).sub(this.eye);
    const len = this.tmp.length();
    const locking = !!this.lock;
    const w = locking ? 0.07 + Math.sin(this.time * 30) * 0.015 : 0.035;
    this.laser.position.copy(this.eye).addScaledVector(this.tmp, 0.5);
    this.laser.quaternion.setFromUnitVectors(this.up, this.tmp.multiplyScalar(1 / (len || 1)));
    this.laser.scale.set(w, len, w);
    this.laserMat.opacity = locking ? 0.75 : 0.2;
    const k = locking ? clamp((this.lock as Lock).t / K.lockTime, 0, 1) : 1;
    const rs = locking ? 1.1 + k * 2.4 : K.gazeRadius * 1.7 + Math.sin(this.time * 2) * 0.3;
    this.ring.position.set(this.aim.x, locking ? 0.12 : 0.08, this.aim.z);
    this.ring.scale.set(rs, locking ? 2.4 : 1.2, rs);
    this.ringMat.opacity = locking ? 0.95 : 0.28;
    this.ring.rotation.y += dt * (locking ? 5 : 0.6);
  }

  setVisible(v: boolean) {
    this.laser.visible = v;
    this.ring.visible = v;
  }

  dispose() {
    this.laser.removeFromParent();
    this.ring.removeFromParent();
    this.laserMat.dispose();
    this.ringMat.dispose();
  }
}
