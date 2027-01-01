import { useEffect, useRef, useState, type ReactNode } from "react";
import { getPose, POSES } from "../config/poses";
import type { PaintTool } from "../core/types";
import type { HiderHud as HiderHudData, MatchHud, PaintAction, PaintHud, SeekerHud as SeekerHudData, UIState } from "../core/UIManager";
import { clock, useUI } from "./useUI";

const PHASES = ["Nhận vai", "Chuẩn bị", "Nguỵ trang", "Phân thân", "Quan sát", "Săn tìm"];
const VIEW_LABEL = { scope: "Qua ống ngắm", shoulder: "Mắt thường (tắt ống ngắm)", overview: "Từ trên cao" } as const;

/** Bảng màu có sẵn: cỏ cây, đất gỗ, đá xám, cát gạch, nước và vài màu đèn neon. */
const PALETTE = [
  "#a8d26a", "#6cbd4e", "#4f9a3d", "#2f6b35", "#d9b98a", "#b5895a",
  "#8a6a48", "#6b4a2f", "#f2f2ee", "#c9ccd4", "#8d93a3", "#4a4f5e",
  "#e8d7a0", "#e2b04a", "#d9673f", "#b8433a", "#f08a9b", "#ff3d9a",
  "#4fb3e8", "#2d6fb7", "#2fd6c3", "#8e6cff", "#1d2030", "#0b0d18",
];
const TOOLS: { id: PaintTool; icon: string; label: string }[] = [
  { id: "brush", icon: "🖌️", label: "Cọ" },
  { id: "eraser", icon: "🧽", label: "Tẩy" },
  { id: "pipette", icon: "💧", label: "Hút màu" },
  { id: "orbit", icon: "🔄", label: "Xoay" },
];
const BRUSH_PX = [16, 28, 46];

