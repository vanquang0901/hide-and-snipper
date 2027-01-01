import * as THREE from "three";
import { AIHider } from "../ai/AIHider";
import { AISeeker } from "../ai/AISeeker";
import { Character } from "../character/Character";
import { attachRifle } from "../character/Rifle";
import { BALANCE } from "../config/balance";
import { CHARACTER_PRESETS, getPreset, lookOf, type CharacterLook, type Personality } from "../config/characters";
import type { PoseId } from "../config/poses";
import { CamouflageSystem } from "../gameplay/CamouflageSystem";
import { CloneSystem } from "../gameplay/CloneSystem";
import type { HiderTeam, MatchContext } from "../gameplay/context";
import { HiderController, type HiderAbilities } from "../gameplay/HiderController";
import { SeekerController } from "../gameplay/SeekerController";
import type { SniperSystem } from "../gameplay/SniperSystem";
import type { BuiltMap } from "../world/MapBuilder";
import type { AudioManager } from "./AudioManager";
import type { CameraManager } from "./CameraManager";
import { GameModeManager, PHASE_LABEL, PHASE_ORDER, type MatchRules } from "./GameModeManager";
import type { InputManager } from "./InputManager";
import { clamp, dist2, formatTime, hexCss, Rng, shadeHex } from "./math";
import type { MatchPhase, Vec2 } from "./types";
import type { MatchHud, MatchResult, PaintAction, UIManager } from "./UIManager";
import type { VFXManager } from "./VFXManager";

export interface MatchDeps {
  scene: THREE.Scene;
  cam: CameraManager;
  input: InputManager;
  audio: AudioManager;
  vfx: VFXManager;
  ui: UIManager;
}

export interface MatchConfig {
  map: BuiltMap;
  rules: MatchRules;
  look: CharacterLook;
  presetId: string;
}

const HINTS: Record<"hider" | "seeker", Partial<Record<MatchPhase, string>>> = {
  hider: {
    roleReveal: "Bạn là hình nhân trắng: vẽ màu cảnh vật lên mình và đánh lừa Seeker",
    prepare: "Trượt quanh bản đồ, tìm một chỗ nấp ưng ý · Z đổi tư thế",
    camouflage: "B mở bảng màu để tự vẽ nguỵ trang · Z đổi tư thế · E hoà màu nhanh",
    deploy: "Nhấn 1 · 2 · 3 rồi bấm chuột: phân thân đứng im, chép y dáng và màu vẽ của bạn",
    observe: "Seeker bắt đầu đi lùng. Vào vị trí và đứng yên!",
    hunt: "Sống sót! Seeker đi tuần khắp bản đồ: nhúc nhích khi bị nhìn là lộ",
  },
  seeker: {
    roleReveal: "Tìm ra người thật giữa những phân thân",
    prepare: "WASD đi lại · chuột phải bật / tắt ống ngắm",
    camouflage: "Các Hider đang nguỵ trang…",
    deploy: "Các Hider đang bày phân thân…",
    observe: "Đi một vòng quan sát thật kỹ: chưa được bắn",
    hunt: "Phân thân đứng im như tượng. Bắn nhầm là mất đạn!",
  },
};

/**
 * Điều phối một trận đấu: dựng hai phe, chạy các pha (nhận vai → chuẩn bị → nguỵ trang →
 * triển khai → quan sát → săn tìm → kết quả), xử lý phát bắn, điều kiện thắng và thống kê.
 */
export class MatchManager {
  phase: MatchPhase = "roleReveal";
  private playerCaughtCamouflaged = false;
  readonly teams: HiderTeam[] = [];
  /** Đã đẩy màn hình kết quả. */
  finished = false;

  private phaseTime = 0;
  private phaseTotal = 0;
  private clock = 0;
  private huntClock = 0;
  private chars: Character[] = [];
  private bodyList: Character[] = [];
  private looks = new Map<number, { look: CharacterLook; personality: Personality }>();
  private actors = new THREE.Group();
  private ctx: MatchContext;
  private camo: CamouflageSystem;
  private rng: Rng;
  private hiderCtl: HiderController | null = null;
  private seekerCtl: SeekerController | null = null;
  private aiSeeker: AISeeker | null = null;
  private aiHiders: AIHider[] = [];
  private seekerAvatar: Character;
  private rifle: { dispose(): void };
  private player: Character | null = null;
  private playerTeam: HiderTeam | null = null;
  private hudTimer = 0;
  private lastCount = -1;
  private ending: { winner: "seeker" | "hiders"; reason: string; t: number } | null = null;
  private result: MatchResult | null = null;
  private resultTimer = -1;
  private reveal: { ch: Character; t: number }[] = [];
  private steps = new Map<number, number>();
  private raycaster = new THREE.Raycaster();
  private bodiesShown = true;
  private lastCaptured: Character | null = null;
  private readonly tmp = new THREE.Vector3();
  private stats = {
    shots: 0,
    realHits: 0,
    decoyHits: 0,
    nearMiss: 0,
    peakSuspicion: 0,
    swaps: 0,
  };

