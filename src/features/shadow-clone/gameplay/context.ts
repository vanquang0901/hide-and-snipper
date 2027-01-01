import type * as THREE from "three";
import type { Character } from "../character/Character";
import type { GameModeDef } from "../config/modes";
import type { AudioManager } from "../core/AudioManager";
import type { Rng } from "../core/math";
import type { VFXManager } from "../core/VFXManager";
import type { BuiltMap } from "../world/MapBuilder";
import type { CamouflageSystem } from "./CamouflageSystem";
import type { CloneSystem } from "./CloneSystem";

export type Tone = "info" | "good" | "bad" | "warn";

/** Những thứ các hệ thống gameplay cần từ trận đấu, gom lại để tránh phụ thuộc vòng. */
export interface MatchContext {
  map: BuiltMap;
  world: THREE.Object3D;
  mode: GameModeDef;
  camo: CamouflageSystem;
  vfx: VFXManager;
  audio: AudioManager;
  rng: Rng;
  /** Đồng hồ trận (giây), dùng làm nhịp chung cho phân thân. */
  clock(): number;
  /** Mọi thân xác phe Hider còn trên sân (người thật + phân thân). */
  bodies(): Character[];
  spawnClone(owner: Character): Character;
  /**
   * Khoảng cách tới thứ *nhìn thấy được* đầu tiên trên tia, dò trên lưới hiển thị của bản đồ
   * (tán cây, mái hiên, hàng rào...). Infinity nếu tia không chạm gì trong tầm `far`.
   */
  sightDistance(origin: THREE.Vector3, dir: THREE.Vector3, far: number): number;
  /** Màu gốc (sRGB) của bề mặt cảnh vật đầu tiên trên tia; null nếu tia không chạm gì. */
  sampleColor(origin: THREE.Vector3, dir: THREE.Vector3): number | null;
  toast(text: string, tone?: Tone): void;
}

/** Một Hider cùng các phân thân của mình. */
export interface HiderTeam {
  id: number;
  name: string;
  real: Character;
  clones: CloneSystem;
  isPlayer: boolean;
  captured: boolean;
  decoysLost: number;
}

/** Thông tin về ống ngắm của Seeker mà phe Hider "cảm" được. */
export interface SeekerSense {
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  /** Seeker đang nhìn qua ống ngắm (không phải camera toàn cảnh). */
  scoped: boolean;
  /** Nửa góc nhìn hiện tại (radian): zoom càng lớn càng hẹp. */
  halfFov: number;
}
