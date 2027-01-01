import * as THREE from "three";
import { BALANCE } from "../config/balance";
import type { Character } from "../character/Character";
import type { CameraManager } from "../core/CameraManager";
import type { InputManager } from "../core/InputManager";
import { clamp, damp, dist2, noise1 } from "../core/math";
import type { SeekerView, Settings, TowerDef } from "../core/types";
import type { SeekerHud } from "../core/UIManager";
import type { MatchContext, SeekerSense } from "./context";
import { SniperSystem } from "./SniperSystem";

const S = BALANCE.sniper;
const K = BALANCE.seeker;
export const SEEKER_EYE = 1.32;
const LOOK = 0.0021;

const _dir = new THREE.Vector3();
const _look = new THREE.Vector3();
const _off = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);

export type PlayerShot = (origin: THREE.Vector3, dir: THREE.Vector3, muzzle: THREE.Vector3) => void;

/**
 * Seeker của người chơi. Đi bộ tự do khắp bản đồ để lùng sục, bật / tắt ống ngắm tuỳ ý
 * (tắt: nhìn qua vai, đi nhanh; bật: zoom x2–x12, đi chậm, nín thở được). Có thể leo lên các
 * đài quan sát để nhìn bao quát rồi nhảy xuống đi tiếp. Đạn có hạn.
 */
export class SeekerController {
  readonly sniper: SniperSystem;
  /** Đài quan sát đang đứng; -1 = đang đi bộ dưới đất. */
  towerIndex = -1;
  yaw = 0;
  pitch = -0.08;
  zoomIndex = 0;
  view: SeekerView = "shoulder";
  /** Nhân vật đang nằm dưới tâm ngắm. */
  hover: Character | null = null;
  hoverDist = 0;
  focus = 0;
  breath = 1;
  holding = false;
  /** Trong chế độ luyện tập: còn bao lâu nữa mới dùng lại được gợi ý. */
  hintCooldown = 0;
  readonly eye = new THREE.Vector3();

  private sightFor: Character | null = null;
  private sightBlocked = false;
  private sightTimer = 0;
  private zoom: number = S.zoomLevels[0];
  private switchCooldown = 0;
  private switching = 0;
  private recoil = 0;
  private kick = 0;
  private time = 0;
  private swayX = 0;
  private swayY = 0;
  private ovX = 0;
  private ovZ = 0;
  private ovYaw = 0;
  /** Khoảng lùi thực tế của máy quay qua vai (sau khi tránh tường). */
  private back: number = K.shoulderBack;
  private groundX = 0;
  private groundZ = 0;
  private readonly muzzle = new THREE.Vector3();
  private readonly aimDir = new THREE.Vector3(0, 0, 1);
  private exhausted = false;

  constructor(
    private ctx: MatchContext,
    private towers: TowerDef[],
    readonly avatar: Character,
    private input: InputManager,
    private cam: CameraManager,
    private settings: () => Settings,
    totalAmmo: number,
    private onFire: PlayerShot,
  ) {
    this.sniper = new SniperSystem(totalAmmo);
    this.view = ctx.mode.seekerViews[0];
    this.yaw = avatar.ctrl.yaw;
    this.groundX = avatar.x;
    this.groundZ = avatar.z;
    avatar.frozen = false;
    this.syncEye();
  }

  get perched() {
    return this.towerIndex >= 0;
  }

  private syncEye() {
    const av = this.avatar;
    this.eye.set(av.x, av.y + SEEKER_EYE, av.z);
  }

  /** Leo lên một đài quan sát (dịch chuyển tức thời, có thời gian chờ). */
  private climb(index: number) {
    const t = this.towers[index];
    const av = this.avatar;
    if (!t) return;
    if (!this.perched) {
      this.groundX = av.x;
      this.groundZ = av.z;
    }
    this.towerIndex = index;
    this.yaw = Math.atan2(-t.x, -t.z);
    this.pitch = Math.atan2(-(t.y + SEEKER_EYE), Math.max(8, Math.hypot(t.x, t.z)));
    av.intent.x = av.intent.z = 0;
    av.place(t.x, t.z, this.yaw, t.y);
    av.frozen = true;
    if (this.view === "overview") this.view = this.ctx.mode.seekerViews[0];
    this.afterMove(`Lên ${t.name}`);
  }

