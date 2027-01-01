import { CHARACTER_PRESETS, lookOf, type CharacterLook } from "../config/characters";
import type { GameModeId } from "../config/modes";
import type { PoseId } from "../config/poses";
import type { CloneSlotState } from "../gameplay/CloneSystem";
import type { Tone } from "../gameplay/context";
import type { MapId } from "../world/MapBuilder";
import { DEFAULT_SETTINGS, type MatchPhase, type PaintTool, type Role, type RoleChoice, type SeekerView, type Settings } from "./types";

export type Screen = "menu" | "character" | "map" | "mode" | "loading" | "match" | "result";
export type Modal = "settings" | "credits" | "howto" | "pause" | null;
/** play = luồng vào trận; browse = chỉ ghé xem từ menu chính. */
export type Flow = "play" | "browse";

export interface Selection {
  presetId: string;
  look: CharacterLook;
  mapId: MapId;
  modeId: GameModeId;
  role: RoleChoice;
}

export interface CloneHud {
  index: number;
  state: CloneSlotState;
  cooldown: number;
  selected: boolean;
}

export interface PlacingHud {
  index: number;
  ok: boolean;
  reason: string;
}

/** Trạng thái bảng vẽ nguỵ trang (chỉ có khi đang mở). */
export interface PaintHud {
  color: string;
  tool: PaintTool;
  /** Chỉ số cỡ cọ trong `BRUSH_SIZES`. */
  size: number;
  /** Những màu vừa dùng / vừa hút từ cảnh vật. */
  recent: string[];
  /** Màu của vật thể và nền đất ngay quanh chỗ đang đứng. */
  nearby: string[];
  canUndo: boolean;
}

export type PaintAction =
  | { kind: "open" }
  | { kind: "close" }
  | { kind: "color"; hex: number }
  | { kind: "tool"; tool: PaintTool }
  | { kind: "size"; size: number }
  | { kind: "fill" }
  | { kind: "clear" }
  | { kind: "undo" }
  /** Xoay góc nhìn quanh nhân vật một góc (radian, dương = sang phải). */
  | { kind: "turn"; angle: number };

export interface HiderHud {
  camoActive: boolean;
  camoLabel: string;
  camoA: string;
  camoB: string;
  /** 0..1 độ khớp màu với môi trường lúc này. */
  camoQuality: number;
  camoPrompt: string;
  pose: PoseId;
  /** Bảng vẽ đang mở thì có dữ liệu; đóng thì null. */
  paint: PaintHud | null;
  /** 0..1 phần cơ thể đã được sơn vẽ. */
  painted: number;
  clones: CloneHud[];
  placing: PlacingHud | null;
  ghostRun: { enabled: boolean; cooldown: number; max: number };
  swap: { enabled: boolean; cooldown: number; max: number; charges: number };
  crouching: boolean;
  /** 0..1 mức bị AI Seeker nghi ngờ. */
  suspicion: number;
  danger: "none" | "gaze" | "lock";
  /** 0..1 tiến độ khoá mục tiêu. */
  lock: number;
  /** Khoảng cách tới Seeker (m). */
  seekerDist: number;
  seekerAmmo: number;
  seekerActive: boolean;
}

export interface SeekerHud {
  mag: number;
  magSize: number;
  reserve: number;
  /** -1 nếu không nạp; 0..1 tiến độ nạp đạn. */
  reload: number;
  /** 0..1: 1 = sẵn sàng bắn. */
  ready: number;
  zoom: number;
  zoomLevels: readonly number[];
  view: SeekerView;
  views: SeekerView[];
  /** Đài quan sát đang đứng (-1 = đang đi bộ dưới đất). */
  towerIndex: number;
  towers: string[];
  switchCooldown: number;
  /** Chế độ này có cho bắn khi tắt ống ngắm không. */
  hipFire: boolean;
  breath: number;
  holding: boolean;
  hover: { dist: number; focus: number; mark: number } | null;
  highlight: boolean;
  captured: number;
  clonesPopped: number;
  blind: boolean;
  canFire: boolean;
  /** Độ nảy tâm ngắm sau phát bắn (0..1), để giao diện rung theo. */
  kick: number;
}

export interface MatchHud {
  role: Role;
  phase: MatchPhase;
  phaseIndex: number;
  phaseLabel: string;
  phaseHint: string;
  timeLeft: number;
  timeTotal: number;
  countUp: boolean;
  modeName: string;
  mapName: string;
  practice: boolean;
  hidersLeft: number;
  hidersTotal: number;
  canSkip: boolean;
  hider: HiderHud | null;
  seeker: SeekerHud | null;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  icon: string;
  tone: Tone;
}

export interface Toast {
  id: number;
  text: string;
  tone: Tone;
  life: number;
}

export interface HitMarker {
  id: number;
  kind: "clone" | "real" | "miss";
}

export interface ResultHider {
  name: string;
  isPlayer: boolean;
  captured: boolean;
  decoysLost: number;
  clonesLeft: number;
  color: string;
}

export interface MatchResult {
  won: boolean;
  winner: "hiders" | "seeker";
  role: Role;
  title: string;
  reason: string;
  stars: number;
  duration: number;
  mapName: string;
  modeName: string;
  practice: boolean;
  stats: { label: string; value: string; icon: string }[];
  hiders: ResultHider[];
}

