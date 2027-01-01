import type { MatchResult } from "../core/UIManager";
import { Btn } from "./Menus";
import { clock, useUI } from "./useUI";

export function ResultScreen({ result }: { result: MatchResult }) {
  const ui = useUI();
  return (
    <div className={`sc-result sc-result--${result.won ? "win" : "lose"}`}>
      <div className="sc-result__card">
        <span className="sc-result__eyebrow">
          {result.modeName} · {result.mapName}
          {result.practice ? " · Luyện tập" : ""}
        </span>
        <h2>{result.title}</h2>
        <p className="sc-result__reason">{result.reason}</p>
        <div className="sc-result__stars" aria-label={`${result.stars} trên 3 sao`}>
          {[0, 1, 2].map((i) => (
            <i key={i} className={i < result.stars ? "on" : ""} style={{ animationDelay: `${0.25 + i * 0.18}s` }}>
              ★
            </i>
          ))}
        </div>
        <div className="sc-result__winner">
          <span>Phe thắng</span>
          <b>{result.winner === "hiders" ? "🥷 Hider" : "🎯 Seeker"}</b>
          <span>Thời lượng</span>
          <b>{clock(result.duration)}</b>
        </div>
        <div className="sc-result__stats">
          {result.stats.map((s) => (
            <div key={s.label}>
              <em>{s.icon}</em>
              <b>{s.value}</b>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <ul className="sc-result__hiders">
          {result.hiders.map((h) => (
            <li key={h.name} className={h.captured ? "out" : "safe"}>
              <i style={{ background: h.color }} />
              <b>
                {h.name}
                {h.isPlayer ? " (bạn)" : ""}
              </b>
              <span>{h.captured ? "Bị bắt" : "Sống sót"}</span>
              <small>
                {h.decoysLost} phân thân bị bắn · còn {h.clonesLeft}
              </small>
            </li>
          ))}
        </ul>
        <div className="sc-result__actions">
          <Btn kind="ghost" back onClick={() => ui.dispatch({ type: "lobby" })}>
            Về sảnh
          </Btn>
          <Btn kind="primary" className="sc-btn--lg" onClick={() => ui.dispatch({ type: "rematch" })}>
            <b>↻ Chơi lại</b>
          </Btn>
        </div>
      </div>
    </div>
  );
}
