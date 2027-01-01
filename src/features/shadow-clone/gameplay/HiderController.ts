import * as THREE from "three";
import { BALANCE } from "../config/balance";
import { getPose, nextPose, type PoseId } from "../config/poses";
import type { CameraManager } from "../core/CameraManager";
import type { InputManager } from "../core/InputManager";
import { clamp, dist2, hexCss } from "../core/math";
import { BRUSH_SIZES, type PaintTool, type Settings } from "../core/types";
import type { CloneHud, HiderHud, PaintAction, PaintHud, PlacingHud } from "../core/UIManager";
import { geo } from "../world/kit";
import type { Character } from "../character/Character";
import type { HiderTeam, MatchContext } from "./context";

const K = BALANCE.clones;
const LOOK = 0.0024;
const MAX_RECENT = 8;

const _ndc = new THREE.Vector2();
const _rest = new THREE.Vector3();

export interface HiderAbilities {
  camo: boolean;
  clones: boolean;
}

type HudBase = Omit<HiderHud, "suspicion" | "danger" | "lock" | "seekerDist" | "seekerAmmo" | "seekerActive">;

/**
 * Điều khiển Hider của người chơi: di chuyển theo hướng camera, chọn tư thế trốn, nguỵ trang
 * (tự động theo bề mặt hoặc tự tay vẽ bằng bảng màu) và đặt các phân thân đứng im.
 */
export class HiderController {
  /** Phân thân đang được chọn (-1 = không). */
  selected = -1;
  placing = false;
  /** Bảng vẽ nguỵ trang đang mở: chuột được thả tự do, nhân vật đứng yên. */
  painting = false;
  ghostCooldown = 0;
  swapCooldown = 0;
  swapCharges: number = K.swapCharges;
  /** Gọi khi người thật vừa đổi chỗ với phân thân. */
  onSwap: ((owner: Character, clone: Character) => void) | null = null;

  private check = { ok: false, reason: "" };
  private readonly aim = new THREE.Vector3();
  private hasAim = false;
  private prompt = "";
  private promptTimer = 0;

  // ---- bảng vẽ
  private tool: PaintTool = "brush";
  private color = 0x6cbd4e;
  private size = 1;
  private recent: number[] = [];
  private nearby: number[] = [];
  private stroking = false;
  /** Góc còn phải xoay nốt sau khi bấm nút xoay trên bảng vẽ. */
  private viewTurn = 0;
  private readonly lastRest = new THREE.Vector3();
  private hasLast = false;
  private savedDistance = 5.4;
  private raycaster = new THREE.Raycaster();

  private ghost: THREE.Group;
  private ghostMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;