export interface UIState {
  screen: Screen;
  modal: Modal;
  flow: Flow;
  practice: boolean;
  selection: Selection;
  settings: Settings;
  loading: { progress: number; label: string; tip: string };
  match: MatchHud | null;
  banner: Banner | null;
  countdown: number;
  toasts: Toast[];
  hit: HitMarker | null;
  result: MatchResult | null;
  locked: boolean;
  ready: boolean;
  error: string | null;
}

export type UICommand =
  | { type: "start" }
  | { type: "rematch" }
  | { type: "lobby" }
  | { type: "resume" }
  | { type: "pause" }
  | { type: "skipPhase" }
  | { type: "paint"; action: PaintAction }
  | { type: "pose"; id: PoseId }
  | { type: "gesture" }
  | { type: "sfx"; id: "uiClick" | "uiHover" | "uiBack" };

const STORE_KEY = "shadow-clone:v1";

interface Saved {
  selection?: Partial<Selection>;
  settings?: Partial<Settings>;
}

function load(): Saved {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : {};
  } catch {
    return {};
  }
}

/**
 * Kho trạng thái giao diện. Engine ghi vào đây (HUD, pha trận, kết quả); React đọc bằng
 * useSyncExternalStore. Giao diện gửi lệnh ngược lại qua `dispatch`.
 */
export class UIManager {
  private state: UIState;
  private listeners = new Set<() => void>();
  private nextId = 1;
  private bannerLife = 0;
  private hitLife = 0;
  onCommand: ((cmd: UICommand) => void) | null = null;
  onSelection: ((s: Selection, prev: Selection) => void) | null = null;
  onSettings: ((s: Settings) => void) | null = null;
  onScreen: ((screen: Screen, prev: Screen) => void) | null = null;

  constructor() {
    const saved = load();
    const preset = CHARACTER_PRESETS.find((p) => p.id === saved.selection?.presetId) ?? CHARACTER_PRESETS[0];
    this.state = {
      screen: "menu",
      modal: null,
      flow: "play",
      practice: false,
      selection: {
        presetId: preset.id,
        look: { ...lookOf(preset), ...(saved.selection?.look ?? {}) },
        mapId: saved.selection?.mapId ?? "village",
        modeId: saved.selection?.modeId ?? "triple",
        role: saved.selection?.role ?? "hider",
      },
      settings: { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) },
      loading: { progress: 0, label: "", tip: "" },
      match: null,
      banner: null,
      countdown: 0,
      toasts: [],
      hit: null,
      result: null,
      locked: false,
      ready: false,
      error: null,
    };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getState = () => this.state;

  set(patch: Partial<UIState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private persist() {
    try {
      const { selection, settings } = this.state;
      localStorage.setItem(STORE_KEY, JSON.stringify({ selection, settings } satisfies Saved));
    } catch {
      /* chế độ riêng tư: bỏ qua */
    }
  }

  dispatch(cmd: UICommand) {
    this.onCommand?.(cmd);
  }

  go(screen: Screen) {
    const prev = this.state.screen;
    if (prev === screen) return;
    this.set({ screen, modal: null });
    this.onScreen?.(screen, prev);
  }

  /** Bắt đầu một luồng từ menu chính. */
  begin(flow: Flow, practice: boolean, screen: Screen) {
    this.set({ flow, practice });
    this.go(screen);
  }

  modal(modal: Modal) {
    this.set({ modal });
  }

  select(patch: Partial<Selection>) {
    const prev = this.state.selection;
    const selection = { ...prev, ...patch };
    this.set({ selection });
    this.persist();
    this.onSelection?.(selection, prev);
  }

  settings(patch: Partial<Settings>) {
    const settings = { ...this.state.settings, ...patch };
    this.set({ settings });
    this.persist();
    this.onSettings?.(settings);
  }

  toast(text: string, tone: Tone = "info") {
    const t: Toast = { id: this.nextId++, text, tone, life: 3.4 };
    this.set({ toasts: [...this.state.toasts.slice(-3), t] });
  }

  banner(title: string, subtitle: string, icon: string, tone: Tone = "info", life = 2.8) {
    this.bannerLife = life;
    this.set({ banner: { id: this.nextId++, title, subtitle, icon, tone } });
  }

  hit(kind: HitMarker["kind"]) {
    this.hitLife = 0.55;
    this.set({ hit: { id: this.nextId++, kind } });
  }

  clearTransient() {
    this.bannerLife = 0;
    this.hitLife = 0;
    this.set({ toasts: [], banner: null, hit: null, countdown: 0 });
  }

  /** Hết hạn toast / banner. Gọi mỗi khung hình với thời gian thực. */
  tick(dt: number) {
    const s = this.state;
    let patch: Partial<UIState> | null = null;
    if (s.toasts.length) {
      let expired = false;
      for (const t of s.toasts) {
        t.life -= dt;
        if (t.life <= 0) expired = true;
      }
      if (expired) patch = { toasts: s.toasts.filter((t) => t.life > 0) };
    }
    if (s.banner) {
      this.bannerLife -= dt;
      if (this.bannerLife <= 0) patch = { ...(patch ?? {}), banner: null };
    }
    if (s.hit) {
      this.hitLife -= dt;
      if (this.hitLife <= 0) patch = { ...(patch ?? {}), hit: null };
    }
    if (patch) this.set(patch);
  }
}
