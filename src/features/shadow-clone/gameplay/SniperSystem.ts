import { BALANCE } from "../config/balance";

const K = BALANCE.sniper;

export type SniperEvent = "reloaded" | "ready" | null;

/**
 * Cơ chế đạn của súng ngắm: băng đạn, đạn dự trữ, nhịp bắn, nạp đạn.
 * Thuần logic, dùng chung cho người chơi và AI Seeker.
 */
export class SniperSystem {
  mag: number;
  reserve: number;
  cooldown = 0;
  reloading = 0;
  reloadTotal: number;
  shots = 0;

  constructor(
    totalAmmo: number,
    readonly magSize: number = K.magazine,
    readonly fireCooldown: number = K.fireCooldown,
    reloadTime: number = K.reloadTime,
  ) {
    this.mag = Math.min(magSize, totalAmmo);
    this.reserve = Math.max(0, totalAmmo - this.mag);
    this.reloadTotal = reloadTime;
  }

  get total() {
    return this.mag + this.reserve;
  }
  get canFire() {
    return this.mag > 0 && this.cooldown <= 0 && this.reloading <= 0;
  }
  /** Hết sạch đạn, không còn gì để nạp. */
  get depleted() {
    return this.mag === 0 && this.reserve === 0;
  }
  get isReloading() {
    return this.reloading > 0;
  }
  /** 0..1 tiến độ nạp đạn. */
  get reloadProgress() {
    return this.reloading > 0 ? 1 - this.reloading / this.reloadTotal : 0;
  }

  fire() {
    if (!this.canFire) return false;
    this.mag--;
    this.shots++;
    this.cooldown = this.fireCooldown;
    return true;
  }

  startReload() {
    if (this.reloading > 0 || this.reserve <= 0 || this.mag >= this.magSize) return false;
    this.reloading = this.reloadTotal;
    return true;
  }

  update(dt: number): SniperEvent {
    let ev: SniperEvent = null;
    if (this.cooldown > 0) {
      this.cooldown -= dt;
      if (this.cooldown <= 0 && this.mag > 0) ev = "ready";
    }
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        const need = Math.min(this.magSize - this.mag, this.reserve);
        this.mag += need;
        this.reserve -= need;
        this.reloading = 0;
        ev = "reloaded";
      }
    }
    return ev;
  }
}