  constructor(
    private deps: MatchDeps,
    private cfg: MatchConfig,
  ) {
    const { map, rules } = cfg;
    const { vfx, audio, ui, scene, input, cam } = deps;
    const def = map.def;
    this.rng = new Rng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    this.actors.name = "actors";
    scene.add(this.actors);
    this.camo = new CamouflageSystem(map);
    this.ctx = {
      map,
      world: this.actors,
      mode: rules.mode,
      camo: this.camo,
      vfx,
      audio,
      rng: this.rng,
      clock: () => this.clock,
      bodies: () => this.bodyList,
      spawnClone: (owner) => this.spawnClone(owner),
      sightDistance: (origin, dir, far) => this.sightDistance(origin, dir, far),
      sampleColor: (origin, dir) => this.sampleColor(origin, dir),
      toast: (text, tone) => ui.toast(text, tone),
    };

    const isHider = rules.role === "hider";
    const pool = CHARACTER_PRESETS.filter((p) => p.id !== cfg.presetId);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = this.rng.int(0, i);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let poolIndex = 0;

    // ---- phe Hider
    for (let i = 0; i < rules.hiders; i++) {
      const isPlayer = isHider && i === 0;
      const preset = isPlayer ? getPreset(cfg.presetId) : pool[poolIndex++ % pool.length];
      const look = isPlayer ? cfg.look : lookOf(preset);
      const name = isPlayer ? "Bạn" : preset.name;
      // Mọi Hider đều là hình nhân trắng trơn: diện mạo nằm ở màu tự vẽ, không ở quần áo.
      const real = new Character("real", i, name, look, preset.personality, map.colliders, def.hx, def.hz, this.actors, "doll");
      real.isPlayer = isPlayer;
      this.looks.set(i, { look, personality: preset.personality });
      const team: HiderTeam = {
        id: i,
        name,
        real,
        clones: new CloneSystem(this.ctx, real, rules.clonesPerHider),
        isPlayer,
        captured: false,
        decoysLost: 0,
      };
      this.teams.push(team);
      this.chars.push(real);
      this.bodyList.push(real);
      if (isPlayer) {
        this.player = real;
        this.playerTeam = team;
      }
    }

    // ---- Seeker
    const seekerPreset = isHider ? pool[poolIndex % pool.length] : getPreset(cfg.presetId);
    this.seekerAvatar = new Character("seeker", -1, isHider ? seekerPreset.name : "Bạn", isHider ? lookOf(seekerPreset) : cfg.look, seekerPreset.personality, map.colliders, def.hx, def.hz, this.actors);
    this.rifle = attachRifle(this.seekerAvatar);
    this.chars.push(this.seekerAvatar);

    // ---- bố trí
    const used: Vec2[] = [];
    if (this.player) {
      const sp = map.spawn;
      this.player.place(sp.x, sp.z, Math.atan2(-sp.x, -sp.z || 1));
      used.push({ x: sp.x, z: sp.z });
    }
    for (const team of this.teams) {
      if (team.isPlayer) continue;
      const ai = new AIHider(this.ctx, team, rules.tell);
      ai.setup(used);
      this.aiHiders.push(ai);
    }

    // Seeker xuất phát dưới đất: người chơi ở điểm xuất phát chung, máy thì ở nơi xa mọi Hider nhất.
    const start = isHider ? this.seekerSpawn() : map.spawn;
    this.seekerAvatar.place(start.x, start.z, Math.atan2(-start.x, -start.z || 1));

    if (isHider && this.playerTeam) {
      this.hiderCtl = new HiderController(this.ctx, this.playerTeam, input, cam, () => ui.getState().settings);
      this.hiderCtl.onSwap = (a, b) => {
        this.aiSeeker?.onSwap(a, b);
        this.stats.swaps++;
      };
      this.aiSeeker = new AISeeker(this.ctx, this.seekerAvatar, rules.totalAmmo, rules.aiSkill, (target, from, to) => this.onAiShot(target, from, to));
      this.aiSeeker.setVisible(false);
    } else {
      this.seekerCtl = new SeekerController(this.ctx, map.towers, this.seekerAvatar, input, cam, () => ui.getState().settings, rules.totalAmmo, (o, d, m) => this.onPlayerShot(o, d, m));
      // Seeker không được thấy Hider vào chỗ: ẩn toàn bộ cho tới pha quan sát.
      this.showBodies(false);
    }

    this.raycaster.far = BALANCE.sniper.range;
    ui.clearTransient();
    this.enter("roleReveal");
    this.pushHud();
  }

  // ------------------------------------------------------------------ dựng

  private spawnClone(owner: Character) {
    const info = this.looks.get(owner.teamId);
    const def = this.cfg.map.def;
    const look = info?.look ?? this.cfg.look;
    const personality = info?.personality ?? CHARACTER_PRESETS[0].personality;
    const ch = new Character("clone", owner.teamId, owner.name, look, personality, this.cfg.map.colliders, def.hx, def.hz, this.actors, "doll");
    if (!this.bodiesShown) ch.setVisible(false);
    this.chars.push(ch);
    this.bodyList.push(ch);
    return ch;
  }

