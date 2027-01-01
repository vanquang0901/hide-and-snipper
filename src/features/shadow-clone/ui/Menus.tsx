import { useState, type ReactNode } from "react";
import { CharacterCustomization, type LookField } from "../character/CharacterCustomization";
import { CHARACTER_PRESETS, getPreset, type CharacterLook } from "../config/characters";
import { GAME_MODES, getMode } from "../config/modes";
import type { RoleChoice } from "../core/types";
import type { Flow, Selection, UIState } from "../core/UIManager";
import type { MapId } from "../world/MapBuilder";
import { MAPS } from "../world/maps";
import { css, useUI } from "./useUI";

// ---------------------------------------------------------------------------- phần dùng chung

export function Btn({
  children,
  onClick,
  kind = "soft",
  disabled,
  back,
  className = "",
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  kind?: "primary" | "soft" | "ghost" | "danger";
  disabled?: boolean;
  back?: boolean;
  className?: string;
  title?: string;
}) {
  const ui = useUI();
  return (
    <button
      type="button"
      title={title}
      className={`sc-btn sc-btn--${kind} ${className}`}
      disabled={disabled}
      onPointerEnter={() => ui.dispatch({ type: "sfx", id: "uiHover" })}
      onClick={() => {
        ui.dispatch({ type: "sfx", id: back ? "uiBack" : "uiClick" });
        onClick();
      }}
    >
      {children}
    </button>
  );
}

