export type Role = "hider" | "seeker";
export type RoleChoice = Role | "random";

export type SurfaceKind =
  | "wood"
  | "grass"
  | "stone"
  | "brick"
  | "tree"
  | "metal"
  | "sand"
  | "plaster"
  | "fabric"
  | "plastic"
  | "neon"
  | "concrete"
  | "hay"
  | "water";

/** Bề mặt môi trường mà Hider có thể nguỵ trang theo: hai màu chủ đạo lấy từ chính vật thể. */
export interface Surface {
  kind: SurfaceKind;
  label: string;
  a: number;
  b: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

/** `orbit` không vẽ gì: giữ chuột trái và kéo để xoay quanh nhân vật. */
export type PaintTool = "brush" | "eraser" | "pipette" | "orbit";

/** Bán kính cọ vẽ (m) theo ba cỡ nhỏ / vừa / to. */
export const BRUSH_SIZES = [0.04, 0.085, 0.16] as const;

export type MatchPhase =
  | "roleReveal"
  | "prepare"
  | "camouflage"
  | "deploy"
  | "observe"
  | "hunt"
  | "result";

export type SeekerView = "scope" | "shoulder" | "overview";

/** Vị trí "đài quan sát" hiện tại của Seeker: -1 = đang đi bộ dưới đất. */
export type Perch = number;

export interface TowerDef {
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface HideSpot {
  x: number;
  z: number;
  surface: Surface;
  /** Hướng nhìn ra ngoài vật thể (radian), để nhân vật quay lưng vào vật. */
  facing: number;
  propId: number;
}

export interface Settings {
  sensitivity: number;
  invertY: boolean;
  master: number;
  music: number;
  sfx: number;
  quality: "low" | "medium" | "high";
  hints: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1,
  invertY: false,
  master: 0.8,
  music: 0.55,
  sfx: 0.9,
  quality: "high",
  hints: true,
};
