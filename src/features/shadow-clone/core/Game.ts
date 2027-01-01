import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Character, disposeCharacterShared } from "../character/Character";
import { disposeCharacterAssets } from "../character/CharacterModel";
import { getPreset } from "../config/characters";
import { CamouflageSystem } from "../gameplay/CamouflageSystem";
import { disposeKit } from "../world/kit";
import { MapManager } from "../world/MapManager";
import type { PoseId } from "../config/poses";
import { getMap, LOBBY, LOBBY_SPOTS } from "../world/maps";
import { AudioManager } from "./AudioManager";
import { CameraManager } from "./CameraManager";
import { GameModeManager } from "./GameModeManager";
import { InputManager } from "./InputManager";
import { MatchManager } from "./MatchManager";
import type { Settings } from "./types";
import type { Screen, Selection, UICommand, UIManager } from "./UIManager";
import { VFXManager } from "./VFXManager";

const TIPS = [
  "Phân thân đứng im như tượng: thứ gì vừa nhúc nhích chính là người thật.",
  "Các phân thân thở phập phồng cùng một nhịp. Người thật thì lệch nhịp.",
  "Hình nhân trắng đứng trên nền trắng cũng là nguỵ trang: chỗ nào hợp màu thì khỏi cần vẽ.",
  "Bóng của phân thân nhạt hơn và thỉnh thoảng chập chờn.",
  "Hider: nhấn B mở bảng màu, dùng ống hút lấy màu cảnh vật rồi tự tay vẽ lên mình.",
  "Hider: nhấn Z đổi tư thế. Cuộn tròn cạnh tảng đá, dang ngang bên hàng rào, nằm dài dưới bãi cỏ…",
  "Hình nhân giữ nguyên tư thế cả khi trượt đi: chọn dáng trước rồi lướt vào chỗ nấp.",
  "Phân thân chép y nguyên dáng và màu vẽ của bạn lúc được đặt xuống.",
  "Vẽ càng giống màu cảnh vật xung quanh, Seeker càng khó nhận ra.",
  "Hider thật hay ngoái đầu theo Seeker khi bị lại gần.",
  "Bị soi lâu, người thật sẽ run và toát mồ hôi.",
  "Seeker: tắt ống ngắm (chuột phải) để đi nhanh, bật lên khi cần soi kỹ.",
  "Seeker: lại gần mới thấy rõ. Nguỵ trang khéo thì phải đứng sát mới hiện khung nhận diện.",
  "Seeker: nhấn T để leo lên đài quan sát gần nhất nhìn bao quát.",
  "Hider: nhúc nhích khi Seeker đang nhìn là lộ ngay.",
];

const LOBBY_POSES: readonly PoseId[] = ["flex", "handsUp", "kneel"];

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface DebugApi {
  game: Game;
  state(): unknown;
  press(code: string | number): void;
  hold(code: string, on: boolean): void;
  look(dx: number, dy: number): void;
  /** Đặt con trỏ tại toạ độ chuẩn hoá (-1..1, y hướng lên). */
  point(x: number, y: number): void;
  /** Giữ / nhả một nút chuột. */
  button(button: number, on: boolean): void;
  seekerPlace(x: number, z: number, yaw?: number): boolean;
  aimAt(x: number, y: number, z: number): boolean;
  /** Tắt vòng lặp rAF để chỉ chạy bằng `step`. */
  manual(on: boolean): void;
  /** Chạy n khung hình với dt cố định; trả về thời gian CPU trung bình mỗi khung (ms). */
  step(frames?: number, dt?: number): number;
}

/**
 * Lớp gốc của game: dựng renderer, cảnh, các hệ thống dùng chung; chuyển giữa sảnh chờ,
 * xem trước bản đồ và trận đấu; chạy vòng lặp chính.
 */
