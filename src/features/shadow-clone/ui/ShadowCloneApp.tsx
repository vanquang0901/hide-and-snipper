"use client";

import { useEffect, useRef, useState } from "react";
import type { Game } from "../core/Game";
import { UIManager } from "../core/UIManager";
import { Hud } from "./Hud";
import { CharacterScreen, LoadingScreen, MainMenu, MapScreen, ModeScreen } from "./Menus";
import { Modals } from "./Modals";
import { ResultScreen } from "./Result";
import { UIContext, useUIState } from "./useUI";
import "./shadow-clone.css";

/** Gốc của game: một canvas WebGL + lớp giao diện React phủ lên trên. */
export default function ShadowCloneApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ui] = useState(() => new UIManager());
  const [fatal, setFatal] = useState<string | null>(null);
  const state = useUIState(ui);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let game: Game | null = null;
    let cancelled = false;
    // Nạp engine (three.js) tách riêng để trang mở nhanh.
    import("../core/Game")
      .then(({ Game }) => {
        if (cancelled) return;
        game = new Game(canvas, ui);
      })
      .catch((err: unknown) => {
        console.error("[shadow-clone] Không khởi tạo được game:", err);
        if (!cancelled) setFatal(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
      game?.dispose();
      ui.set({ ready: false });
    };
  }, [ui]);

  const { screen } = state;
  const inMatch = screen === "match";

  return (
    <UIContext.Provider value={ui}>
      <div className="sc-root" data-screen={screen} onPointerDownCapture={() => ui.dispatch({ type: "gesture" })}>
        <canvas ref={canvasRef} className="sc-canvas" />
        <div className={`sc-overlay${inMatch ? " sc-overlay--match" : ""}`}>
          {!state.ready && !fatal && <Boot />}
          {fatal && (
            <div className="sc-boot">
              <div className="sc-boot__card">
                <h2>Không khởi động được game</h2>
                <p>Trình duyệt cần hỗ trợ WebGL 2. Chi tiết: {fatal}</p>
              </div>
            </div>
          )}
          {state.ready && screen === "menu" && <MainMenu error={state.error} />}
          {state.ready && screen === "character" && <CharacterScreen selection={state.selection} flow={state.flow} />}
          {state.ready && screen === "map" && <MapScreen selection={state.selection} flow={state.flow} />}
          {state.ready && screen === "mode" && <ModeScreen selection={state.selection} practice={state.practice} />}
          {screen === "loading" && <LoadingScreen loading={state.loading} />}
          {inMatch && state.match && <Hud state={state} hud={state.match} />}
          {screen === "result" && state.result && <ResultScreen result={state.result} />}
          <Modals modal={state.modal} settings={state.settings} inMatch={inMatch} role={state.match?.role ?? state.selection.role} />
        </div>
      </div>
    </UIContext.Provider>
  );
}

function Boot() {
  return (
    <div className="sc-boot">
      <div className="sc-boot__logo">
        <span>SHADOW</span>
        <span>CLONE</span>
      </div>
      <div className="sc-boot__dots">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