  private seekerSpawn(): Vec2 {
    const { map } = this.cfg;
    let best: Vec2 = map.spawn;
    let bestD = -1;
    for (let i = 0; i < 28; i++) {
      const p = map.nav.randomReachable(this.rng);
      if (!p) continue;
      let d = Infinity;
      for (const b of this.bodyList) d = Math.min(d, dist2(b.x, b.z, p.x, p.z));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private showBodies(v: boolean) {
    this.bodiesShown = v;
    for (const b of this.bodyList) b.setVisible(v);
  }

  private get seekerSniper(): SniperSystem {
    return (this.seekerCtl?.sniper ?? this.aiSeeker?.sniper) as SniperSystem;
  }

  private get isHider() {
    return this.cfg.rules.role === "hider";
  }

  // ------------------------------------------------------------------ pha

  private enter(phase: MatchPhase) {
    const { cam, ui, audio } = this.deps;
    const { rules, map } = this.cfg;
    const isHider = this.isHider;
    this.phase = phase;
    this.lastCount = -1;
    const dur = phase === "hunt" ? rules.huntTime : phase === "result" ? 0 : rules.phases[phase];
    this.phaseTime = this.phaseTotal = dur;
    ui.set({ countdown: 0 });
    const hint = HINTS[rules.role][phase] ?? "";

    switch (phase) {
      case "roleReveal": {
        audio.music("prep");
        audio.play("phase");
        if (isHider && this.player) {
          const p = this.player;
          cam.setOrbit({ x: p.x, y: 0.95, z: p.z }, 4.8, 1.9, 0.45, 40, 0, p.ctrl.yaw - 0.5);
          cam.orbitCollide(this.ctx.map.colliders);
          ui.banner("BẠN LÀ HIDER", hint, "🥷", "good", rules.phases.roleReveal);
        } else {
          const sk = this.seekerAvatar;
          cam.setOrbit({ x: sk.x, y: 0.95, z: sk.z }, 4.8, 1.9, 0.45, 40, 0, sk.ctrl.yaw - 0.5);
          cam.orbitCollide(this.ctx.map.colliders);
          ui.banner("BẠN LÀ SEEKER", hint, "🎯", "warn", rules.phases.roleReveal);
        }
        break;
      }
      case "prepare": {
        if (isHider && this.player) cam.setFollow(this.player, map.colliders, this.player.ctrl.yaw, 1.3);
        else this.seekerCtl?.attach(1.3);
        ui.banner("Chuẩn bị", hint, "⏳", "info");
        break;
      }
      case "camouflage": {
        audio.play("phase");
        ui.banner(isHider ? "Pha nguỵ trang" : "Nhắm mắt lại!", hint, isHider ? "🦎" : "🙈", "info");
        break;
      }
      case "deploy": {
        audio.play("phase");
        ui.banner(isHider ? "Triển khai phân thân" : "Sắp mở mắt…", hint, isHider ? "👥" : "🙈", "info");
        if (this.hiderCtl && this.hiderCtl.selected < 0) this.hiderCtl.selected = 0;
        break;
      }
      case "observe": {
        audio.play("phase");
        if (!isHider) this.showBodies(true);
        this.aiSeeker?.setVisible(true);
        ui.banner(isHider ? "Seeker mở mắt!" : "Quan sát", hint, "🔭", "warn");
        break;
      }
      case "hunt": {
        audio.music("hunt");
        audio.play("go");
        ui.banner("SĂN TÌM BẮT ĐẦU", hint, isHider ? "🏃" : "🎯", "bad", 2.4);
        break;
      }
      case "result":
        break;
    }
  }

  /** Esc đang được dùng để huỷ đặt phân thân hoặc đóng bảng vẽ, không mở menu tạm dừng. */
  get consumesEscape() {
    return !!this.hiderCtl && (this.hiderCtl.placing || this.hiderCtl.painting);
  }

  /** Chuột đang được thả tự do cho bảng vẽ: không khoá con trỏ, không tạm dừng khi mất khoá. */
  get freeCursor() {
    return this.hiderCtl?.freeCursor ?? false;
  }

  private get abilities(): HiderAbilities {
    const i = PHASE_ORDER.indexOf(this.phase);
    return { camo: i >= 2 && i < PHASE_ORDER.indexOf("result"), clones: i >= 3 && i < PHASE_ORDER.indexOf("result") };
  }

  /** Lệnh từ bảng vẽ nguỵ trang trên giao diện. */
  hiderPaint(action: PaintAction) {
    if (this.playerTeam?.captured || this.phase === "result") return;
    this.hiderCtl?.paintAction(action, this.abilities);
  }

  hiderPose(id: PoseId) {
    if (this.playerTeam?.captured || this.phase === "result") return;
    this.hiderCtl?.setPose(id);
  }

  /** Người chơi muốn kết thúc sớm pha chuẩn bị hiện tại. */
  skipPhase() {
    if (!this.canSkip || this.phaseTime < 0.6) return;
    this.phaseTime = 0.05;
    this.deps.audio.play("uiClick");
  }

  private get canSkip() {
    if (this.phase === "prepare") return true;
    return this.isHider && (this.phase === "camouflage" || this.phase === "deploy");
  }

  // ------------------------------------------------------------------ vòng lặp

  update(dt: number) {
    const { input, audio, ui, vfx } = this.deps;
    const { rules, map } = this.cfg;
    const phase = this.phase;
    this.clock += dt;

    // ---- đồng hồ pha
    if (phase !== "result") {
      const hunting = phase === "hunt";
      if (hunting) this.huntClock += dt;
      if (!(hunting && rules.endless) && !this.ending) this.phaseTime -= dt;
      const count = Math.ceil(this.phaseTime);
      if (phase !== "roleReveal" && count !== this.lastCount) {
        this.lastCount = count;
        if (!hunting && count >= 1 && count <= 3) {
          ui.set({ countdown: count });
          audio.play("countdown");
        } else if (hunting && !rules.endless && count >= 1 && count <= 10) {
          audio.play("countdown", { volume: 0.5 });
        }
      }
      if (this.phaseTime <= 0 && !hunting) {
        this.enter(PHASE_ORDER[PHASE_ORDER.indexOf(phase) + 1]);
      }
      if (input.hit("Enter") && !this.consumesEscape) this.skipPhase();
    }

    const live = this.phase !== "result" && this.phase !== "roleReveal";
    const hunting = this.phase === "hunt" && !this.ending;
    const scanning = this.phase === "observe" || this.phase === "hunt";

    // ---- người chơi
    if (this.hiderCtl && this.player) {
      this.hiderCtl.update(dt, this.abilities, live && !this.playerTeam?.captured);
      audio.setListener(this.player.x, this.player.z);
    }
    if (this.seekerCtl) {
      const blind = this.phase === "camouflage" || this.phase === "deploy";
      this.seekerCtl.update(dt, hunting, live && !blind);
      audio.setListener(this.seekerAvatar.x, this.seekerAvatar.z);
      if (rules.practice && input.hit("KeyH") && scanning) this.practiceHint();
    }

    // ---- AI
    const sense = scanning ? (this.seekerCtl?.sense ?? this.aiSeeker?.sense ?? null) : null;
    if (this.phase !== "result") {
      for (const ai of this.aiHiders) ai.update(dt, sense, this.phase === "hunt");
      for (const team of this.teams) team.clones.update(dt);
      if (this.aiSeeker && scanning && !this.ending) {
        const pressure = rules.endless ? 0.25 + rules.mode.escalation * 2 * this.huntClock : clamp(this.huntClock / rules.huntTime, 0, 1);
        this.aiSeeker.update(dt, hunting, pressure);
      } else if (this.aiSeeker) {
        this.seekerAvatar.intent.x = this.seekerAvatar.intent.z = 0;
      }
      this.separateSeeker();
    }

    // ---- nhân vật
    for (let i = this.chars.length - 1; i >= 0; i--) {
      const ch = this.chars[i];
      ch.update(dt);
      if (ch.removed) {
        vfx.setMarker(ch, 0);
        ch.dispose();
        this.chars.splice(i, 1);
        const bi = this.bodyList.indexOf(ch);
        if (bi >= 0) this.bodyList.splice(bi, 1);
        continue;
      }
      if (ch.kind !== "seeker") this.camo.update(ch, dt);
      this.footsteps(ch, dt);
    }
    if (this.player && this.aiSeeker) this.stats.peakSuspicion = Math.max(this.stats.peakSuspicion, Math.min(1, this.player.suspicion));

    // ---- thắng thua
    if (this.phase === "hunt") {
      if (!this.ending) {
        const hidersLeft = this.teams.filter((t) => !t.captured).length;
        const winner = GameModeManager.outcome({
          hidersLeft,
          timeLeft: this.phaseTime,
          endless: rules.endless,
          ammoLeft: this.seekerSniper.total,
          playerCaptured: !!this.playerTeam?.captured,
        });
        if (winner) this.ending = { winner, reason: this.reasonFor(winner, hidersLeft), t: winner === "seeker" ? 1.7 : 1.3 };
      } else {
        this.ending.t -= dt;
        if (this.ending.t <= 0) this.finish(this.ending.winner, this.ending.reason);
      }
    } else if (this.phase === "result") {
      for (let i = this.reveal.length - 1; i >= 0; i--) {
        const r = this.reveal[i];
        r.t -= dt;
        if (r.t > 0) continue;
        this.reveal.splice(i, 1);
        if (!r.ch.targetable && !r.ch.captured) continue;
        if (r.ch.isClone) {
          vfx.cloneVanish(r.ch.x, r.ch.y, r.ch.z, false);
          audio.play("cloneVanish", { x: r.ch.x, z: r.ch.z, volume: 0.5 });
          r.ch.vanish();
        } else {
          r.ch.anim.playSpawn();
          r.ch.flash(1);
          vfx.ring(r.ch.x, r.ch.y + 0.1, r.ch.z, 0xffd23f, 0.5, 3.2, 0.8);
        }
      }
      if (this.resultTimer > 0) {
        this.resultTimer -= dt;
        if (this.resultTimer <= 0 && this.result) {
          this.finished = true;
          input.exitLock();
          ui.set({ result: this.result, match: null });
          ui.go("result");
        }
      }
    }

    map.update(this.clock, dt);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0 && !this.finished) {
      this.hudTimer = 0.07;
      this.pushHud();
    }
  }

  private footsteps(ch: Character, dt: number) {
    const c = ch.ctrl;
    const { audio, vfx } = this.deps;
    if (!this.bodiesShown && ch.kind !== "seeker") return;
    if (c.justJumped) audio.play("jump", { x: c.x, z: c.z, volume: 0.7 });
    if (c.justLanded) {
      audio.play("land", { x: c.x, z: c.z, volume: 0.7 });
      if (ch.kind === "real") vfx.land(c.x, c.y + 0.05, c.z, this.dustColor(c.x, c.z));
    }
    if (!c.grounded || c.speed < 0.5) return;
    let acc = (this.steps.get(ch.id) ?? 0) + c.speed * dt;
    const run = c.speed > 4;
    if (ch.model.body === "doll") {
      // Hình nhân không bước chân: nó trượt đi với tiếng sột soạt khe khẽ.
      if (acc >= 1.1) {
        acc -= 1.1;
        audio.play("slide", { x: c.x, z: c.z, volume: run ? 0.75 : 0.45, pitch: 0.94 + (ch.id % 5) * 0.03 });
        if (ch.kind === "real" && (run || this.cfg.rules.tell >= 0.9)) vfx.dust(c.x, c.y + 0.05, c.z, this.dustColor(c.x, c.z));
      }
      this.steps.set(ch.id, acc);
      return;
    }
    const stride = run ? 1.05 : c.crouching ? 0.55 : 0.72;
    if (acc >= stride) {
      acc -= stride;
      audio.play("footstep", { x: c.x, z: c.z, volume: c.crouching ? 0.22 : run ? 0.95 : 0.55, pitch: 0.92 + (ch.id % 5) * 0.04 });
      // Chỉ người thật mới làm bụi bay lên: một manh mối nhỏ cho Seeker tinh mắt.
      if (ch.kind === "real" && !c.crouching && (run || this.cfg.rules.tell >= 0.9 || acc < 0.02)) vfx.dust(c.x, c.y + 0.05, c.z, this.dustColor(c.x, c.z));
    }
    this.steps.set(ch.id, acc);
  }

  /** Seeker không đứng chồng lên thân xác nào: bị đẩy nhẹ ra ngoài. */
  private separateSeeker() {
    const sk = this.seekerAvatar;
    if (sk.frozen) return;
    const c = sk.ctrl;
    const gap = BALANCE.seeker.bodyGap;
    const nav = this.cfg.map.nav;
    for (const b of this.bodyList) {
      if (!b.targetable || Math.abs(c.y - b.y) > 1.2) continue;
      const dx = c.x - b.x;
      const dz = c.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d >= gap) continue;
      const ux = d > 1e-3 ? dx / d : -Math.sin(c.yaw);
      const uz = d > 1e-3 ? dz / d : -Math.cos(c.yaw);
      const nx = b.x + ux * gap;
      const nz = b.z + uz * gap;
      if (nav.isWalkable(nx, nz)) {
        c.x = nx;
        c.z = nz;
      }
    }
  }