export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: CameraManager;
  private input: InputManager;
  private audio = new AudioManager();
  private vfx: VFXManager;
  private maps: MapManager;
  private timer = new THREE.Timer();
  private envTex: THREE.Texture;
  private match: MatchManager | null = null;
  private lobbyChars: Character[] = [];
  private lobbyGroup = new THREE.Group();
  private stage: string | null = null;
  private time = 0;
  private disposed = false;
  private starting = false;
  private viewShift = 0;
  private shiftNow = 0;
  private fps = 60;
  /** Bật khi kiểm thử điều khiển vòng lặp bằng tay (debug API `step`). */
  private manual = false;
  private resizeObs: ResizeObserver;
  private width = 1;
  private height = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    readonly ui: UIManager,
  ) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTex;

    this.cam = new CameraManager(1);
    this.input = new InputManager(canvas);
    this.vfx = new VFXManager(this.scene);
    this.maps = new MapManager(this.scene, renderer, this.vfx);
    this.scene.add(this.lobbyGroup);

    this.input.onLockChange = (locked) => {
      ui.set({ locked });
      if (!locked && this.match && !this.match.finished && !this.match.freeCursor && ui.getState().screen === "match" && this.match.phase !== "result") this.pause();
    };
    ui.onCommand = (cmd) => this.command(cmd);
    ui.onScreen = (screen, prev) => this.onScreen(screen, prev);
    ui.onSelection = (sel, prev) => this.onSelection(sel, prev);
    ui.onSettings = (s) => this.applySettings(s);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas.parentElement ?? canvas);
    this.applySettings(ui.getState().settings);
    this.resize();

    this.showLobby("menu", true);
    this.timer.connect(document);
    renderer.setAnimationLoop(this.frame);
    ui.set({ ready: true });

    (window as unknown as { __shadowClone?: DebugApi }).__shadowClone = {
      game: this,
      state: () => this.debugState(),
      press: (code) => this.input.inject(code),
      hold: (code, on) => this.input.hold(code, on),
      look: (dx, dy) => this.input.nudge(dx, dy),
      point: (x, y) => this.input.point(x, y),
      button: (button, on) => this.input.holdButton(button, on),
      seekerPlace: (x, z, yaw) => this.match?.debugSeekerPlace(x, z, yaw) ?? false,
      aimAt: (x, y, z) => this.match?.debugAimAt(x, y, z) ?? false,
      manual: (on) => {
        this.manual = on;
      },
      step: (frames = 1, dt = 1 / 60) => this.step(frames, dt),
    };
  }

  // ------------------------------------------------------------------ thiết lập

  private resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.cam.resize(w / h);
    this.applyViewShift(true);
  }

  private applySettings(s: Settings) {
    this.audio.setVolumes(s.master, s.music, s.sfx);
    const cap = s.quality === "high" ? 1.75 : s.quality === "medium" ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.maps.applyQuality(s.quality);
  }

  /** Dịch khung hình sang ngang để nhân vật / bản đồ không bị bảng giao diện che. */
  private applyViewShift(force = false) {
    if (!force && Math.abs(this.shiftNow - this.viewShift) < 0.0005) return;
    const c = this.cam.camera;
    if (Math.abs(this.shiftNow) < 0.0005 && Math.abs(this.viewShift) < 0.0005) c.clearViewOffset();
    else c.setViewOffset(this.width, this.height, this.shiftNow * this.width, 0, this.width, this.height);
  }

  // ------------------------------------------------------------------ sảnh chờ & xem trước

  private clearLobbyChars() {
    for (const c of this.lobbyChars) c.dispose();
    this.lobbyChars.length = 0;
  }

  private buildLobbyChars() {
    this.clearLobbyChars();
    const map = this.maps.current;
    if (!map || this.stage !== "lobby") return;
    const sel = this.ui.getState().selection;
    const preset = getPreset(sel.presetId);
    const camo = new CamouflageSystem(map);
    const hero = new Character("real", 0, preset.name, sel.look, preset.personality, map.colliders, 40, 40, this.lobbyGroup);
    hero.frozen = true;
    hero.place(LOBBY_SPOTS.hero.x, LOBBY_SPOTS.hero.z, LOBBY_SPOTS.hero.yaw, LOBBY_SPOTS.hero.y);
    this.lobbyChars.push(hero);
    // Quanh bục là các hình nhân trắng (thân của Hider), mỗi cái một dáng: một cái còn trắng trơn,
    // số còn lại đang thử màu.
    LOBBY_SPOTS.clones.forEach((s, i) => {
      const c = new Character("clone", 0, preset.name, sel.look, preset.personality, map.colliders, 40, 40, this.lobbyGroup, "doll");
      c.frozen = true;
      c.place(s.x, s.z, s.yaw);
      c.setPose(LOBBY_POSES[i % LOBBY_POSES.length], true);
      c.sync = () => this.time;
      if (i > 0) camo.activate(c);
      this.lobbyChars.push(c);
    });
  }

  private showLobby(screen: Screen, instant = false) {
    if (this.stage !== "lobby") {
      this.endMatch();
      this.maps.load(LOBBY);
      this.stage = "lobby";
      this.buildLobbyChars();
      instant = true;
    }
    this.lobbyGroup.visible = true;
    if (screen === "character") {
      // Quay trọn vòng sát nhân vật (bên trong vòng phân thân) để xem được cả tóc lẫn ba lô.
      this.cam.setOrbit({ x: 0, y: 1.32, z: 0 }, 4.1, 0.35, 0.22, 40, instant ? 0 : 1.1, instant ? 0.4 : undefined);
      this.viewShift = 0.17;
    } else {
      this.cam.setOrbit({ x: 0, y: 1.25, z: 0 }, 12.5, 3.6, 0.22, 38, instant ? 0 : 1.2, 0.2, 0.42);
      this.viewShift = -0.15;
    }
    this.audio.music("menu");
  }

  private showMapPreview() {
    const id = this.ui.getState().selection.mapId;
    if (this.stage !== id) {
      this.endMatch();
      this.clearLobbyChars();
      const map = this.maps.load(getMap(id));
      this.stage = id;
      const r = Math.max(map.def.hx, map.def.hz);
      this.cam.setOrbit({ x: 0, y: 1.5, z: 0 }, r * 1.42, r * 0.8, 0.08, 44, 0, 0.6);
    }
    this.lobbyGroup.visible = false;
    this.viewShift = -0.13;
    this.audio.music("menu");
  }

  private onScreen(screen: Screen, prev: Screen) {
    void prev;
    if (this.starting) return;
    if (screen === "menu" || screen === "character") this.showLobby(screen);
    else if (screen === "map" || screen === "mode") this.showMapPreview();
  }

  private onSelection(sel: Selection, prev: Selection) {
    const screen = this.ui.getState().screen;
    if (sel.look !== prev.look || sel.presetId !== prev.presetId) {
      if (this.stage === "lobby") this.buildLobbyChars();
    }
    if (sel.mapId !== prev.mapId && (screen === "map" || screen === "mode")) this.showMapPreview();
  }

  // ------------------------------------------------------------------ trận đấu

  private command(cmd: UICommand) {
    switch (cmd.type) {
      case "gesture":
        this.audio.resume();
        break;
      case "sfx":
        this.audio.resume();
        this.audio.play(cmd.id);
        break;
      case "start":
      case "rematch":
        void this.startMatch();
        break;
      case "lobby":
        this.ui.set({ result: null, match: null });
        this.stage = null;
        this.endMatch();
        this.ui.go("menu");
        if (this.stage === null) this.showLobby("menu");
        break;
      case "pause":
        this.pause();
        break;
      case "resume":
        this.resume();
        break;
      case "skipPhase":
        this.match?.skipPhase();
        break;
      case "paint":
        this.audio.resume();
        this.match?.hiderPaint(cmd.action);
        break;
      case "pose":
        this.match?.hiderPose(cmd.id);
        break;
    }
  }

  private pause() {
    if (!this.match || this.ui.getState().modal === "pause") return;
    this.ui.modal("pause");
    this.input.exitLock();
  }

  private resume() {
    this.ui.modal(null);
    if (this.match && !this.match.finished && !this.match.freeCursor) this.input.requestLock();
  }

  private endMatch() {
    if (!this.match) return;
    this.match.dispose();
    this.match = null;
    this.input.capture = false;
    this.input.exitLock();
  }

  private async startMatch() {
    if (this.starting || this.disposed) return;
    this.starting = true;
    const { ui } = this;
    try {
      const state = ui.getState();
      const sel = state.selection;
      const def = getMap(sel.mapId);
      this.audio.resume();
      this.audio.play("uiClick");
      this.input.requestLock();
      ui.set({ result: null, match: null, error: null, loading: { progress: 0.08, label: `Đang dựng ${def.name}…`, tip: TIPS[Math.floor(Math.random() * TIPS.length)] } });
      ui.go("loading");
      await nextFrame();
      await nextFrame();
      if (this.disposed) return;

      this.endMatch();
      this.clearLobbyChars();
      this.lobbyGroup.visible = false;
      this.viewShift = 0;
      if (this.stage !== def.id || !this.maps.current) {
        this.maps.load(def);
        this.stage = def.id;
      }
      const map = this.maps.current;
      if (!map) throw new Error("Không dựng được bản đồ");
      ui.set({ loading: { ...ui.getState().loading, progress: 0.55, label: "Đang gọi các Hider vào vị trí…" } });
      await nextFrame();
      if (this.disposed) return;

      const role = GameModeManager.resolveRole(sel.role, Math.random());
      const rules = GameModeManager.rules(sel.modeId, def.difficulty, role, state.practice);
      this.match = new MatchManager(
        { scene: this.scene, cam: this.cam, input: this.input, audio: this.audio, vfx: this.vfx, ui },
        { map, rules, look: sel.look, presetId: sel.presetId },
      );
      this.cam.update(0);
      this.renderer.compile(this.scene, this.cam.camera);
      ui.set({ loading: { ...ui.getState().loading, progress: 1, label: "Sẵn sàng!" } });
      await wait(350);
      if (this.disposed) return;
      this.input.capture = true;
      this.shiftNow = 0;
      this.applyViewShift(true);
      ui.go("match");
    } catch (err) {
      console.error("[shadow-clone] Không thể bắt đầu trận:", err);
      ui.set({ error: err instanceof Error ? err.message : String(err) });
      this.stage = null;
      ui.go("menu");
      this.showLobby("menu");
    } finally {
      this.starting = false;
    }
  }

  // ------------------------------------------------------------------ vòng lặp

  private frame = (time?: number) => {
    if (this.disposed || this.manual) return;
    // Dùng mốc thời gian của rAF (bám theo nhịp màn hình) để chuyển động đều hơn.
    this.timer.update(time);
    this.tick(Math.min(this.timer.getDelta(), 0.1));
  };

  /** Một khung hình: cập nhật mô phỏng rồi vẽ. `real` là thời gian thật đã trôi (giây). */
  private tick(real: number, render = true) {
    const dt = Math.min(real, 0.05);
    const { ui, input } = this;
    const state = ui.getState();
    this.time += dt;
    if (real > 0) this.fps += (1 / real - this.fps) * 0.05;
    ui.tick(real);

    const inMatch = state.screen === "match" || state.screen === "result";
    const paused = state.modal === "pause";
    // Trong trận, nhấn nút chuột nào lên khung hình cũng xin khoá chuột (bảng vẽ và màn kết quả cần con trỏ tự do).
    input.autoLock = !!this.match && state.screen === "match" && state.modal === null && !this.match.freeCursor && !this.match.finished;
    if (this.match && inMatch) {
      if (state.screen === "match" && input.hit("Escape") && !this.match.consumesEscape) {
        if (paused) this.resume();
        else this.pause();
      }
      if (!paused) {
        this.match.update(dt);
        this.vfx.update(dt);
        this.cam.update(dt);
      }
    } else {
      // sảnh chờ / xem trước bản đồ
      const map = this.maps.current;
      map?.update(this.time, dt);
      for (let i = 0; i < this.lobbyChars.length; i++) {
        const c = this.lobbyChars[i];
        if (i > 0) {
          // phân thân ở sảnh lần lượt bật/tắt nguỵ trang để minh hoạ cơ chế
          c.camo.active = Math.sin(this.time * 0.55 + i * 2.1) > -0.35;
        } else {
          c.lookYaw = Math.sin(this.time * 0.4) * 0.5;
        }
        c.update(dt);
      }
      this.vfx.update(dt);
      this.cam.update(dt);
    }

    if (Math.abs(this.shiftNow - this.viewShift) > 0.0005) {
      this.shiftNow += (this.viewShift - this.shiftNow) * Math.min(1, dt * 5);
      this.applyViewShift(true);
    }
    this.maps.update(this.cam.camera);
    if (render) this.renderer.render(this.scene, this.cam.camera);
    input.endFrame();
  }

  /** Kiểm thử tự động: chạy `frames` khung hình với bước thời gian cố định, không phụ thuộc rAF. */
  private step(frames: number, dt: number) {
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) this.tick(dt, i === frames - 1);
    this.renderer.getContext().finish();
    return (performance.now() - t0) / Math.max(1, frames);
  }

  private debugState() {
    const s = this.ui.getState();
    const info = this.renderer.info;
    return {
      screen: s.screen,
      modal: s.modal,
      stage: this.stage,
      fps: Math.round(this.fps),
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      locked: this.input.locked,
      match: this.match?.debugState() ?? null,
      hud: s.match,
      result: s.result,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    this.timer.dispose();
    this.endMatch();
    this.clearLobbyChars();
    this.ui.onCommand = null;
    this.ui.onScreen = null;
    this.ui.onSelection = null;
    this.ui.onSettings = null;
    this.maps.dispose();
    this.vfx.dispose();
    this.audio.dispose();
    this.input.dispose();
    this.envTex.dispose();
    disposeCharacterShared();
    disposeCharacterAssets();
    disposeKit();
    this.renderer.dispose();
    const w = window as unknown as { __shadowClone?: DebugApi };
    if (w.__shadowClone?.game === this) delete w.__shadowClone;
  }
}