  /** Nhảy xuống đất: cạnh chân đài nếu tới được, không thì về chỗ đã leo lên. */
  private descend() {
    const t = this.towers[this.towerIndex];
    if (!t) return;
    const p = this.landing(t) ?? { x: this.groundX, z: this.groundZ };
    const av = this.avatar;
    this.towerIndex = -1;
    this.pitch = -0.08;
    av.place(p.x, p.z, this.yaw, 0);
    av.frozen = false;
    this.afterMove("Xuống đất");
  }

  private afterMove(text: string) {
    this.syncEye();
    this.hover = null;
    this.focus = 0;
    this.switching = K.towerSwitchTime;
    this.switchCooldown = K.towerSwitchCooldown;
    this.cam.setDirect(K.towerSwitchTime);
    this.ctx.audio.play("whoosh");
    this.ctx.toast(text, "info");
  }

  private landing(t: TowerDef) {
    const nav = this.ctx.map.nav;
    for (let r = 1.5; r <= 18; r += 1.5) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + r;
        const x = t.x + Math.sin(a) * r;
        const z = t.z + Math.cos(a) * r;
        if (nav.isReachable(x, z)) return { x, z };
      }
    }
    return null;
  }

  private nearestTower() {
    let best = -1;
    let bestD = Infinity;
    this.towers.forEach((t, i) => {
      const d = dist2(t.x, t.z, this.avatar.x, this.avatar.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** Bắt đầu điều khiển camera (gọi khi vào trận). */
  attach(blend: number) {
    this.writeCamera(0);
    this.cam.setDirect(blend);
  }

  get sense(): SeekerSense {
    return {
      eyeX: this.eye.x,
      eyeY: this.eye.y,
      eyeZ: this.eye.z,
      dirX: this.aimDir.x,
      dirY: this.aimDir.y,
      dirZ: this.aimDir.z,
      scoped: this.view !== "overview",
      halfFov: (THREE.MathUtils.degToRad(this.cam.dFov) / 2) * 1.25,
    };
  }

  private cycleView() {
    const views = this.ctx.mode.seekerViews;
    this.setView(views[(views.indexOf(this.view) + 1) % views.length]);
  }

  private setView(v: SeekerView) {
    if (v === this.view || !this.ctx.mode.seekerViews.includes(v)) return;
    this.view = v;
    if (v === "overview") {
      this.ovX = this.eye.x;
      this.ovZ = this.eye.z;
      this.ovYaw = this.yaw;
    }
    this.cam.setDirect(v === "overview" ? 0.55 : 0.28);
    this.ctx.audio.play("zoom", { pitch: v === "scope" ? 1.2 : 0.85 });
  }

  update(dt: number, canFire: boolean, active: boolean) {
    const { input, cam, ctx } = this;
    const s = this.settings();
    const av = this.avatar;
    const it = av.intent;
    this.time += dt;
    if (this.switchCooldown > 0) this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    if (this.switching > 0) this.switching = Math.max(0, this.switching - dt);
    if (this.hintCooldown > 0) this.hintCooldown = Math.max(0, this.hintCooldown - dt);
    this.kick = damp(this.kick, 0, 7, dt);
    this.recoil = damp(this.recoil, 0, 6, dt);

    const ev = this.sniper.update(dt);
    if (ev === "reloaded") ctx.audio.play("reloadDone");

    it.x = it.z = 0;
    it.run = false;
    it.jump = false;
    it.crouch = false;

    if (active) {
      const scoped = this.view === "scope";
      const shift = input.down("ShiftLeft") || input.down("ShiftRight");
      const f = input.axis("KeyS", "KeyW");
      const r = input.axis("KeyA", "KeyD");

      // ---- xoay hướng ngắm
      const zoomK = scoped ? 1 / this.zoom : 0.6;
      const sens = LOOK * s.sensitivity * zoomK * 1.9;
      if (this.view === "overview") {
        // Camera trên cao: chuột và WASD kéo điểm nhìn trượt trên bản đồ.
        const { hx, hz } = ctx.map.def;
        const fx = Math.sin(this.ovYaw);
        const fz = Math.cos(this.ovYaw);
        const pan = 0.05 * s.sensitivity;
        const mr = input.lookX * pan + (r + input.axis("ArrowLeft", "ArrowRight")) * 26 * dt;
        const mf = -input.lookY * pan * (s.invertY ? -1 : 1) + (f + input.axis("ArrowDown", "ArrowUp")) * 26 * dt;
        this.ovX = clamp(this.ovX + fx * mf - fz * mr, -hx, hx);
        this.ovZ = clamp(this.ovZ + fz * mf + fx * mr, -hz, hz);
      } else {
        this.yaw -= input.lookX * sens + input.axis("ArrowLeft", "ArrowRight") * 1.6 * dt * zoomK;
        this.pitch -= input.lookY * sens * (s.invertY ? -1 : 1) - input.axis("ArrowDown", "ArrowUp") * 1.1 * dt * zoomK;
        this.pitch = clamp(this.pitch, K.pitchMin, this.perched ? 0.3 : K.pitchMax);

        // ---- đi bộ theo hướng đang nhìn
        if (!this.perched) {
          const fx = Math.sin(this.yaw);
          const fz = Math.cos(this.yaw);
          const k = scoped ? K.scopedMove : 1;
          it.x = (fx * f - fz * r) * k;
          it.z = (fz * f + fx * r) * k;
          it.run = shift && !scoped;
          it.jump = !scoped && input.hit("Space");
        }
      }

      // ---- zoom
      if (scoped) {
        let step = 0;
        if (input.wheel) step = -input.wheel;
        if (input.hit("KeyE")) step = 1;
        if (input.hit("KeyQ")) step = -1;
        if (step) {
          const next = clamp(this.zoomIndex + Math.sign(step), 0, S.zoomLevels.length - 1);
          if (next !== this.zoomIndex) {
            this.zoomIndex = next;
            ctx.audio.play("zoom", { pitch: 0.9 + next * 0.12 });
          }
        }
      }

      // ---- bật / tắt ống ngắm, đổi góc nhìn
      if (input.hit("KeyV")) this.cycleView();
      if (input.mouseHit(2)) this.setView(scoped ? "shoulder" : "scope");

      // ---- đài quan sát
      let want = -2;
      if (input.hit("Digit1")) want = 0;
      if (input.hit("Digit2")) want = 1;
      if (input.hit("Digit3")) want = 2;
      if (input.hit("KeyT")) want = this.perched ? -1 : this.nearestTower();
      if (want === this.towerIndex && want >= 0) want = -1;
      if (want >= -1 && want < this.towers.length && want !== this.towerIndex) {
        if (this.switchCooldown > 0 || !av.ctrl.grounded) ctx.audio.play("deny");
        else if (want < 0) this.descend();
        else this.climb(want);
      }

      // ---- nín thở
      if (this.breath <= 0) this.exhausted = true;
      if (this.exhausted && this.breath > 0.35) this.exhausted = false;
      this.holding = shift && scoped && !this.exhausted;
      this.breath = clamp(this.breath + (this.holding ? -dt / S.holdBreath : dt * S.breathRecover * 0.5), 0, 1);

      // ---- nạp đạn / bắn / đánh dấu
      if (input.hit("KeyR")) this.reload();
      if (input.mouseHit(0)) this.tryFire(canFire);
      if (input.hit("KeyF") && this.hover) {
        this.hover.mark = (this.hover.mark + 1) % 3;
        ctx.vfx.setMarker(this.hover, this.hover.mark);
        ctx.audio.play("mark");
      }
    } else {
      this.holding = false;
    }

    // ---- rung tay: mạnh hơn khi zoom sâu và khi vừa đi vừa ngắm
    const targetZoom = S.zoomLevels[this.zoomIndex];
    this.zoom = damp(this.zoom, targetZoom, S.zoomSmoothing, dt);
    const moving = 1 + av.ctrl.speed * K.moveSway;
    const swayAmp = this.view === "scope" ? S.sway * (4 + this.zoom * 1.6) * ctx.mode.swayScale * moving * (this.holding ? 0.12 : 1) : 0;
    this.swayX = damp(this.swayX, (noise1(this.time * 0.55, 3) + Math.sin(this.time * 0.9) * 0.5) * swayAmp, 8, dt);
    this.swayY = damp(this.swayY, (noise1(this.time * 0.5, 11) + Math.sin(this.time * 1.8) * 0.35) * swayAmp, 8, dt);

    this.syncEye();
    this.writeCamera(dt);
    this.updateHover(dt, active);

    // ---- thân Seeker quay theo hướng ngắm
    av.ctrl.aimYaw = this.yaw;
    if (this.perched) av.ctrl.yaw = this.yaw;
    av.aim = true;
    av.aimPitch = clamp(this.pitch, -0.9, 0.7);
    av.setVisible(this.view !== "scope" || cam.blending);
  }

  private writeCamera(dt: number) {
    const cam = this.cam;
    const yaw = this.yaw + this.swayX;
    const pitch = this.pitch + this.swayY + this.recoil;
    const cp = Math.cos(pitch);
    this.aimDir.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    const rx = -Math.cos(yaw);
    const rz = Math.sin(yaw);
    this.muzzle.copy(this.eye).addScaledVector(this.aimDir, 1.1);
    this.muzzle.x += rx * 0.16;
    this.muzzle.z += rz * 0.16;
    this.muzzle.y -= 0.14;

    if (this.view === "overview") {
      const fx = Math.sin(this.ovYaw);
      const fz = Math.cos(this.ovYaw);
      const h = K.overviewHeight;
      cam.dPos.set(this.ovX - fx * h * 0.55, h, this.ovZ - fz * h * 0.55);
      _look.set(this.ovX, 0, this.ovZ);
      _m.lookAt(cam.dPos, _look, _up);
      cam.dQuat.setFromRotationMatrix(_m);
      cam.dFov = damp(cam.dFov, 50, 8, dt || 1);
      cam.dNear = 0.25;
      return;
    }
    if (this.view === "shoulder") {
      // Tắt ống ngắm: máy quay lùi sau vai phải, tự thu lại khi vướng tường hoặc chạm đất.
      const want = K.shoulderBack;
      _off.copy(this.aimDir).multiplyScalar(-want);
      _off.x += rx * K.shoulderSide;
      _off.z += rz * K.shoulderSide;
      _off.y += 0.38;
      let k = 1;
      const floor = this.avatar.y + 0.35 - this.eye.y;
      if (_off.y < floor) k = clamp(floor / _off.y, 0.16, 1);
      const len = _off.length();
      _dir.copy(_off).multiplyScalar(1 / len);
      const hit = this.ctx.map.colliders.raycast(this.eye.x, this.eye.y, this.eye.z, _dir.x, _dir.y, _dir.z, len * k + 0.3);
      if (hit) k = Math.min(k, clamp((hit.t - 0.3) / len, 0.16, 1));
      const kk = dt ? damp(this.back / want, k, k < this.back / want ? 30 : 6, dt) : k;
      this.back = want * kk;
      cam.dPos.copy(this.eye).addScaledVector(_off, kk);
      cam.dFov = damp(cam.dFov, S.shoulderFov + 12, 8, dt || 1);
      cam.dNear = 0.25;
    } else {
      cam.dPos.copy(this.eye);
      cam.dNear = this.perched ? K.scopeNear : 0.25;
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(S.baseFov) / 2) / this.zoom));
      cam.dFov = dt ? damp(cam.dFov, fov, 14, dt) : fov;
    }
    _look.copy(cam.dPos).add(this.aimDir);
    _m.lookAt(cam.dPos, _look, _up);
    cam.dQuat.setFromRotationMatrix(_m);
  }

  /**
   * Đoạn đầu của tia ngắm được bỏ qua: chính thân Seeker (khi nhìn qua vai) và phần lan can,
   * sàn đài quan sát ngay quanh mình (khi đứng trên đài).
   */
  private get aimSkip() {
    const own = this.view === "shoulder" ? this.back + 0.5 : 0.3;
    return this.perched ? own + K.scopeNear - 0.3 : own;
  }

  /** Tia ngắm thực tế: từ camera qua tâm màn hình, đúng với thứ người chơi đang thấy. */
  private aimRay(origin: THREE.Vector3, dir: THREE.Vector3) {
    this.cam.forward(dir).normalize();
    origin.copy(this.cam.camera.position).addScaledVector(dir, this.aimSkip);
  }

  private updateHover(dt: number, active: boolean) {
    const bodies = this.ctx.bodies();
    let best: Character | null = null;
    let bestT = Infinity;
    if (active && this.view !== "overview" && !this.cam.blending) {
      const o = _look;
      this.aimRay(o, _dir);
      for (const b of bodies) {
        if (!b.targetable) continue;
        const t = b.hitTest(o.x, o.y, o.z, _dir.x, _dir.y, _dir.z, S.hitInflate);
        if (t > 0 && t < bestT) {
          bestT = t;
          best = b;
        }
      }
      // Nguỵ trang càng khéo thì càng phải lại gần mới nhận ra đó là một thân người.
      if (best && bestT + this.aimSkip > K.highlightNear + (K.highlightFar - K.highlightNear) * this.ctx.camo.visibility(best)) best = null;
      if (best) {
        // Khung nhận diện chỉ hiện khi phát bắn thật sự tới được mục tiêu: dò đúng lưới hiển thị
        // như đường đạn (tán cây, mái hiên, lan can đều che), 10 lần/giây là đủ.
        this.sightTimer -= dt;
        if (best !== this.sightFor || this.sightTimer <= 0) {
          this.sightFor = best;
          this.sightTimer = 0.1;
          this.sightBlocked = this.ctx.sightDistance(o, _dir, bestT) < bestT;
        }
        if (this.sightBlocked) best = null;
      } else {
        this.sightFor = null;
      }
    }
    if (best !== this.hover) this.focus = 0;
    this.hover = best;
    this.hoverDist = best ? bestT + this.aimSkip : 0;
    if (best) this.focus = Math.min(1, this.focus + dt / K.focusTime);
    for (const b of bodies) {
      if (b === best) b.watched += dt;
      else if (b.watched > 0) b.watched = Math.max(0, b.watched - dt * 1.5);
    }
  }

  private reload() {
    if (this.sniper.startReload()) {
      this.avatar.anim.playReload(S.reloadTime);
      this.ctx.audio.play("reload");
    }
  }

  private tryFire(canFire: boolean) {
    const { ctx, sniper } = this;
    if (this.view === "overview") {
      ctx.toast("Không thể bắn từ camera trên cao · nhấn V để quay lại", "warn");
      ctx.audio.play("deny");
      return;
    }
    if (this.view !== "scope" && !ctx.mode.hipFire) {
      ctx.toast("Chế độ này chỉ bắn được qua ống ngắm · chuột phải để bật", "warn");
      ctx.audio.play("deny");
      return;
    }
    if (this.switching > 0 || this.cam.blending) return;
    if (!canFire) {
      ctx.toast("Chưa được bắn: đang trong pha quan sát", "warn");
      ctx.audio.play("deny");
      return;
    }
    if (!sniper.canFire) {
      if (sniper.mag === 0 && !sniper.isReloading) {
        ctx.audio.play("dryFire");
        if (sniper.reserve > 0) this.reload();
      }
      return;
    }
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.aimRay(origin, dir);
    sniper.fire();
    this.recoil += S.recoil * (this.view === "scope" ? 1 + 2.2 / this.zoom : 1.4);
    this.kick = 1;
    this.cam.shake(0.35);
    this.avatar.anim.playRecoil();
    ctx.audio.play("shot");
    this.onFire(origin, dir, this.muzzle.clone());
    if (sniper.mag === 0 && sniper.reserve > 0) this.reload();
  }

  hud(blind: boolean, canFire: boolean): SeekerHud {
    const sn = this.sniper;
    return {
      mag: sn.mag,
      magSize: sn.magSize,
      reserve: sn.reserve,
      reload: sn.isReloading ? sn.reloadProgress : -1,
      ready: sn.cooldown > 0 ? 1 - clamp(sn.cooldown / sn.fireCooldown, 0, 1) : 1,
      zoom: S.zoomLevels[this.zoomIndex],
      zoomLevels: S.zoomLevels,
      view: this.view,
      views: this.ctx.mode.seekerViews,
      towerIndex: this.towerIndex,
      towers: this.towers.map((t) => t.name),
      switchCooldown: this.switchCooldown,
      hipFire: this.ctx.mode.hipFire,
      breath: this.breath,
      holding: this.holding,
      hover: this.hover ? { dist: this.hoverDist, focus: this.focus, mark: this.hover.mark } : null,
      highlight: this.ctx.mode.highlight,
      captured: 0,
      clonesPopped: 0,
      blind,
      canFire,
      kick: this.kick,
    };
  }
}
