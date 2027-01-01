import * as THREE from "three";
import type { Character } from "../character/Character";
import type { ColliderWorld } from "../world/Colliders";
import { clamp, damp, easeInOut } from "./math";

type Mode = "orbit" | "follow" | "direct";

const _look = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Quản lý camera duy nhất của game với ba chế độ:
 * - orbit: bay vòng quanh một điểm (sảnh chờ, xem trước bản đồ, kết quả)
 * - follow: góc nhìn thứ ba bám Hider, có va chạm để không xuyên tường
 * - direct: Seeker tự đặt tư thế (ống ngắm, qua vai, trên cao)
 * Đổi chế độ luôn được nội suy mượt từ tư thế hiện tại.
 */
export class CameraManager {
  readonly camera: THREE.PerspectiveCamera;
  private mode: Mode = "orbit";

  // orbit
  private oCenter = new THREE.Vector3();
  private oRadius = 10;
  private oHeight = 5;
  private oSpeed = 0.1;
  private oAngle = 0;
  private oBase = 0;
  private oSway = 0;
  private oPhase = 0;
  private oWorld: ColliderWorld | null = null;
  private fLift = 0;
  private oDist = 1;
  private oFov = 45;

  // follow
  private fTarget: Character | null = null;
  private fWorld: ColliderWorld | null = null;
  private fFocus = new THREE.Vector3();
  private fDist = 5.4;
  fYaw = 0;
  fPitch = 0.32;
  fDistance = 5.4;
  /** Đưa nhân vật vào giữa khung hình và nhìn vào thân thay vì qua vai (khi mở bảng vẽ). */
  fCenter = false;
  private fCenterK = 0;

  // direct
  readonly dPos = new THREE.Vector3();
  readonly dQuat = new THREE.Quaternion();
  dFov = 50;
  /** Mặt cắt gần khi ở chế độ `direct` (ống ngắm cắt bỏ phần đài quan sát sát mắt). */
  dNear = 0.25;

  // chuyển cảnh
  private blendT = 1;
  private blendDur = 1;
  private fromPos = new THREE.Vector3();
  private fromQuat = new THREE.Quaternion();
  private fromFov = 50;