  constructor(
    private ctx: MatchContext,
    readonly team: HiderTeam,
    private input: InputManager,
    private cam: CameraManager,
    private settings: () => Settings,
  ) {
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    this.ghost = new THREE.Group();
    const body = new THREE.Mesh(geo("capsule"), this.ghostMat);
    // Bóng mờ xem trước có dáng của hình nhân đứng thẳng: thân thuôn, đầu nhỏ.
    body.scale.set(0.5, 0.9, 0.34);
    body.position.y = 0.45;
    const head = new THREE.Mesh(geo("sphere"), this.ghostMat);
    head.scale.setScalar(0.31);
    head.position.y = 1.05;
    const ring = new THREE.Mesh(geo("torus"), this.ringMat);
    ring.scale.set(1.25, 1.6, 1.25);
    ring.position.y = 0.06;
    const nose = new THREE.Mesh(geo("cone"), this.ringMat);
    nose.scale.set(0.22, 0.34, 0.22);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.06, 0.82);
    this.ghost.add(body, head, ring, nose);
    this.ghost.visible = false;
    this.ghost.traverse((m) => {
      m.frustumCulled = false;
      m.renderOrder = 4;
    });
    ctx.world.add(this.ghost);
    // Màu khởi đầu của cọ: màu nền ngay dưới chân, để nét đầu tiên đã có ích.
    this.color = ctx.map.ground.surfaceAt(team.real.x, team.real.z).a;
  }

  private get real() {
    return this.team.real;
  }

  /** Chuột đang được thả tự do cho giao diện (không khoá, không tạm dừng khi mất khoá). */
  get freeCursor() {
    return this.painting;
  }

  private cancelPlacing() {
    this.placing = false;
  }

  private select(index: number, can: HiderAbilities) {
    const clones = this.team.clones;
    const slot = clones.slots[index];
    if (!slot) return;
    if (!can.clones) {
      this.ctx.toast("Chưa tới pha triển khai phân thân", "warn");
      this.ctx.audio.play("deny");
      return;
    }
    if (slot.state === "destroyed") {
      this.ctx.toast(`Phân thân ${index + 1} đã bị bắn vỡ`, "bad");
      this.ctx.audio.play("deny");
      return;
    }
    if (this.placing && this.selected === index) {
      this.cancelPlacing();
      return;
    }
    this.selected = index;
    this.placing = true;
    this.ctx.audio.play("uiClick");
  }

  /** Tìm phân thân gần tâm ngắm nhất (để hoán đổi / chạy ma mà không cần chọn trước). */
  private pickSlot() {
    const clones = this.team.clones;
    const sel = clones.slots[this.selected];
    if (sel && sel.state === "active" && sel.char) return sel;
    let best = null;
    let bestD = Infinity;
    for (const s of clones.slots) {
      if (s.state !== "active" || !s.char) continue;
      const d = this.hasAim ? dist2(s.char.x, s.char.z, this.aim.x, this.aim.z) : dist2(s.char.x, s.char.z, this.real.x, this.real.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  private validateAim(ignore: Character | null) {
    const real = this.real;
    if (!this.hasAim) return { ok: false, reason: "Hãy nhìn xuống mặt đất" };
    if (dist2(real.x, real.z, this.aim.x, this.aim.z) > K.placeRange) return { ok: false, reason: "Quá xa" };
    return this.team.clones.validate(this.aim.x, this.aim.z, ignore);
  }

  update(dt: number, can: HiderAbilities, active: boolean) {
    const { input, cam } = this;
    const real = this.real;
    const it = real.intent;
    const s = this.settings();
    if (this.ghostCooldown > 0) this.ghostCooldown = Math.max(0, this.ghostCooldown - dt);
    if (this.swapCooldown > 0) this.swapCooldown = Math.max(0, this.swapCooldown - dt);

    if (!active || !real.targetable) {
      it.x = it.z = 0;
      it.jump = false;
      this.cancelPlacing();
      if (this.painting) this.closePaint(false);
      this.showPreview(false);
      return;
    }

    // ---- tư thế trốn
    if (input.hit("KeyZ")) {
      if (input.down("ControlLeft") || input.down("ControlRight") || input.down("MetaLeft") || input.down("MetaRight")) this.undoPaint();
      else this.setPose(nextPose(real.pose, input.down("ShiftLeft") || input.down("ShiftRight") ? -1 : 1));
    }
    if (input.hit("KeyB")) {
      if (this.painting) this.closePaint(true);
      else this.openPaint(can);
    }

    if (this.painting) {
      this.updatePaint(dt, s);
      this.showPreview(false);
      return;
    }

    // ---- camera
    const sens = LOOK * s.sensitivity;
    cam.fYaw -= input.lookX * sens + input.axis("ArrowLeft", "ArrowRight") * 2.2 * dt;
    cam.fPitch = clamp(cam.fPitch + (input.lookY * sens + input.axis("ArrowUp", "ArrowDown") * 1.4 * dt) * (s.invertY ? -1 : 1), -0.3, 1.25);
    if (input.wheel) cam.fDistance = clamp(cam.fDistance + input.wheel * 0.6, 3, 8.5);

    // ---- di chuyển theo hướng camera
    const f = input.axis("KeyS", "KeyW");
    const r = input.axis("KeyA", "KeyD");
    const fx = Math.sin(cam.fYaw);
    const fz = Math.cos(cam.fYaw);
    let mx = fx * f - fz * r;
    let mz = fz * f + fx * r;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    it.x = mx;
    it.z = mz;
    it.run = input.down("ShiftLeft") || input.down("ShiftRight");
    it.crouch = false;
    it.jump = input.hit("Space");
    if (len > 0.1) real.ctrl.faceYaw = null;

    // ---- điểm ngắm trên mặt đất
    this.hasAim = !!cam.groundPoint(this.aim, 70);

    // ---- nguỵ trang
    this.promptTimer -= dt;
    if (this.promptTimer <= 0) {
      this.promptTimer = 0.15;
      this.prompt = this.camoPrompt(can);
    }
    if (input.hit("KeyE")) this.toggleCamo(can);

    // ---- phân thân
    if (input.hit("Digit1")) this.select(0, can);
    if (input.hit("Digit2")) this.select(1, can);
    if (input.hit("Digit3")) this.select(2, can);
    if (input.hit("KeyX") && this.selected >= 0) {
      if (this.team.clones.recall(this.selected)) {
        this.ctx.toast(`Đã thu hồi phân thân ${this.selected + 1}`, "info");
        this.cancelPlacing();
      }
    }
    if (this.placing) this.updatePlacing();
    else this.showPreview(false);

    if (input.hit("KeyG")) this.ghostRun();
    if (input.hit("KeyF")) this.swap();
  }

  // ------------------------------------------------------------------ tư thế

  setPose(id: PoseId) {
    const real = this.real;
    if (!real.targetable || real.pose === id) return;
    real.setPose(id);
    // Giữ nguyên hướng mặt hiện tại để tư thế không tự xoay đi.
    real.ctrl.faceYaw = real.ctrl.yaw;
    this.ctx.audio.play("uiHover");
    if (!this.painting) this.ctx.toast(`Tư thế: ${getPose(id).name}`, "info");
  }

  // ------------------------------------------------------------------ bảng vẽ

  /** Lệnh từ giao diện bảng vẽ. */
  paintAction(a: PaintAction, can: HiderAbilities) {
    switch (a.kind) {
      case "open":
        this.openPaint(can);
        break;
      case "close":
        this.closePaint(true);
        break;
      case "color":
        this.setColor(a.hex);
        if (this.tool !== "brush") this.tool = "brush";
        break;
      case "tool":
        this.tool = a.tool;
        break;
      case "size":
        this.size = clamp(Math.round(a.size), 0, BRUSH_SIZES.length - 1);
        break;
      case "fill": {
        const paint = this.real.ensurePaint();
        paint.checkpoint();
        paint.fill(this.color);
        this.remember(this.color);
        this.ctx.audio.play("camoOn", { x: this.real.x, z: this.real.z });
        break;
      }
      case "clear": {
        const paint = this.real.paint;
        if (paint) {
          paint.checkpoint();
          paint.clear();
          this.ctx.audio.play("camoOff", { x: this.real.x, z: this.real.z });
        }
        break;
      }
      case "undo":
        this.undoPaint();
        break;
      case "turn":
        if (this.painting && !this.stroking) this.viewTurn = clamp(this.viewTurn + a.angle, -Math.PI * 2, Math.PI * 2);
        break;
    }
  }

  private undoPaint() {
    if (this.real.paint?.undoLast()) this.ctx.audio.play("uiBack");
    else this.ctx.audio.play("deny");
  }

  private setColor(hex: number) {
    this.color = hex & 0xffffff;
  }

  private remember(hex: number) {
    this.recent = [hex, ...this.recent.filter((c) => c !== hex)].slice(0, MAX_RECENT);
  }

  private openPaint(can: HiderAbilities) {
    const real = this.real;
    if (this.painting) return;
    if (!can.camo) {
      this.ctx.toast("Chưa tới pha nguỵ trang", "warn");
      this.ctx.audio.play("deny");
      return;
    }
    if (!real.ctrl.grounded) {
      this.ctx.audio.play("deny");
      return;
    }
    this.painting = true;
    this.stroking = false;
    this.viewTurn = 0;
    if (this.tool === "orbit") this.tool = "brush";
    this.cancelPlacing();
    // Gợi ý sẵn màu của vật thể gần nhất và nền đất dưới chân.
    const { colliders, ground } = this.ctx.map;
    const near = colliders.nearestSurface(real.x, real.z, BALANCE.camouflage.range * 1.8);
    const under = ground.surfaceAt(real.x, real.z);
    this.nearby = [...new Set([...(near ? [near.surface.a, near.surface.b] : []), under.a, under.b])];
    real.intent.x = real.intent.z = 0;
    real.intent.run = false;
    real.intent.jump = false;
    real.ctrl.faceYaw = real.ctrl.yaw;
    this.savedDistance = this.cam.fDistance;
    this.cam.fDistance = 3.1;
    this.cam.fCenter = true;
    // Xoay máy quay ra trước mặt nhân vật: chỗ cần vẽ nhất là mặt trước.
    this.cam.fYaw = real.ctrl.yaw + Math.PI;
    this.cam.fPitch = 0.18;
    this.input.exitLock();
    this.ctx.audio.play("uiClick");
  }

  private closePaint(relock: boolean) {
    if (!this.painting) return;
    this.painting = false;
    this.stroking = false;
    this.cam.fCenter = false;
    this.cam.fDistance = this.savedDistance;
    this.cam.fYaw = this.real.ctrl.yaw;
    this.cam.fPitch = 0.32;
    if (relock) {
      this.input.requestLock();
      this.ctx.audio.play("uiBack");
    }
    this.promptTimer = 0;
  }

  private cursorRay() {
    _ndc.set(this.input.cursorX, this.input.cursorY);
    this.raycaster.setFromCamera(_ndc, this.cam.camera);
    return this.raycaster.ray;
  }

  private updatePaint(dt: number, s: Settings) {
    const { input, cam } = this;
    const real = this.real;
    const it = real.intent;
    it.x = it.z = 0;
    it.run = false;
    it.jump = false;
    it.crouch = false;
    // Bảng vẽ cần con trỏ tự do: nếu chuột bị khoá lại (vừa thoát bảng tạm dừng) thì nhả ra.
    if (input.locked) input.exitLock();

    if (input.hit("Escape") || input.hit("Enter")) {
      this.closePaint(true);
      return;
    }
    if (input.hit("KeyI")) this.tool = this.tool === "pipette" ? "brush" : "pipette";
    if (input.hit("KeyR")) this.tool = this.tool === "orbit" ? "brush" : "orbit";
    if (input.hit("BracketLeft")) this.size = Math.max(0, this.size - 1);
    if (input.hit("BracketRight")) this.size = Math.min(BRUSH_SIZES.length - 1, this.size + 1);

    // ---- cọ vẽ: chuột trái (trừ khi đang cầm công cụ xoay)
    const orbitTool = this.tool === "orbit";
    const alt = input.down("AltLeft") || input.down("AltRight");
    // Nét vẽ bắt đầu ngay khi nhấn xuống (không đợi nhả như một lần bấm).
    if (input.mousePressed(0) && !orbitTool) {
      if (this.tool === "pipette" || alt) {
        this.pickColor();
        this.stroking = false;
      } else {
        real.ensurePaint().checkpoint();
        this.stroking = true;
        this.hasLast = false;
        if (this.tool === "brush") this.remember(this.color);
      }
    }
    // Vẽ trước rồi mới xét nhả nút: một cú chạm nhanh (nhấn và nhả trong cùng khung hình) vẫn để lại một chấm.
    if (this.stroking) this.stroke();
    if (!input.mouse(0)) this.stroking = false;

    // ---- góc nhìn: đứng yên tuyệt đối khi cọ đang chạy, để nét vẽ không bị trượt đi dưới tay.
    if (this.stroking) {
      this.viewTurn = 0;
      return;
    }
    // Kéo chuột phải, hoặc kéo chuột trái khi cầm công cụ xoay, để xoay quanh nhân vật.
    if (input.mouse(2) || (orbitTool && input.mouse(0))) {
      const sens = LOOK * s.sensitivity * 1.6;
      cam.fYaw -= input.lookX * sens;
      cam.fPitch = clamp(cam.fPitch + input.lookY * sens, -0.25, 1.3);
      this.viewTurn = 0;
    }
    // Nút xoay trên bảng vẽ: xoay dần tới góc mới cho dễ theo dõi.
    if (this.viewTurn !== 0) {
      const step = clamp(this.viewTurn, -5 * dt, 5 * dt);
      // Cùng chiều với phím mũi tên phải và với kéo chuột sang phải.
      cam.fYaw -= step;
      this.viewTurn = Math.abs(this.viewTurn - step) < 1e-4 ? 0 : this.viewTurn - step;
    }
    cam.fYaw -= input.axis("ArrowLeft", "ArrowRight") * 2 * dt;
    cam.fPitch = clamp(cam.fPitch + input.axis("ArrowDown", "ArrowUp") * 1.2 * dt, -0.25, 1.3);
    if (input.wheel) cam.fDistance = clamp(cam.fDistance + input.wheel * 0.35, 1.5, 6);
    // Q / E xoay người tại chỗ.
    const turn = input.axis("KeyE", "KeyQ");
    if (turn) real.ctrl.faceYaw = (real.ctrl.faceYaw ?? real.ctrl.yaw) + turn * 1.9 * dt;
  }

  /** Hút màu gốc của cảnh vật (hoặc của chính nhân vật) ngay dưới con trỏ. */
  private pickColor() {
    const ray = this.cursorRay();
    const hex = this.ctx.sampleColor(ray.origin, ray.direction);
    if (hex === null) {
      this.ctx.audio.play("deny");
      this.ctx.toast("Không lấy được màu ở đó", "warn");
      return;
    }
    this.setColor(hex);
    this.remember(hex);
    this.tool = "brush";
    this.ctx.audio.play("mark");
  }

  /** Một nhịp của nét cọ: dò con trỏ lên thân nhân vật rồi chấm màu tại đó. */
  private stroke() {
    const real = this.real;
    const model = real.model;
    this.cursorRay();
    this.raycaster.far = 40;
    const hits = this.raycaster.intersectObjects(model.paintMeshes, false);
    if (!hits.length) {
      this.hasLast = false;
      return;
    }
    const hit = hits[0];
    const joint = hit.object.userData.joint as THREE.Object3D | undefined;
    const rest = joint ? model.jointRest.get(joint) : undefined;
    if (!joint || !rest) return;
    _rest.copy(hit.point);
    joint.worldToLocal(_rest).applyMatrix4(rest);
    const paint = real.ensurePaint();
    const radius = BRUSH_SIZES[this.size];
    const hex = this.tool === "eraser" ? null : this.color;
    // Nối các chấm thành nét liền khi rê chuột nhanh (nhưng không nối qua bộ phận khác ở xa).
    const gap = this.hasLast ? this.lastRest.distanceTo(_rest) : 0;
    if (this.hasLast && gap < 0.4) {
      const steps = Math.min(12, Math.ceil(gap / (radius * 0.45)));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        paint.stamp(
          this.lastRest.x + (_rest.x - this.lastRest.x) * t,
          this.lastRest.y + (_rest.y - this.lastRest.y) * t,
          this.lastRest.z + (_rest.z - this.lastRest.z) * t,
          radius,
          hex,
        );
      }
    }
    paint.stamp(_rest.x, _rest.y, _rest.z, radius, hex);
    this.lastRest.copy(_rest);
    this.hasLast = true;
  }

  // ------------------------------------------------------------------ nguỵ trang tự động

  private camoPrompt(can: HiderAbilities) {
    if (!can.camo) return "";
    const real = this.real;
    const probe = this.ctx.camo.probe(real.x, real.z);
    const cur = real.camo;
    if (cur.active && cur.surface && cur.surface.a === probe.surface.a && cur.surface.b === probe.surface.b) return "Bỏ nguỵ trang";
    return `${cur.active ? "Đổi màu theo" : "Nguỵ trang nhanh theo"} ${probe.surface.label}`;
  }

  private toggleCamo(can: HiderAbilities) {
    const real = this.real;
    const { camo, audio, vfx } = this.ctx;
    if (!can.camo) {
      this.ctx.toast("Chưa tới pha nguỵ trang", "warn");
      audio.play("deny");
      return;
    }
    if (real.camo.cooldown > 0) {
      audio.play("deny");
      return;
    }
    const probe = camo.probe(real.x, real.z);
    const cur = real.camo;
    if (cur.active && cur.surface && cur.surface.a === probe.surface.a && cur.surface.b === probe.surface.b) {
      camo.deactivate(real);
      audio.play("camoOff", { x: real.x, z: real.z });
      return;
    }
    // Đổi sang màu khác: nhạt đi một nhịp rồi hoà lại, trông như da tắc kè đổi màu.
    if (cur.active) cur.amount = Math.min(cur.amount, 0.4);
    camo.activate(real, probe.surface);
    real.flash(0.55);
    vfx.camoShift(real.x, real.y + 0.7, real.z, probe.surface.a);
    audio.play("camoOn", { x: real.x, z: real.z });
    this.ctx.toast(`Nguỵ trang: ${probe.surface.label}`, "good");
    this.promptTimer = 0;
  }

  // ------------------------------------------------------------------ phân thân

  private updatePlacing() {
    const { input } = this;
    const clones = this.team.clones;
    const slot = clones.slots[this.selected];
    if (!slot || slot.state === "destroyed") {
      this.cancelPlacing();
      this.showPreview(false);
      return;
    }
    const check = this.validateAim(slot.char);
    if (check.ok && slot.state === "active" && slot.cooldown > 0) {
      check.ok = false;
      check.reason = `Chờ ${Math.ceil(slot.cooldown)}s để đặt lại`;
    }
    this.check = check;
    this.showPreview(true);

    if (input.mouseHit(2) || input.hit("Escape")) {
      this.cancelPlacing();
      this.ctx.audio.play("uiBack");
      return;
    }
    if (!input.mouseHit(0)) return;
    if (!check.ok) {
      this.ctx.audio.play("deny");
      this.ctx.toast(check.reason, "warn");
      return;
    }
    // Phân thân là bản sao của bạn ngay lúc này: cùng hướng mặt, cùng tư thế, cùng màu vẽ.
    const real = this.real;
    if (clones.place(this.selected, this.aim.x, this.aim.z, real.ctrl.yaw, { copyFrom: real, crouch: real.ctrl.crouching })) {
      this.ctx.toast(`Phân thân ${this.selected + 1} đứng im tại đó`, "good");
      this.cancelPlacing();
      // gợi ý chọn luôn phân thân kế tiếp còn rảnh
      const next = clones.slots.find((x) => x.state === "ready");
      this.selected = next ? next.index : this.selected;
    } else {
      this.ctx.audio.play("deny");
    }
  }

  private showPreview(show: boolean) {
    const ok = this.check.ok;
    this.ghost.visible = show && this.hasAim;
    if (!show) return;
    const color = ok ? 0x3ddc97 : 0xff5d6c;
    this.ghostMat.color.setHex(color);
    this.ringMat.color.setHex(color);
    this.ghost.position.set(this.aim.x, 0, this.aim.z);
    this.ghost.rotation.y = this.real.ctrl.yaw;
  }

  private ghostRun() {
    const { mode, audio } = this.ctx;
    if (!mode.ghostRun) return;
    const slot = this.pickSlot();
    if (!slot || !slot.char) {
      this.ctx.toast("Chưa có phân thân nào trên sân", "warn");
      audio.play("deny");
      return;
    }
    if (this.ghostCooldown > 0) {
      audio.play("deny");
      return;
    }
    if (!this.hasAim || dist2(slot.char.x, slot.char.z, this.aim.x, this.aim.z) > K.ghostRunRange || !this.team.clones.ghostRun(slot.index, this.aim.x, this.aim.z)) {
      this.ctx.toast("Phân thân không chạy tới đó được", "warn");
      audio.play("deny");
      return;
    }
    this.ghostCooldown = K.ghostRunCooldown;
    this.ctx.vfx.ring(this.aim.x, 0.08, this.aim.z, 0x8e6cff, 0.4, 2.2, 0.6);
    audio.play("whoosh", { x: slot.char.x, z: slot.char.z });
    this.ctx.toast(`Chạy Ma: phân thân ${slot.index + 1} lao đi đánh lạc hướng`, "good");
  }

  private swap() {
    const { mode, audio } = this.ctx;
    if (!mode.swap) return;
    if (this.swapCharges <= 0) {
      this.ctx.toast("Đã hết lượt Hoán Đổi", "warn");
      audio.play("deny");
      return;
    }
    if (this.swapCooldown > 0 || !this.real.ctrl.grounded) {
      audio.play("deny");
      return;
    }
    const slot = this.pickSlot();
    if (!slot) {
      this.ctx.toast("Chưa có phân thân nào để hoán đổi", "warn");
      audio.play("deny");
      return;
    }
    const real = this.real;
    const clone = this.team.clones.swapWithOwner(slot.index);
    if (!clone) return;
    this.swapCharges--;
    this.swapCooldown = K.swapCooldown;
    this.cancelPlacing();
    audio.play("swap");
    this.ctx.vfx.camoShift(real.x, real.y + 0.7, real.z, 0x8e6cff);
    this.ctx.vfx.camoShift(clone.x, clone.y + 0.7, clone.z, 0x8e6cff);
    this.cam.setFollow(real, this.ctx.map.colliders, this.cam.fYaw, 0.45);
    this.ctx.toast("Hoán Đổi! Bạn vừa đổi chỗ với phân thân", "good");
    this.onSwap?.(real, clone);
  }

  // ------------------------------------------------------------------ HUD

  hud(can: HiderAbilities): HudBase {
    const real = this.real;
    const cm = real.camo;
    const { mode } = this.ctx;
    const stats = real.paintStats;
    const clones: CloneHud[] = this.team.clones.slots.map((s) => ({
      index: s.index,
      state: s.state,
      cooldown: s.cooldown,
      selected: s.index === this.selected,
    }));
    const placing: PlacingHud | null = this.placing ? { index: this.selected, ok: this.check.ok, reason: this.check.reason } : null;
    const paint: PaintHud | null = this.painting
      ? { color: hexCss(this.color), tool: this.tool, size: this.size, recent: this.recent.map(hexCss), nearby: this.nearby.map(hexCss), canUndo: !!real.paint?.canUndo }
      : null;
    const painted = stats ? stats.coverage : 0;
    return {
      camoActive: cm.active,
      camoLabel: cm.active && cm.surface ? cm.surface.label : painted > 0.02 ? "Tự vẽ tay" : "Chưa nguỵ trang",
      camoA: cm.surface ? hexCss(cm.surface.a) : "#8892a6",
      camoB: cm.surface ? hexCss(cm.surface.b) : "#5b6478",
      camoQuality: clamp(cm.quality, 0, 1),
      camoPrompt: can.camo && !this.painting ? this.prompt : "",
      pose: real.pose,
      paint,
      painted,
      clones,
      placing,
      ghostRun: { enabled: mode.ghostRun, cooldown: this.ghostCooldown, max: K.ghostRunCooldown },
      swap: { enabled: mode.swap, cooldown: this.swapCooldown, max: K.swapCooldown, charges: this.swapCharges },
      crouching: real.ctrl.crouching,
    };
  }

  dispose() {
    this.ghost.removeFromParent();
    this.ghostMat.dispose();
    this.ringMat.dispose();
    this.cam.fCenter = false;
  }
}