function Stars({ n, max = 5 }: { n: number; max?: number }) {
  return (
    <span className="sc-stars" aria-label={`Độ khó ${n}/${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < n ? "on" : ""} />
      ))}
    </span>
  );
}

function Header({ step, title, subtitle, onBack }: { step?: string; title: string; subtitle?: string; onBack: () => void }) {
  return (
    <header className="sc-head">
      <Btn kind="ghost" back onClick={onBack} className="sc-head__back">
        ← Quay lại
      </Btn>
      <div className="sc-head__title">
        {step && <span className="sc-head__step">{step}</span>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------- menu chính

export function MainMenu({ error }: { error: string | null }) {
  const ui = useUI();
  return (
    <div className="sc-menu">
      <div className="sc-menu__left">
        <div className="sc-logo">
          <span className="sc-logo__eyebrow">TRỐN TÌM · BẮN TỈA · ĐÁNH LỪA</span>
          <h1>
            <span>SHADOW</span>
            <span>CLONE</span>
          </h1>
          <span className="sc-logo__tag">The Ultimate Hide &amp; Seek</span>
        </div>
        <nav className="sc-menu__nav">
          <Btn kind="primary" className="sc-btn--xl" onClick={() => ui.begin("play", false, "character")}>
            <b>▶ CHƠI</b>
            <small>Đấu với AI · chọn vai Hider hoặc Seeker</small>
          </Btn>
          <Btn className="sc-btn--lg" onClick={() => ui.begin("play", true, "character")}>
            <b>🎓 LUYỆN TẬP</b>
            <small>AI nhẹ tay hơn, có gợi ý</small>
          </Btn>
          <div className="sc-menu__row">
            <Btn onClick={() => ui.begin("browse", false, "character")}>🧑‍🎤 Nhân vật</Btn>
            <Btn onClick={() => ui.begin("browse", false, "map")}>🗺️ Bản đồ</Btn>
          </div>
          <div className="sc-menu__row">
            <Btn onClick={() => ui.modal("howto")}>❓ Cách chơi</Btn>
            <Btn onClick={() => ui.modal("settings")}>⚙️ Cài đặt</Btn>
            <Btn onClick={() => ui.modal("credits")}>✨ Giới thiệu</Btn>
          </div>
        </nav>
        {error && <p className="sc-error">Có lỗi khi vào trận: {error}</p>}
      </div>
      <div className="sc-menu__caption">
        <b>Hình nhân trắng</b>
        <span>Làm Hider, bạn là một hình nhân trắng trơn: tự tay vẽ màu cảnh vật lên mình để biến mất.</span>
      </div>
      <footer className="sc-menu__foot">Chơi một mình với AI · không cần tài khoản · v1.0</footer>
    </div>
  );
}

// ---------------------------------------------------------------------------- chọn nhân vật

export function CharacterScreen({ selection, flow }: { selection: Selection; flow: Flow }) {
  const ui = useUI();
  const [tab, setTab] = useState("hair");
  const preset = getPreset(selection.presetId);
  const look = selection.look;
  const group = CharacterCustomization.groups.find((g) => g.id === tab) ?? CharacterCustomization.groups[0];
  const custom = CharacterCustomization.isCustomized(look, preset);
  const set = <K extends LookField>(field: K, value: CharacterLook[K]) => {
    const next = CharacterCustomization.patch(look, field, value);
    if (next !== look) ui.select({ look: next });
  };

  return (
    <div className="sc-screen sc-screen--right">
      <Header
        step={flow === "play" ? "Bước 1 / 3" : undefined}
        title="Chọn nhân vật"
        subtitle="Diện mạo của bạn khi làm Seeker. Làm Hider thì ai cũng là hình nhân trắng để tự vẽ."
        onBack={() => ui.go("menu")}
      />
      <div className="sc-namecard">
        <b>{preset.name}</b>
        <span>
          {preset.title}
          {custom ? " · đã tuỳ biến" : ""}
        </span>
        <p>{preset.bio}</p>
      </div>
      <aside className="sc-panel sc-panel--char">
        <div className="sc-presets">
          {CHARACTER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`sc-preset${p.id === preset.id ? " on" : ""}`}
              onClick={() => {
                ui.dispatch({ type: "sfx", id: "uiClick" });
                ui.select({ presetId: p.id, look: CharacterCustomization.fromPreset(p) });
              }}
            >
              <span className="sc-preset__face" style={{ background: css(p.skin) }}>
                <i className="sc-preset__hair" style={{ background: css(p.hairColor) }} />
                <i className="sc-preset__body" style={{ background: css(p.top) }} />
              </span>
              <b>{p.name}</b>
              <small>{p.gender === "female" ? "Nữ" : "Nam"}</small>
            </button>
          ))}
        </div>
        <div className="sc-tabs">
          {CharacterCustomization.groups.map((g) => (
            <button key={g.id} type="button" className={g.id === group.id ? "on" : ""} onClick={() => setTab(g.id)}>
              <span>{g.icon}</span> {g.label}
            </button>
          ))}
        </div>
        <div className="sc-custom">
          {group.styles && (
            <div className="sc-chips">
              {group.styles.options.map((o) => {
                const field = group.styles!.field;
                return (
                  <button
                    key={o.value}
                    type="button"
                    className={look[field] === o.value ? "on" : ""}
                    onClick={() => set(field, o.value as never)}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}
          {group.colors.map((row) => (
            <div key={row.field} className="sc-swatches">
              <label>{row.label}</label>
              <div>
                {row.palette.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`${row.label} ${css(c)}`}
                    className={look[row.field] === c ? "on" : ""}
                    style={{ background: css(c) }}
                    onClick={() => set(row.field, c as never)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="sc-panel__foot">
          <Btn kind="ghost" onClick={() => ui.select({ look: CharacterCustomization.random() })}>
            🎲 Ngẫu nhiên
          </Btn>
          <Btn kind="ghost" disabled={!custom} onClick={() => ui.select({ look: CharacterCustomization.fromPreset(preset) })}>
            ↺ Mặc định
          </Btn>
          {flow === "play" ? (
            <Btn kind="primary" onClick={() => ui.go("map")}>
              Tiếp tục →
            </Btn>
          ) : (
            <Btn kind="primary" onClick={() => ui.go("menu")}>
              Xong
            </Btn>
          )}
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------- chọn bản đồ

const DIFF_LABEL = ["", "Dễ", "Vừa", "Khó", "Rất khó", "Cao thủ"];

export function MapScreen({ selection, flow }: { selection: Selection; flow: Flow }) {
  const ui = useUI();
  const map = MAPS.find((m) => m.id === selection.mapId) ?? MAPS[0];
  return (
    <div className="sc-screen sc-screen--left">
      <Header
        step={flow === "play" ? "Bước 2 / 3" : undefined}
        title="Chọn bản đồ"
        subtitle="Cảnh đang xoay phía sau là bản đồ thật bạn sẽ chơi."
        onBack={() => ui.go(flow === "play" ? "character" : "menu")}
      />
      <aside className="sc-panel sc-panel--map">
        <div className="sc-maps">
          {MAPS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`sc-mapcard${m.id === map.id ? " on" : ""}`}
              style={{ ["--a" as string]: css(m.swatch[0]), ["--b" as string]: css(m.swatch[1]), ["--c" as string]: css(m.swatch[2]) }}
              onClick={() => {
                ui.dispatch({ type: "sfx", id: "uiClick" });
                ui.select({ mapId: m.id as MapId });
              }}
            >
              <span className="sc-mapcard__art">
                <em>{m.icon}</em>
              </span>
              <b>{m.name}</b>
              <Stars n={m.difficulty} />
            </button>
          ))}
        </div>
        <div className="sc-mapinfo">
          <div className="sc-mapinfo__head">
            <h3>
              {map.icon} {map.name}
            </h3>
            <span>{map.subtitle}</span>
          </div>
          <p>{map.description}</p>
          <dl>
            <div>
              <dt>Độ khó</dt>
              <dd>
                <Stars n={map.difficulty} /> {DIFF_LABEL[map.difficulty]}
              </dd>
            </div>
            <div>
              <dt>Kích thước</dt>
              <dd>
                {map.hx * 2} × {map.hz * 2} m · 3 đài quan sát
              </dd>
            </div>
          </dl>
          <div className="sc-mapinfo__spots">
            <span>Chỗ nấp nổi bật</span>
            <ul>
              {map.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="sc-panel__foot">
          {flow === "play" ? (
            <Btn kind="primary" onClick={() => ui.go("mode")}>
              Chọn {map.name} →
            </Btn>
          ) : (
            <>
              <Btn kind="ghost" back onClick={() => ui.go("menu")}>
                Về menu
              </Btn>
              <Btn kind="primary" onClick={() => ui.begin("play", false, "mode")}>
                Chơi ở đây →
              </Btn>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------- chọn chế độ

const ROLES: { id: RoleChoice; icon: string; name: string; text: string }[] = [
  { id: "hider", icon: "🥷", name: "Hider", text: "Chọn dáng, tự vẽ nguỵ trang, bày phân thân" },
  { id: "seeker", icon: "🎯", name: "Seeker", text: "Đi lùng khắp nơi, tìm ra người thật" },
  { id: "random", icon: "🎲", name: "Ngẫu nhiên", text: "Để số phận quyết định" },
];

export function ModeScreen({ selection, practice }: { selection: Selection; practice: boolean }) {
  const ui = useUI();
  const mode = getMode(selection.modeId);
  const map = MAPS.find((m) => m.id === selection.mapId) ?? MAPS[0];
  return (
    <div className="sc-screen sc-screen--left">
      <Header step="Bước 3 / 3" title="Chế độ & vai" subtitle={`${map.icon} ${map.name} · ${getPreset(selection.presetId).name}`} onBack={() => ui.go("map")} />
      <aside className="sc-panel sc-panel--mode">
        <div className="sc-modes">
          {GAME_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`sc-modecard${m.id === mode.id ? " on" : ""}`}
              style={{ ["--accent" as string]: css(m.accent) }}
              onClick={() => {
                ui.dispatch({ type: "sfx", id: "uiClick" });
                ui.select({ modeId: m.id });
              }}
            >
              <em>{m.icon}</em>
              <b>{m.name}</b>
              <small>{m.tagline}</small>
            </button>
          ))}
        </div>
        <div className="sc-modeinfo" style={{ ["--accent" as string]: css(mode.accent) }}>
          <p>{mode.description}</p>
          <ul>
            {mode.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        <div className="sc-roles">
          {ROLES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={selection.role === r.id ? "on" : ""}
              onClick={() => {
                ui.dispatch({ type: "sfx", id: "uiClick" });
                ui.select({ role: r.id });
              }}
            >
              <em>{r.icon}</em>
              <b>{r.name}</b>
              <small>{r.text}</small>
            </button>
          ))}
        </div>
        <label className="sc-check">
          <input type="checkbox" checked={practice} onChange={(e) => ui.set({ practice: e.target.checked })} />
          <span>
            <b>Luyện tập</b> — AI dễ hơn, thêm thời gian; Seeker có thêm đạn và phím gợi ý (H)
          </span>
        </label>
        <div className="sc-panel__foot">
          <Btn kind="primary" className="sc-btn--xl sc-btn--go" onClick={() => ui.dispatch({ type: "start" })}>
            <b>BẮT ĐẦU TRẬN</b>
          </Btn>
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------- tải trận

export function LoadingScreen({ loading }: { loading: UIState["loading"] }) {
  return (
    <div className="sc-loading">
      <div className="sc-loading__logo">
        <span>SHADOW</span>
        <span>CLONE</span>
      </div>
      <div className="sc-loading__bar">
        <i style={{ width: `${Math.round(loading.progress * 100)}%` }} />
      </div>
      <p className="sc-loading__label">{loading.label}</p>
      <p className="sc-loading__tip">
        <b>Mẹo:</b> {loading.tip}
      </p>
    </div>
  );
}