  private trauma = 0;
  private time = 0;
  private tPos = new THREE.Vector3();
  private tQuat = new THREE.Quaternion();
  private tFov = 50;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.25, 2400);
    this.camera.position.set(0, 6, 12);
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private startBlend(duration: number) {
    this.fromPos.copy(this.camera.position);
    this.fromQuat.copy(this.camera.quaternion);
    this.fromFov = this.camera.fov;
    this.blendDur = Math.max(0.001, duration);
    this.blendT = duration <= 0 ? 1 : 0;
  }

  /**
   * Bay quanh một điểm. `sway` > 0: không quay trọn vòng mà đung đưa ±sway radian quanh `angle`
   * (dùng ở sảnh chờ để nhân vật luôn quay mặt về máy).
   */
  setOrbit(center: THREE.Vector3Like, radius: number, height: number, speed: number, fov = 45, blend = 1.2, angle?: number, sway = 0) {
    this.mode = "orbit";
    this.oCenter.copy(center);
    this.oRadius = radius;
    this.oHeight = height;
    this.oSpeed = speed;
    this.oFov = fov;
    this.oSway = sway;
    this.oWorld = null;
    this.oDist = 1;
    if (angle !== undefined) {
      this.oAngle = angle;
      this.oBase = angle;
      this.oPhase = 0;
    } else if (sway > 0) {
      this.oBase = this.oAngle;
      this.oPhase = 0;
    }
    this.startBlend(blend);
  }

  /** Gọi ngay sau `setOrbit`: camera bay quanh sẽ tự thu gần lại khi bị vật cản che mất tâm. */
  orbitCollide(world: ColliderWorld) {
    this.oWorld = world;
  }

  setFollow(target: Character, world: ColliderWorld, yaw: number, blend = 1.2) {
    this.mode = "follow";
    this.fTarget = target;
    this.fWorld = world;
    this.fYaw = yaw;
    this.fPitch = 0.32;
    this.fFocus.set(target.x, target.y + 1.25, target.z);
    this.fDist = this.fDistance;
    this.fLift = 0;
    this.startBlend(blend);
  }

  setDirect(blend = 1) {
    this.mode = "direct";
    this.startBlend(blend);
  }

  get blending() {
    return this.blendT < 1;
  }

  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number) {
    this.time += dt;
    if (this.mode === "orbit") {
      if (this.oSway > 0) {
        this.oPhase += this.oSpeed * dt;
        this.oAngle = this.oBase + Math.sin(this.oPhase) * this.oSway;
      } else {
        this.oAngle += this.oSpeed * dt;
      }
      this.tPos.set(this.oCenter.x + Math.sin(this.oAngle) * this.oRadius, this.oCenter.y + this.oHeight, this.oCenter.z + Math.cos(this.oAngle) * this.oRadius);
      if (this.oWorld) {
        const c = this.oCenter;
        const len = this.tPos.distanceTo(c);
        const ix = (this.tPos.x - c.x) / len;
        const iy = (this.tPos.y - c.y) / len;
        const iz = (this.tPos.z - c.z) / len;
        const hit = this.oWorld.raycast(c.x, c.y, c.z, ix, iy, iz, len + 0.3);
        const want = hit ? clamp((hit.t - 0.3) / len, 0.42, 1) : 1;
        this.oDist = damp(this.oDist, want, want < this.oDist ? 14 : 2.5, dt);
        this.tPos.set(c.x + ix * len * this.oDist, c.y + iy * len * this.oDist + (1 - this.oDist) * 1.1, c.z + iz * len * this.oDist);
      }
      _m.lookAt(this.tPos, this.oCenter, _up);
      this.tQuat.setFromRotationMatrix(_m);
      this.tFov = this.oFov;
    } else if (this.mode === "follow" && this.fTarget) {
      const t = this.fTarget;
      this.fCenterK = damp(this.fCenterK, this.fCenter ? 1 : 0, 8, dt);
      const shape = t.anim.shape;
      const headH = (t.ctrl.crouching ? 0.95 : Math.max(0.55, shape.head.y + 0.24)) * (1 - this.fCenterK) + (shape.head.y * 0.5 + 0.12) * this.fCenterK;
      this.fFocus.x = damp(this.fFocus.x, t.x, 18, dt);
      this.fFocus.z = damp(this.fFocus.z, t.z, 18, dt);
      this.fFocus.y = damp(this.fFocus.y, t.y + headH, 9, dt);
      const fx = Math.sin(this.fYaw);
      const fz = Math.cos(this.fYaw);
      const focus = this.fFocus;
      const world = this.fWorld;
      const full = this.fDistance;
      // Khoảng trống phía sau nhân vật theo một góc ngẩng cho trước.
      const room = (pitch: number) => {
        const c = Math.cos(pitch);
        const hit = world?.raycast(focus.x, focus.y, focus.z, -fx * c, Math.sin(pitch), -fz * c, full + 0.4);
        return hit ? Math.min(full, hit.t - 0.35) : full;
      };
      // Bị vật cản ép sát lưng: nâng camera lên nhìn qua đầu vật cản thay vì dí vào gáy nhân vật.
      let lift = 0;
      const flat = room(this.fPitch);
      if (flat < 2.3) {
        let best = flat;
        for (const extra of [0.38, 0.76]) {
          const r = room(Math.min(1.35, this.fPitch + extra));
          if (r > best + 0.3) {
            best = r;
            lift = Math.min(1.35, this.fPitch + extra) - this.fPitch;
            if (r >= 2.3) break;
          }
        }
      }
      this.fLift = damp(this.fLift, lift, lift > this.fLift ? 9 : 3, dt);
      const want = Math.max(this.fCenter ? 0.9 : 1.1, room(this.fPitch + this.fLift));
      const pitch = this.fPitch + this.fLift;
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      // hướng từ tiêu điểm ra camera (ngược hướng nhìn), lệch vai phải một chút
      const dx = -fx * cp;
      const dy = sp;
      const dz = -fz * cp;
      this.fDist = want < this.fDist ? want : damp(this.fDist, want, 5, dt);
      const side = 0.5 * clamp(this.fDist / this.fDistance, 0.3, 1) * (1 - this.fCenterK);
      this.tPos.set(this.fFocus.x + dx * this.fDist - fz * side, this.fFocus.y + dy * this.fDist + 0.12, this.fFocus.z + dz * this.fDist + fx * side);
      if (this.tPos.y < 0.35) this.tPos.y = 0.35;
      _look.set(this.tPos.x - dx, this.tPos.y - dy, this.tPos.z - dz);
      _m.lookAt(this.tPos, _look, _up);
      this.tQuat.setFromRotationMatrix(_m);
      this.tFov = 52;
    } else {
      this.tPos.copy(this.dPos);
      this.tQuat.copy(this.dQuat);
      this.tFov = this.dFov;
    }

    const cam = this.camera;
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / this.blendDur);
      const k = easeInOut(this.blendT);
      cam.position.lerpVectors(this.fromPos, this.tPos, k);
      // nhấc camera lên một chút giữa chừng để đường bay có độ cong
      cam.position.y += Math.sin(k * Math.PI) * Math.min(8, this.fromPos.distanceTo(this.tPos) * 0.12);
      cam.quaternion.slerpQuaternions(this.fromQuat, this.tQuat, k);
      cam.fov = this.fromFov + (this.tFov - this.fromFov) * k;
    } else {
      cam.position.copy(this.tPos);
      cam.quaternion.copy(this.tQuat);
      cam.fov = this.tFov;
    }

    if (this.trauma > 0.001) {
      const s = this.trauma * this.trauma * 0.035;
      _q.setFromEuler(new THREE.Euler(Math.sin(this.time * 61) * s, Math.sin(this.time * 53 + 1) * s, Math.sin(this.time * 47 + 2) * s * 0.6));
      cam.quaternion.multiply(_q);
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    }
    cam.near = this.mode === "direct" && this.blendT >= 1 ? this.dNear : 0.25;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Điểm trên mặt đất (y = 0) mà tâm màn hình đang chỉ vào; null nếu đang nhìn lên trời. */
  groundPoint(out: THREE.Vector3, maxDist = 200) {
    const cam = this.camera;
    _look.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (_look.y > -0.02) return null;
    const t = -cam.position.y / _look.y;
    if (t > maxDist) return null;
    return out.copy(cam.position).addScaledVector(_look, t);
  }

  forward(out: THREE.Vector3) {
    return out.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
  }
}