export function Hud({ state, hud }: { state: UIState; hud: MatchHud }) {
  const ui = useUI();
  const [dismissed, setDismissed] = useState(false);
  const locked = state.locked;
  const [wasLocked, setWasLocked] = useState(locked);
  if (wasLocked !== locked) {
    // Khoá chuột vừa đổi trạng thái: lần mất khoá kế tiếp phải hiện lại lời nhắc.
    setWasLocked(locked);
    if (locked) setDismissed(false);
  }

  const urgent = hud.phase === "hunt" && !hud.countUp && hud.timeLeft <= 15;
  const scoped = hud.seeker?.view === "scope" && !hud.seeker.blind;
  const painting = !!hud.hider?.paint;
  return (
    <div className={`sc-hud sc-hud--${hud.role}${scoped ? " sc-hud--scoped" : ""}${painting ? " sc-hud--painting" : ""}`}>
      {hud.seeker && <SeekerView s={hud.seeker} phase={hud.phase} hit={state.hit} />}
      {hud.hider && <Danger h={hud.hider} />}

      <div className="sc-top">
        <div className="sc-top__left">
          <span className={`sc-role sc-role--${hud.role}`}>{hud.role === "hider" ? "🥷 HIDER" : "🎯 SEEKER"}</span>
          <span className="sc-top__meta">
            {hud.modeName} · {hud.mapName}
            {hud.practice ? " · Luyện tập" : ""}
          </span>
        </div>
        <div className="sc-top__mid">
          <div className={`sc-timer${urgent ? " sc-timer--urgent" : ""}`}>
            <span className="sc-timer__phase">{hud.phaseLabel}</span>
            <b>
              {hud.countUp ? "∞ " : ""}
              {clock(hud.timeLeft)}
            </b>
          </div>
          <ol className="sc-steps">
            {PHASES.map((p, i) => (
              <li key={p} className={i < hud.phaseIndex ? "done" : i === hud.phaseIndex ? "on" : ""} title={p} />
            ))}
          </ol>
          {state.settings.hints && hud.phaseHint && <p className="sc-hint">{hud.phaseHint}</p>}
          {hud.canSkip && (
            <button type="button" className="sc-skip" onClick={() => ui.dispatch({ type: "skipPhase" })}>
              <kbd>Enter</kbd> Sẵn sàng, bỏ qua
            </button>
          )}
        </div>
        <div className="sc-top__right">
          <span className="sc-count">
            <small>Hider còn lại</small>
            <b>
              {Array.from({ length: hud.hidersTotal }, (_, i) => (
                <i key={i} className={i < hud.hidersLeft ? "on" : ""} />
              ))}
            </b>
          </span>
          <button type="button" className="sc-pausebtn" aria-label="Tạm dừng" onClick={() => ui.dispatch({ type: "pause" })}>
            ❚❚
          </button>
        </div>
      </div>

      {state.banner && (
        <div key={`banner-${state.banner.id}`} className={`sc-banner sc-banner--${state.banner.tone}`}>
          <em>{state.banner.icon}</em>
          <div>
            <b>{state.banner.title}</b>
            {state.banner.subtitle && <span>{state.banner.subtitle}</span>}
          </div>
        </div>
      )}
      {state.countdown > 0 && (
        <div key={`count-${state.countdown}`} className="sc-countdown">
          {state.countdown}
        </div>
      )}
      <div className="sc-toasts">
        {state.toasts.map((t) => (
          <div key={t.id} className={`sc-toast sc-toast--${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>

      {hud.hider && <HiderHud h={hud.hider} phaseIndex={hud.phaseIndex} />}
      {hud.seeker && <SeekerHud s={hud.seeker} practice={hud.practice} />}

      {!locked && !dismissed && !painting && state.modal === null && (
        <button
          type="button"
          className="sc-clicktoplay"
          onClick={() => {
            setDismissed(true);
            ui.dispatch({ type: "resume" });
          }}
        >
          <b>🖱️ Nhấp chuột để điều khiển</b>
          <span>Esc để tạm dừng · nếu chuột không khoá được: giữ chuột trái hoặc phải rồi kéo để xoay (hoặc dùng phím mũi tên), bấm không kéo để thao tác</span>
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------- Hider

function Danger({ h }: { h: HiderHudData }) {
  if (h.danger === "none") return null;
  return (
    <div className={`sc-danger sc-danger--${h.danger}`}>
      <div className="sc-danger__tag">
        {h.danger === "lock" ? (
          <>
            <b>⚠ ĐANG BỊ NGẮM BẮN</b>
            <span>Đứng im hoặc đánh lạc hướng ngay!</span>
            <i>
              <u style={{ width: `${Math.round(h.lock * 100)}%` }} />
            </i>
          </>
        ) : (
          <>
            <b>👁 Seeker đang nhìn về phía bạn</b>
            <span>Đừng nhúc nhích</span>
          </>
        )}
      </div>
    </div>
  );
}

function Key({ k }: { k: string }) {
  return <kbd className="sc-key">{k}</kbd>;
}

function HiderHud({ h, phaseIndex }: { h: HiderHudData; phaseIndex: number }) {
  const camoOpen = phaseIndex >= 2;
  const clonesOpen = phaseIndex >= 3;
  const p = h.placing;
  const pose = getPose(h.pose);
  const painted = Math.round(h.painted * 100);
  if (h.paint) return <PaintPanel h={h} paint={h.paint} />;
  return (
    <>
      <div className="sc-side sc-side--left">
        <div className="sc-card sc-seekerinfo">
          <small>Seeker (AI)</small>
          <b>{h.seekerActive ? `👣 Cách bạn ${Math.round(h.seekerDist)} m` : "😴 Chưa bắt đầu đi tìm"}</b>
          <span className="sc-bullets sc-bullets--mini">
            {Array.from({ length: Math.min(h.seekerAmmo, 12) }, (_, i) => (
              <i key={i} />
            ))}
            <em>{h.seekerAmmo} viên</em>
          </span>
        </div>
        <div className="sc-card sc-suspicion">
          <small>Mức bị nghi ngờ</small>
          <i>
            <u style={{ width: `${Math.round(h.suspicion * 100)}%` }} className={h.suspicion > 0.66 ? "hot" : h.suspicion > 0.33 ? "warm" : ""} />
          </i>
        </div>
      </div>

      {p && (
        <div className={`sc-placing${p.ok ? "" : " sc-placing--bad"}`}>
          <b>Đặt phân thân #{p.index + 1} · đứng im tại chỗ</b>
          <span>{p.ok ? "Chuột trái để đặt: nó chép y dáng và màu vẽ của bạn lúc này" : p.reason} · chuột phải huỷ</span>
        </div>
      )}
      {!p && camoOpen && (
        <div className="sc-prompt sc-prompt--row">
          <span>
            <Key k="B" /> Mở bảng màu để vẽ
          </span>
          {h.camoPrompt && (
            <span>
              <Key k="E" /> {h.camoPrompt}
            </span>
          )}
        </div>
      )}

      <div className="sc-bar">
        <div className={`sc-ability sc-ability--camo${h.camoActive || painted > 2 ? " on" : ""}${camoOpen ? "" : " locked"}`}>
          <Key k="B" />
          <div className="sc-ability__body">
            <b>Nguỵ trang</b>
            <span>{!camoOpen ? "Mở ở pha Nguỵ trang" : painted > 2 ? `Tự vẽ ${painted}%${h.camoActive ? ` + ${h.camoLabel}` : ""}` : h.camoLabel}</span>
            <i className="sc-meter">
              <u style={{ width: `${Math.round(h.camoQuality * 100)}%` }} />
            </i>
          </div>
          <span className="sc-ability__swatch" style={{ background: `linear-gradient(135deg, ${h.camoA} 50%, ${h.camoB} 50%)` }} />
        </div>
        <div className={`sc-ability sc-ability--pose${h.pose !== "stand" ? " on" : ""}`}>
          <Key k="Z" />
          <div className="sc-ability__body">
            <b>Tư thế</b>
            <span>
              {pose.icon} {pose.name}
            </span>
          </div>
        </div>

        {h.clones.map((c) => {
          const cd = c.cooldown > 0;
          const label = !clonesOpen ? "Chưa mở" : c.state === "destroyed" ? "Đã bị bắn" : c.state === "active" ? "Đang đứng im" : "Sẵn sàng đặt";
          return (
            <div
              key={c.index}
              className={`sc-ability sc-ability--clone sc-ability--${c.state}${c.selected && clonesOpen ? " sel" : ""}${clonesOpen ? "" : " locked"}`}
            >
              <Key k={String(c.index + 1)} />
              <div className="sc-ability__body">
                <b>Phân thân {c.index + 1}</b>
                <span>{cd ? `Hồi ${c.cooldown.toFixed(1)}s` : label}</span>
              </div>
              <span className="sc-ability__dot" />
            </div>
          );
        })}

        {h.ghostRun.enabled && (
          <div className={`sc-ability sc-ability--skill${h.ghostRun.cooldown > 0 ? " cd" : ""}${clonesOpen ? "" : " locked"}`}>
            <Key k="G" />
            <div className="sc-ability__body">
              <b>Chạy Ma</b>
              <span>{h.ghostRun.cooldown > 0 ? `Hồi ${h.ghostRun.cooldown.toFixed(0)}s` : "Phân thân lao đi"}</span>
              <i className="sc-meter">
                <u style={{ width: `${Math.round((1 - h.ghostRun.cooldown / h.ghostRun.max) * 100)}%` }} />
              </i>
            </div>
          </div>
        )}
        {h.swap.enabled && (
          <div className={`sc-ability sc-ability--skill${h.swap.cooldown > 0 || h.swap.charges <= 0 ? " cd" : ""}${clonesOpen ? "" : " locked"}`}>
            <Key k="F" />
            <div className="sc-ability__body">
              <b>Hoán Đổi ×{h.swap.charges}</b>
              <span>{h.swap.charges <= 0 ? "Hết lượt" : h.swap.cooldown > 0 ? `Hồi ${h.swap.cooldown.toFixed(0)}s` : "Đổi chỗ với phân thân"}</span>
              <i className="sc-meter">
                <u style={{ width: `${Math.round((1 - h.swap.cooldown / h.swap.max) * 100)}%` }} />
              </i>
            </div>
          </div>
        )}
      </div>

      <div className="sc-keys">
        <span>
          <Key k="WASD" /> trượt
        </span>
        <span>
          <Key k="Shift" /> nhanh
        </span>
        <span>
          <Key k="Z" /> tư thế
        </span>
        <span>
          <Key k="Space" /> nhảy
        </span>
        <span>
          <Key k="X" /> thu phân thân
        </span>
      </div>
    </>
  );
}

/** Nút trong bảng vẽ: không giành tiêu điểm bàn phím, để phím tắt của game vẫn chạy. */
function PanelButton({ on, title, className, onClick, children }: { on?: boolean; title?: string; className?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={title} className={`${className ?? ""}${on ? " on" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}

function PaintPanel({ h, paint }: { h: HiderHudData; paint: PaintHud }) {
  const ui = useUI();
  const ring = useRef<HTMLDivElement>(null);
  const send = (action: PaintAction) => ui.dispatch({ type: "paint", action });
  const pick = (css: string) => send({ kind: "color", hex: parseInt(css.slice(1), 16) });

  // Vòng tròn cỡ cọ chạy theo con trỏ.
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const el = ring.current;
      if (el) el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  // Con trỏ trên khung hình cho biết chuột trái đang làm gì: vẽ hay xoay.
  const orbiting = paint.tool === "orbit";
  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".sc-root canvas");
    if (!canvas) return;
    canvas.style.cursor = orbiting ? "grab" : "crosshair";
    return () => {
      canvas.style.cursor = "";
    };
  }, [orbiting]);

  const size = paint.tool === "pipette" ? 14 : BRUSH_PX[paint.size];
  const swatches = (list: string[], prefix: string) =>
    list.map((c, i) => <PanelButton key={`${prefix}${i}`} className="sc-swatch" on={c === paint.color && paint.tool === "brush"} title={c} onClick={() => pick(c)}><i style={{ background: c }} /></PanelButton>);

  return (
    <>
      <div
        ref={ring}
        className={`sc-brushring sc-brushring--${paint.tool}`}
        style={{ width: size, height: size, margin: -size / 2, borderColor: paint.tool === "brush" ? paint.color : undefined }}
      />
      <div className="sc-paint">
        <header>
          <b>🎨 Vẽ nguỵ trang</b>
          <PanelButton className="sc-paint__done" onClick={() => send({ kind: "close" })}>
            Xong <Key k="B" />
          </PanelButton>
        </header>

        <div className="sc-paint__row sc-paint__tools">
          {TOOLS.map((t) => (
            <PanelButton key={t.id} on={paint.tool === t.id} onClick={() => send({ kind: "tool", tool: t.id })}>
              <em>{t.icon}</em>
              {t.label}
            </PanelButton>
          ))}
        </div>

        <div className="sc-paint__row sc-paint__actions">
          <PanelButton title="Xoay góc nhìn sang trái (phím ←)" onClick={() => send({ kind: "turn", angle: -Math.PI / 4 })}>
            ◀ Xoay trái
          </PanelButton>
          <PanelButton title="Nhìn mặt bên kia của nhân vật" onClick={() => send({ kind: "turn", angle: Math.PI })}>
            Mặt kia
          </PanelButton>
          <PanelButton title="Xoay góc nhìn sang phải (phím →)" onClick={() => send({ kind: "turn", angle: Math.PI / 4 })}>
            Xoay phải ▶
          </PanelButton>
        </div>
        {orbiting && <p className="sc-paint__note">Đang cầm công cụ Xoay: giữ chuột trái và kéo để xoay quanh nhân vật. Chọn lại Cọ để vẽ tiếp.</p>}

        <div className="sc-paint__row sc-paint__sizes">
          <small>Cỡ cọ</small>
          {BRUSH_PX.map((px, i) => (
            <PanelButton key={px} on={paint.size === i} title={["Nhỏ", "Vừa", "To"][i]} onClick={() => send({ kind: "size", size: i })}>
              <i style={{ width: 6 + i * 6, height: 6 + i * 6 }} />
            </PanelButton>
          ))}
          <label className="sc-paint__custom" title="Chọn màu bất kỳ">
            <i style={{ background: paint.color }} />
            <input type="color" value={paint.color} onChange={(e) => pick(e.target.value)} />
          </label>
        </div>

        {paint.nearby.length > 0 && (
          <div className="sc-paint__group">
            <small>Màu cảnh vật quanh bạn</small>
            <div className="sc-swatches">{swatches(paint.nearby, "n")}</div>
          </div>
        )}
        {paint.recent.length > 0 && (
          <div className="sc-paint__group">
            <small>Vừa dùng / vừa hút</small>
            <div className="sc-swatches">{swatches(paint.recent, "r")}</div>
          </div>
        )}
        <div className="sc-paint__group">
          <small>Bảng màu</small>
          <div className="sc-swatches">{swatches(PALETTE, "p")}</div>
        </div>

        <div className="sc-paint__row sc-paint__actions">
          <PanelButton title="Phủ màu đang chọn lên toàn thân" onClick={() => send({ kind: "fill" })}>
            🪣 Phủ kín
          </PanelButton>
          <PanelButton className={paint.canUndo ? "" : "off"} title="Ctrl + Z" onClick={() => send({ kind: "undo" })}>
            ↩ Hoàn tác
          </PanelButton>
          <PanelButton onClick={() => send({ kind: "clear" })}>🧼 Xoá hết</PanelButton>
        </div>

        <div className="sc-paint__group sc-paint__score">
          <small>
            Độ hoà vào cảnh vật <b>{Math.round(h.camoQuality * 100)}%</b> · đã vẽ <b>{Math.round(h.painted * 100)}%</b>
          </small>
          <i className="sc-meter">
            <u style={{ width: `${Math.round(h.camoQuality * 100)}%` }} />
          </i>
          <p>Một màu trơn vẫn lộ dáng người: vẽ thêm mảng màu thứ hai cũng giống cảnh vật để phá dáng.</p>
        </div>

        <div className="sc-paint__group">
          <small>
            Tư thế trốn <Key k="Z" />
          </small>
          <div className="sc-poses">
            {POSES.map((p) => (
              <PanelButton key={p.id} on={p.id === h.pose} title={p.hint} onClick={() => ui.dispatch({ type: "pose", id: p.id })}>
                <em>{p.icon}</em>
                {p.name}
              </PanelButton>
            ))}
          </div>
        </div>
      </div>

      <div className="sc-keys sc-keys--paint">
        <span>
          <Key k="Chuột trái" /> {orbiting ? "kéo để xoay" : "vẽ"}
        </span>
        <span>
          <Key k="R" /> công cụ xoay
        </span>
        <span>
          <Key k="Chuột phải" /> kéo để xoay
        </span>
        <span>
          <Key k="Cuộn" /> lại gần
        </span>
        <span>
          <Key k="Q" /> <Key k="E" /> xoay người
        </span>
        <span>
          <Key k="Alt" /> + bấm: hút màu
        </span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------- Seeker

function SeekerView({ s, phase, hit }: { s: SeekerHudData; phase: MatchHud["phase"]; hit: UIState["hit"] }) {
  if (s.blind) {
    return (
      <div className="sc-blind">
        <em>🙈</em>
        <b>Bịt mắt!</b>
        <span>Các Hider đang nguỵ trang và bày phân thân…</span>
      </div>
    );
  }
  const kick = s.kick * 14;
  const hover = s.hover;
  return (
    <div className={`sc-sight sc-sight--${s.view}`} style={{ transform: `translateY(${-kick}px)` }}>
      {s.view === "scope" && (
        <>
          <div className="sc-scope" />
          <div className="sc-scope__lines">
            <i className="h" />
            <i className="v" />
            {[-3, -2, -1, 1, 2, 3].map((n) => (
              <i key={`h${n}`} className="tick" style={{ left: `calc(50% + ${n * 34}px)` }} />
            ))}
            {[1, 2, 3].map((n) => (
              <i key={`v${n}`} className="tick tick--v" style={{ top: `calc(50% + ${n * 34}px)` }} />
            ))}
          </div>
          <span className="sc-scope__zoom">×{s.zoom}</span>
        </>
      )}
      <div className={`sc-cross${hover ? " sc-cross--on" : ""}${phase === "hunt" && s.canFire && (s.view === "scope" || s.hipFire) ? "" : " sc-cross--safe"}`}>
        <i />
      </div>
      {hover && s.highlight && (
        <div className="sc-target">
          <svg viewBox="0 0 44 44" aria-hidden>
            <circle cx="22" cy="22" r="19" className="bg" />
            <circle cx="22" cy="22" r="19" className="fg" strokeDasharray={`${hover.focus * 119.4} 119.4`} />
          </svg>
          <span>
            {hover.dist.toFixed(0)} m{hover.mark === 1 ? " · 🚩 Nghi ngờ" : hover.mark === 2 ? " · ✅ Chắc là giả" : ""}
          </span>
          <small>{hover.focus >= 1 ? "Đã soi kỹ: để ý nhịp thở, cái đầu ngoái theo, bóng đổ" : "Giữ tâm ngắm để soi kỹ…"}</small>
        </div>
      )}
      {hit && (
        <div key={`hit-${hit.id}`} className={`sc-hit sc-hit--${hit.kind}`}>
          <i />
          <i />
          <i />
          <i />
          <b>{hit.kind === "real" ? "TRÚNG NGƯỜI THẬT!" : hit.kind === "clone" ? "Phân thân…" : "Trượt"}</b>
        </div>
      )}
    </div>
  );
}

function SeekerHud({ s, practice }: { s: SeekerHudData; practice: boolean }) {
  const reloading = s.reload >= 0;
  const empty = s.mag === 0 && !reloading;
  return (
    <>
      <div className="sc-side sc-side--left">
        <div className="sc-card sc-towers">
          <small>
            Vị trí · <Key k="T" /> lên / xuống đài
          </small>
          <span className={s.towerIndex < 0 ? "on" : ""}>👣 Đi bộ dưới đất</span>
          {s.towers.map((t, i) => (
            <span key={t} className={i === s.towerIndex ? "on" : ""}>
              <Key k={String(i + 1)} /> {t}
            </span>
          ))}
          {s.switchCooldown > 0 && <em>Leo tiếp sau {s.switchCooldown.toFixed(1)}s</em>}
        </div>
        <div className="sc-card sc-tally">
          <span>
            <b>{s.captured}</b> bắt được
          </span>
          <span>
            <b>{s.clonesPopped}</b> phân thân bắn nhầm
          </span>
        </div>
      </div>

      <div className="sc-side sc-side--right">
        <div className="sc-card sc-views">
          <small>
            <Key k="Chuột phải" /> bật / tắt ống ngắm
          </small>
          {s.views.map((v) => (
            <span key={v} className={v === s.view ? "on" : ""}>
              {VIEW_LABEL[v]}
            </span>
          ))}
        </div>
        {s.view === "scope" && (
          <div className="sc-card sc-zoom">
            <small>Thu phóng (cuộn chuột)</small>
            <div>
              {s.zoomLevels.map((z) => (
                <span key={z} className={z === s.zoom ? "on" : ""}>
                  ×{z}
                </span>
              ))}
            </div>
          </div>
        )}
        {s.view === "scope" && (
          <div className={`sc-card sc-breath${s.holding ? " on" : ""}`}>
            <small>
              Nín thở <Key k="Shift" />
            </small>
            <i className="sc-meter">
              <u style={{ width: `${Math.round(s.breath * 100)}%` }} />
            </i>
          </div>
        )}
        {s.view === "shoulder" && !s.hipFire && (
          <div className="sc-card sc-nohip">
            <small>Chế độ Sniper Only</small>
            <span>Bật ống ngắm mới bắn được</span>
          </div>
        )}
      </div>

      <div className="sc-ammo">
        <div className={`sc-bullets${empty ? " sc-bullets--empty" : ""}`}>
          {Array.from({ length: s.magSize }, (_, i) => (
            <i key={i} className={i < s.mag ? "" : "spent"} />
          ))}
          <em>+{s.reserve}</em>
        </div>
        <div className="sc-ammo__state">
          {reloading ? (
            <>
              <span>Đang nạp đạn…</span>
              <i className="sc-meter">
                <u style={{ width: `${Math.round(s.reload * 100)}%` }} />
              </i>
            </>
          ) : empty ? (
            <span className="warn">
              {s.reserve > 0 ? (
                <>
                  Hết băng · nhấn <Key k="R" /> nạp đạn
                </>
              ) : (
                "Hết đạn!"
              )}
            </span>
          ) : !s.canFire ? (
            <span>Chưa được bắn</span>
          ) : (
            <>
              <span>{s.ready >= 1 ? "Sẵn sàng" : "Lên đạn…"}</span>
              <i className="sc-meter">
                <u style={{ width: `${Math.round(s.ready * 100)}%` }} />
              </i>
            </>
          )}
        </div>
      </div>

      <div className="sc-keys">
        <span>
          <Key k="WASD" /> đi
        </span>
        <span>
          <Key k="Shift" /> {s.view === "scope" ? "nín thở" : "chạy"}
        </span>
        <span>
          <Key k="V" /> nhìn từ trên cao
        </span>
        <span>
          <Key k="Chuột trái" /> bắn
        </span>
        <span>
          <Key k="R" /> nạp
        </span>
        <span>
          <Key k="F" /> đánh dấu
        </span>
        {practice && (
          <span>
            <Key k="H" /> gợi ý
          </span>
        )}
      </div>
    </>
  );
}