  private dustColor(x: number, z: number) {
    return shadeHex(this.cfg.map.ground.surfaceAt(x, z).a, 0.28);
  }

  private practiceHint() {
    const sk = this.seekerCtl;
    if (!sk) return;
    const { ui, vfx, audio } = this.deps;
    if (sk.hintCooldown > 0) {
      audio.play("deny");
      return;
    }
    sk.hintCooldown = 18;
    for (const t of this.teams) {
      if (t.captured) continue;
      t.real.flash(1);
      vfx.ring(t.real.x, t.real.y + 0.1, t.real.z, 0xffd23f, 0.6, 3.4, 1.1);
    }
    audio.play("mark");
    ui.toast("Gợi ý luyện tập: vòng sáng chỉ chỗ người thật", "good");
  }

  // ------------------------------------------------------------------ phát bắn

  private sightDistance(origin: THREE.Vector3, dir: THREE.Vector3, far: number) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = far;
    for (const h of this.raycaster.intersectObject(this.cfg.map.group, true)) {
      if (h.object.name.endsWith("-cloud") || h.object.userData.noHit) continue;
      return h.distance;
    }
    return Infinity;
  }

  private readonly sample = new THREE.Color();

  /** Màu gốc của bề mặt cảnh vật mà tia chạm vào (cho ống hút màu của bảng vẽ). */
  private sampleColor(origin: THREE.Vector3, dir: THREE.Vector3): number | null {
    const map = this.cfg.map;
    this.raycaster.set(origin, dir);
    this.raycaster.far = 200;
    const col = this.sample;
    for (const h of this.raycaster.intersectObject(map.group, true)) {
      const o = h.object as THREE.Mesh;
      if (o.name.endsWith("-cloud") || o.userData.noHit || !o.isMesh) continue;
      const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
      if (!m || (m.transparent && m.opacity < 0.5)) continue;
      if (o.name === "ground" && h.uv) {
        // Mặt đất được vẽ sẵn lên một tấm ảnh: lấy đúng điểm ảnh dưới con trỏ.
        const cv = map.ground.canvas;
        const px = map.ground.ctx.getImageData(clamp(Math.floor(h.uv.x * cv.width), 0, cv.width - 1), clamp(Math.floor((1 - h.uv.y) * cv.height), 0, cv.height - 1), 1, 1).data;
        if (px[3] < 128) continue;
        return (px[0] << 16) | (px[1] << 8) | px[2];
      }
      col.copy(m.color ?? col.set(0xffffff));
      const inst = o as unknown as THREE.InstancedMesh;
      if (inst.isInstancedMesh && inst.instanceColor && h.instanceId !== undefined) {
        const own = new THREE.Color();
        inst.getColorAt(h.instanceId, own);
        col.multiply(own);
      }
      return col.getHex(THREE.SRGBColorSpace);
    }
    return null;
  }

  private onPlayerShot(origin: THREE.Vector3, dir: THREE.Vector3, muzzle: THREE.Vector3) {
    const { vfx, audio, ui } = this.deps;
    this.stats.shots++;
    let best: Character | null = null;
    let bestT: number = BALANCE.sniper.range;
    for (const b of this.bodyList) {
      if (!b.targetable) continue;
      const t = b.hitTest(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, BALANCE.sniper.hitInflate);
      if (t > 0 && t < bestT) {
        bestT = t;
        best = b;
      }
    }
    // Đạn trúng đúng thứ người chơi nhìn thấy: dò tia trên lưới hiển thị của bản đồ.
    const wallT = this.sightDistance(origin, dir, bestT);
    const t = Math.min(bestT, wallT);
    const point = this.tmp.copy(origin).addScaledVector(dir, t).clone();
    vfx.shot(muzzle, point, true);

    if (best && bestT <= wallT) {
      const wasClone = best.isClone;
      this.applyHit(best);
      ui.hit(wasClone ? "clone" : "real");
    } else {
      if (t < BALANCE.sniper.range) {
        vfx.impact(point.x, point.y, point.z, this.dustColor(point.x, point.z));
        audio.play("impact", { x: point.x, z: point.z });
      }
      ui.hit("miss");
    }
    for (const ai of this.aiHiders) ai.onShot(point.x, point.z, best && bestT <= wallT ? best : null);
  }

  private onAiShot(target: Character | null, from: THREE.Vector3, to: THREE.Vector3) {
    const { vfx, audio, ui, cam } = this.deps;
    this.stats.shots++;
    vfx.shot(from, to, true);
    audio.play("shot", { x: from.x, z: from.z, volume: 0.9 });
    if (target) {
      this.applyHit(target);
    } else {
      vfx.impact(to.x, to.y, to.z, this.dustColor(to.x, to.z));
      audio.play("impact", { x: to.x, z: to.z });
      const p = this.player;
      if (p && p.targetable && dist2(p.x, p.z, to.x, to.z) < 3.2) {
        this.stats.nearMiss++;
        cam.shake(0.6);
        ui.toast("Suýt nữa thì trúng! Đổi chỗ ngay", "warn");
      }
    }
    for (const ai of this.aiHiders) ai.onShot(to.x, to.z, target);
  }

  private applyHit(ch: Character) {
    const { vfx, audio, ui } = this.deps;
    const team = this.teams[ch.teamId];
    if (!team) return;
    const byPlayer = !this.isHider;
    vfx.setMarker(ch, 0);
    if (ch.isClone) {
      this.stats.decoyHits++;
      team.decoysLost++;
      vfx.cloneVanish(ch.x, ch.y, ch.z, true);
      audio.play("clonePop", { x: ch.x, z: ch.z });
      team.clones.destroy(ch);
      if (byPlayer) ui.toast("Chỉ là phân thân! Mất một viên đạn", "bad");
      else if (team.isPlayer) ui.toast("Seeker vừa bắn vỡ một phân thân của bạn", "good");
      else ui.toast(`Seeker bắn nhầm phân thân của ${team.name}`, "info");
      return;
    }
    this.stats.realHits++;
    team.captured = true;
    ch.captured = true;
    ch.mode = "captured";
    ch.intent.x = ch.intent.z = 0;
    ch.nervous = 0;
    if (team.isPlayer) this.playerCaughtCamouflaged = ch.camo.active;
    this.camo.deactivate(ch);
    this.lastCaptured = ch;
    vfx.capture(ch);
    audio.play("capture", { x: ch.x, z: ch.z });
    // Phân thân của người bị bắt tan theo.
    for (const s of team.clones.slots) if (s.state === "active") team.clones.recall(s.index);
    if (byPlayer) ui.toast(`Bắt được ${team.name}!`, "good");
    else if (team.isPlayer) ui.toast("Bạn đã bị bắt!", "bad");
    else ui.toast(`${team.name} đã bị Seeker bắt`, "warn");
  }

  // ------------------------------------------------------------------ kết thúc

  private reasonFor(winner: "seeker" | "hiders", hidersLeft: number) {
    const isHider = this.isHider;
    if (winner === "seeker") {
      if (!isHider) return "Bạn đã tìm ra toàn bộ Hider thật giữa bầy phân thân.";
      if (!this.playerTeam?.captured) return "Mọi Hider đều đã bị bắt.";
      return this.playerCaughtCamouflaged ? "Seeker đã nhìn thấu lớp nguỵ trang của bạn." : "Bạn đứng lộ giữa cảnh vật mà không nguỵ trang nên bị phát hiện.";
    }
    const outOfAmmo = this.seekerSniper.total <= 0;
    if (isHider) return outOfAmmo ? "Seeker đã bắn hết đạn mà không tìm ra bạn." : "Hết giờ! Bạn đã ẩn mình thành công.";
    return outOfAmmo ? `Hết đạn! Còn ${hidersLeft} Hider chưa lộ diện.` : `Hết giờ! Còn ${hidersLeft} Hider chưa bị phát hiện.`;
  }

  private finish(winner: "seeker" | "hiders", reason: string) {
    const { cam, audio, ui, vfx } = this.deps;
    const { rules, map } = this.cfg;
    const isHider = this.isHider;
    const won = isHider ? winner === "hiders" : winner === "seeker";
    this.phase = "result";
    this.ending = null;
    ui.clearTransient();
    audio.music("none");
    audio.play(won ? "victory" : "defeat");
    this.aiSeeker?.setVisible(false);
    this.seekerAvatar.setVisible(true);

    // Lật bài: phân thân lần lượt tan biến, người thật hiện nguyên hình.
    let delay = 0.5;
    for (const team of this.teams) {
      if (!team.captured) {
        this.camo.deactivate(team.real);
        this.reveal.push({ ch: team.real, t: 0.35 });
      }
      for (const s of team.clones.slots) {
        if (s.state === "active" && s.char) {
          this.reveal.push({ ch: s.char, t: delay });
          delay += 0.22;
        }
      }
    }
    for (const ch of this.bodyList) vfx.setMarker(ch, 0);

    const survivor = this.teams.find((t) => !t.captured)?.real ?? null;
    const focus = (isHider ? this.player : winner === "seeker" ? this.lastCaptured : survivor) ?? this.seekerAvatar;
    cam.setOrbit({ x: focus.x, y: focus.y + 0.9, z: focus.z }, 6.5, 2.6, 0.35, 42, 1.4);
    cam.orbitCollide(this.ctx.map.colliders);

    const captured = this.teams.filter((t) => t.captured).length;
    const sniper = this.seekerSniper;
    const accuracy = this.stats.shots ? Math.round((this.stats.realHits / this.stats.shots) * 100) : 0;
    const duration = this.huntClock;
    const stats: MatchResult["stats"] = [
      { icon: "⏱️", label: isHider ? "Thời gian sống sót" : "Thời gian săn", value: formatTime(duration) },
      { icon: "🫧", label: "Hider bị bắt", value: `${captured}/${this.teams.length}` },
      { icon: "🎭", label: "Phân thân đánh lừa thành công", value: `${this.stats.decoyHits}` },
      { icon: "🎯", label: "Độ chính xác của Seeker", value: `${accuracy}%` },
      { icon: "🔫", label: "Đạn đã bắn / còn lại", value: `${this.stats.shots} / ${sniper.total}` },
    ];
    let stars = won ? 1 : 0;
    if (isHider) {
      stats.push({ icon: "👁️", label: "Mức bị nghi ngờ cao nhất", value: `${Math.round(this.stats.peakSuspicion * 100)}%` });
      stats.push({ icon: "💨", label: "Phát đạn sượt qua bạn", value: `${this.stats.nearMiss}` });
      if (won && (this.playerTeam?.clones.aliveCount ?? 0) > 0) stars++;
      if (won && this.stats.peakSuspicion < 0.75) stars++;
    } else {
      if (won && sniper.total >= 1) stars++;
      if (won && accuracy >= 60) stars++;
    }

    this.result = {
      won,
      winner,
      role: rules.role,
      title: won ? "CHIẾN THẮNG" : "THẤT BẠI",
      reason,
      stars,
      duration,
      mapName: map.def.name,
      modeName: rules.mode.name,
      practice: rules.practice,
      stats,
      hiders: this.teams.map((t) => ({
        name: t.name,
        isPlayer: t.isPlayer,
        captured: t.captured,
        decoysLost: t.decoysLost,
        clonesLeft: t.clones.aliveCount,
        color: hexCss(this.looks.get(t.id)?.look.top ?? 0xffffff),
      })),
    };
    this.resultTimer = 3.1;
  }

  // ------------------------------------------------------------------ HUD

  private pushHud() {
    const { rules, map } = this.cfg;
    const phase = this.phase;
    const hunting = phase === "hunt";
    const hud: MatchHud = {
      role: rules.role,
      phase,
      phaseIndex: PHASE_ORDER.indexOf(phase),
      phaseLabel: PHASE_LABEL[phase],
      phaseHint: HINTS[rules.role][phase] ?? "",
      timeLeft: hunting && rules.endless ? this.huntClock : Math.max(0, this.phaseTime),
      timeTotal: this.phaseTotal,
      countUp: hunting && rules.endless,
      modeName: rules.mode.name,
      mapName: map.def.name,
      practice: rules.practice,
      hidersLeft: this.teams.filter((t) => !t.captured).length,
      hidersTotal: this.teams.length,
      canSkip: this.canSkip,
      hider: null,
      seeker: null,
    };
    if (this.hiderCtl && this.player) {
      const ai = this.aiSeeker;
      const can = this.abilities;
      const lock = ai?.lock && ai.lock.target === this.player ? ai.lock : null;
      const scanning = phase === "observe" || phase === "hunt";
      hud.hider = {
        ...this.hiderCtl.hud(can),
        suspicion: clamp(this.player.suspicion, 0, 1),
        danger: lock ? "lock" : scanning && ai?.gazing === this.player ? "gaze" : "none",
        lock: lock ? clamp(1 - lock.t / BALANCE.aiSeeker.lockTime, 0, 1) : 0,
        seekerDist: dist2(this.player.x, this.player.z, this.seekerAvatar.x, this.seekerAvatar.z),
        seekerAmmo: ai?.sniper.total ?? 0,
        seekerActive: scanning,
      };
    }
    if (this.seekerCtl) {
      const blind = phase === "camouflage" || phase === "deploy";
      const s = this.seekerCtl.hud(blind, hunting && !this.ending);
      s.captured = this.stats.realHits;
      s.clonesPopped = this.stats.decoyHits;
      hud.seeker = s;
    }
    this.deps.ui.set({ match: hud });
  }

  /** Ảnh chụp trạng thái cho kiểm thử tự động. */
  debugState() {
    return {
      phase: this.phase,
      phaseTime: this.phaseTime,
      role: this.cfg.rules.role,
      ammo: this.seekerSniper.total,
      ending: this.ending?.winner ?? null,
      player: this.player
        ? {
            x: this.player.x,
            y: this.player.y,
            z: this.player.z,
            yaw: this.player.ctrl.yaw,
            camo: this.player.camo.active,
            quality: this.player.camo.quality,
            suspicion: this.player.suspicion,
            pose: this.player.pose,
            painted: this.player.paintStats?.coverage ?? 0,
            painting: this.hiderCtl?.painting ?? false,
          }
        : null,
      seeker: this.seekerCtl ? { tower: this.seekerCtl.towerIndex, yaw: this.seekerCtl.yaw, pitch: this.seekerCtl.pitch, zoom: this.seekerCtl.zoomIndex, view: this.seekerCtl.view } : null,
      seekerAt: { x: this.seekerAvatar.x, y: this.seekerAvatar.y, z: this.seekerAvatar.z, speed: this.seekerAvatar.ctrl.speed },
      teams: this.teams.map((t) => ({
        name: t.name,
        captured: t.captured,
        real: { x: t.real.x, y: t.real.y, z: t.real.z },
        clones: t.clones.slots.map((s) => ({ state: s.state, x: s.char?.x ?? null, z: s.char?.z ?? null, pose: s.char?.pose ?? null, painted: s.char?.paintStats?.coverage ?? 0, speed: s.char?.ctrl.speed ?? 0 })),
      })),
      towers: this.cfg.map.towers,
    };
  }

  /** Dùng cho kiểm thử: hướng ống ngắm của người chơi vào một điểm. */
  debugAimAt(x: number, y: number, z: number) {
    const sk = this.seekerCtl;
    if (!sk) return false;
    const e = sk.eye;
    const dx = x - e.x;
    const dy = y - e.y;
    const dz = z - e.z;
    sk.yaw = Math.atan2(dx, dz);
    sk.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    return true;
  }

  /** Dùng cho kiểm thử: đặt Seeker (người chơi hoặc máy) tại một điểm trên mặt đất. */
  debugSeekerPlace(x: number, z: number, yaw = this.seekerAvatar.ctrl.yaw) {
    if (this.seekerAvatar.frozen) return false;
    this.seekerAvatar.place(x, z, yaw);
    if (this.seekerCtl) this.seekerCtl.yaw = yaw;
    return true;
  }

  dispose() {
    const { vfx, ui } = this.deps;
    this.hiderCtl?.dispose();
    this.aiSeeker?.dispose();
    this.rifle.dispose();
    for (const ch of this.chars) {
      vfx.setMarker(ch, 0);
      ch.dispose();
    }
    this.chars.length = 0;
    this.bodyList.length = 0;
    this.actors.removeFromParent();
    vfx.clear();
    ui.clearTransient();
  }
}
