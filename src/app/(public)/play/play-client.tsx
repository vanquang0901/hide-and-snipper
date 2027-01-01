"use client";

import dynamic from "next/dynamic";

// Game dùng WebGL và Web Audio nên chỉ chạy ở trình duyệt.
const ShadowCloneApp = dynamic(() => import("@/features/shadow-clone/ui/ShadowCloneApp"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: "#0d1020",
        color: "#ffd23f",
        font: "800 2rem/1 var(--font-sc), system-ui, sans-serif",
        letterSpacing: "0.04em",
      }}
    >
      SHADOW CLONE
    </div>
  ),
});

export function PlayClient() {
  return <ShadowCloneApp />;
}
