import { BALANCE } from "../config/balance";
import { clamp, dampAngle, wrapAngle } from "../core/math";
import { containsXZ, pushOut, type Collider, type ColliderWorld } from "../world/Colliders";

export interface MoveIntent {
  /** Hướng di chuyển trong không gian thế giới (độ dài 0..1). */
  x: number;
  z: number;
  run: boolean;
  crouch: boolean;
  jump: boolean;
}

export const NO_MOVE: MoveIntent = { x: 0, z: 0, run: false, crouch: false, jump: false };

const C = BALANCE.character;
const scratch: Collider[] = [];

/**
 * Vật lý di chuyển của nhân vật: gia tốc, nhảy, ngồi, trượt theo vật cản, đứng lên được
 * mặt trên của vật thấp. Không biết gì về hiển thị: chỉ giữ vị trí, vận tốc và trạng thái.
 */
export class CharacterController {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  yawRate = 0;
  grounded = true;
  crouching = false;
  /** Tốc độ ngang hiện tại (m/s). */
  speed = 0;
  justLanded = false;
  justJumped = false;
  /** Tổng quãng đường đã đi (thống kê). */
  travelled = 0;
  /** Khoá hướng nhìn (khi đứng nấp quay lưng vào vật). */
  faceYaw: number | null = null;
  /** Hướng thân bám theo hướng ngắm (Seeker): đi ngang, đi lùi mà không quay người. */
  aimYaw: number | null = null;

  constructor(
    private world: ColliderWorld,
    private hx: number,
    private hz: number,
  ) {}

  get height() {
    return this.crouching ? C.crouchHeight : C.height;
  }

  teleport(x: number, z: number, yaw = this.yaw, y = 0) {
    this.x = x;
    this.z = z;
    this.y = y;
    this.vx = this.vy = this.vz = 0;
    this.yaw = yaw;
    this.speed = 0;
    this.grounded = true;
  }

  step(dt: number, intent: MoveIntent) {
    this.justLanded = false;
    this.justJumped = false;
    this.crouching = intent.crouch && this.grounded;

    let ix = intent.x;
    let iz = intent.z;
    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }
    const max = this.crouching ? C.crouchSpeed : intent.run ? C.runSpeed : C.walkSpeed;
    const tx = ix * max;
    const tz = iz * max;
    const rate = (len > 0.01 ? C.accel : C.decel) * (this.grounded ? 1 : C.airControl) * dt;
    const dvx = tx - this.vx;
    const dvz = tz - this.vz;
    const dv = Math.hypot(dvx, dvz);
    if (dv <= rate || dv < 1e-6) {
      this.vx = tx;
      this.vz = tz;
    } else {
      this.vx += (dvx / dv) * rate;
      this.vz += (dvz / dv) * rate;
    }

    if (intent.jump && this.grounded) {
      this.vy = C.jumpVelocity;
      this.grounded = false;
      this.justJumped = true;
    }
    this.vy -= BALANCE.world.gravity * dt;

    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    const r = C.radius;
    const feet = this.y;
    const headY = feet + this.height;
    this.world.query(nx, nz, r + 0.6, scratch);
    for (let pass = 0; pass < 2; pass++) {
      for (const c of scratch) {
        if (!c.solid) continue;
        if (feet >= c.y1 - C.stepHeight) continue; // bước lên / đang đứng trên
        if (headY <= c.y0) continue; // vật ở trên đầu
        const p = pushOut(c, nx, nz, r);
        if (p) {
          nx = p.x;
          nz = p.z;
        }
      }
    }
    nx = clamp(nx, -this.hx + r, this.hx - r);
    nz = clamp(nz, -this.hz + r, this.hz - r);

    // Mặt đỡ dưới chân: nền đất hoặc nóc vật thấp.
    let ground = 0;
    for (const c of scratch) {
      if (!c.solid || c.y1 > feet + C.stepHeight + 0.001 || c.y1 <= ground) continue;
      if (containsXZ(c, nx, nz, r * 0.45)) ground = c.y1;
    }
    let ny = this.y + this.vy * dt;
    if (ny <= ground) {
      if (!this.grounded && this.vy < -2) this.justLanded = true;
      ny = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = ny - ground < 0.03 && this.vy <= 0;
      if (this.grounded) {
        ny = ground;
        this.vy = 0;
      }
    }

    const moved = Math.hypot(nx - this.x, nz - this.z);
    this.travelled += moved;
    this.speed = dt > 0 ? moved / dt : 0;
    this.x = nx;
    this.y = ny;
    this.z = nz;

    const prevYaw = this.yaw;
    if (this.aimYaw !== null) {
      this.yaw = this.aimYaw;
    } else if (this.faceYaw !== null && len < 0.01) {
      this.yaw = dampAngle(this.yaw, this.faceYaw, 8, dt);
    } else if (Math.hypot(this.vx, this.vz) > 0.35) {
      this.yaw = dampAngle(this.yaw, Math.atan2(this.vx, this.vz), C.turnRate, dt);
    }
    this.yawRate = dt > 0 ? wrapAngle(this.yaw - prevYaw) / dt : 0;
  }
}
