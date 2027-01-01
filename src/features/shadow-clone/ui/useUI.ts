import { createContext, useContext, useSyncExternalStore } from "react";
import type { UIManager, UIState } from "../core/UIManager";

export const UIContext = createContext<UIManager | null>(null);

/** Lấy kho trạng thái giao diện (để gửi lệnh). */
export function useUI(): UIManager {
  const ui = useContext(UIContext);
  if (!ui) throw new Error("useUI phải nằm trong <ShadowCloneApp>");
  return ui;
}

/** Đọc toàn bộ trạng thái; component tự vẽ lại khi engine ghi vào kho. */
export function useUIState(ui: UIManager): UIState {
  return useSyncExternalStore(ui.subscribe, ui.getState, ui.getState);
}

export const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

export function clock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
