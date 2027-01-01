import * as THREE from "three";
import { hexCss, Rng, shadeHex } from "../core/math";
import type { Surface, Vec2 } from "../core/types";

interface Zone {
  type: "rect" | "circle" | "path";
  x: number;
  z: number;
  hx: number;
  hz: number;
  r: number;
  cos: number;
  sin: number;
  pts: Vec2[];
  width: number;
  surface: Surface;
}

/**
 * Vẽ mặt đất của bản đồ lên một canvas (cỏ, lối đi, cát, gạch lát...) và ghi nhớ vùng nào
 * thuộc bề mặt nào, để hệ thống nguỵ trang hỏi được "dưới chân mình là gì".
 */
export class GroundPainter {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private zones: Zone[] = [];
  private rng: Rng;
  private readonly scale: number;
  /** Mặt đất có phần bị khoét trong suốt (bản đồ sân thượng). */
  cutout = false;

  constructor(
    /** Nửa cạnh vùng mặt đất (m). */
    readonly half: number,
    public base: Surface,
    seed: number,
    readonly res = 2048,
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = res;
    this.ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    this.scale = res / (half * 2);
    this.rng = new Rng(seed);
    this.ctx.fillStyle = hexCss(base.a);
    this.ctx.fillRect(0, 0, res, res);
    this.speckle(-half, -half, half * 2, half * 2, base.b, 2600, 0.25, 0.8, 0.35);
    this.speckle(-half, -half, half * 2, half * 2, shadeHex(base.a, 0.12), 1800, 0.2, 0.7, 0.3);
  }

  private px(x: number) {
    return (x + this.half) * this.scale;
  }
  private pz(z: number) {
    return (z + this.half) * this.scale;
  }

  /** Rắc các đốm tròn mờ để mặt đất không phẳng lì. */
  speckle(x: number, z: number, w: number, d: number, color: number, count: number, rMin: number, rMax: number, alpha: number) {
    const c = this.ctx;
    c.save();
    c.fillStyle = hexCss(color);
    c.globalAlpha = alpha;
    for (let i = 0; i < count; i++) {
      const sx = this.px(x + this.rng.next() * w);
      const sz = this.pz(z + this.rng.next() * d);
      c.beginPath();
      c.ellipse(sx, sz, this.rng.range(rMin, rMax) * this.scale, this.rng.range(rMin, rMax) * this.scale * 0.7, this.rng.range(0, 3), 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  rect(cx: number, cz: number, w: number, d: number, color: number, opts: { rot?: number; radius?: number; surface?: Surface; alpha?: number } = {}) {
    const c = this.ctx;
    c.save();
    c.translate(this.px(cx), this.pz(cz));
    c.rotate(-(opts.rot ?? 0));
    c.globalAlpha = opts.alpha ?? 1;
    c.fillStyle = hexCss(color);
    const W = w * this.scale;
    const D = d * this.scale;
    c.beginPath();
    c.roundRect(-W / 2, -D / 2, W, D, (opts.radius ?? 0) * this.scale);
    c.fill();
    c.restore();
    if (opts.surface) {
      const rot = opts.rot ?? 0;
      this.zones.push({ type: "rect", x: cx, z: cz, hx: w / 2, hz: d / 2, r: 0, cos: Math.cos(rot), sin: Math.sin(rot), pts: [], width: 0, surface: opts.surface });
    }
  }

  circle(cx: number, cz: number, r: number, color: number, opts: { surface?: Surface; alpha?: number; rz?: number } = {}) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = opts.alpha ?? 1;
    c.fillStyle = hexCss(color);
    c.beginPath();
    c.ellipse(this.px(cx), this.pz(cz), r * this.scale, (opts.rz ?? r) * this.scale, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    if (opts.surface) {
      this.zones.push({ type: "circle", x: cx, z: cz, hx: 0, hz: 0, r: Math.min(r, opts.rz ?? r), cos: 1, sin: 0, pts: [], width: 0, surface: opts.surface });
    }
  }

  ring(cx: number, cz: number, r: number, width: number, color: number, alpha = 1) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = hexCss(color);
    c.lineWidth = width * this.scale;
    c.beginPath();
    c.arc(this.px(cx), this.pz(cz), r * this.scale, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  /** Lối đi uốn lượn qua các điểm. */
  path(pts: Vec2[], width: number, color: number, opts: { surface?: Surface; edge?: number; dash?: number[]; alpha?: number } = {}) {
    const c = this.ctx;
    const draw = (w: number, col: number) => {
      c.strokeStyle = hexCss(col);
      c.lineWidth = w * this.scale;
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(this.px(p.x), this.pz(p.z)) : c.moveTo(this.px(p.x), this.pz(p.z))));
      c.stroke();
    };
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.globalAlpha = opts.alpha ?? 1;
    if (opts.dash) c.setLineDash(opts.dash.map((d) => d * this.scale));
    if (opts.edge !== undefined) draw(width + 0.5, opts.edge);
    draw(width, color);
    c.restore();
    if (opts.surface) {
      this.zones.push({ type: "path", x: 0, z: 0, hx: 0, hz: 0, r: 0, cos: 1, sin: 0, pts, width: width / 2, surface: opts.surface });
    }
  }

  /** Ô gạch kẻ lưới trong một hình chữ nhật. */
  tiles(cx: number, cz: number, w: number, d: number, size: number, line: number, alpha = 0.5, rot = 0) {
    const c = this.ctx;
    c.save();
    c.translate(this.px(cx), this.pz(cz));
    c.rotate(-rot);
    c.globalAlpha = alpha;
    c.strokeStyle = hexCss(line);
    c.lineWidth = Math.max(1, 0.05 * this.scale);
    const W = w * this.scale;
    const D = d * this.scale;
    c.beginPath();
    c.rect(-W / 2, -D / 2, W, D);
    c.clip();
    c.beginPath();
    for (let x = -w / 2; x <= w / 2 + 0.01; x += size) {
      c.moveTo(x * this.scale, -D / 2);
      c.lineTo(x * this.scale, D / 2);
    }
    for (let z = -d / 2; z <= d / 2 + 0.01; z += size) {
      c.moveTo(-W / 2, z * this.scale);
      c.lineTo(W / 2, z * this.scale);
    }
    c.stroke();
    c.restore();
  }

  /** Sọc chéo cảnh báo (nhà máy) hoặc vạch kẻ. */
  stripes(cx: number, cz: number, w: number, d: number, colorA: number, colorB: number, step = 0.6, rot = 0) {
    const c = this.ctx;
    c.save();
    c.translate(this.px(cx), this.pz(cz));
    c.rotate(-rot);
    const W = w * this.scale;
    const D = d * this.scale;
    c.beginPath();
    c.rect(-W / 2, -D / 2, W, D);
    c.clip();
    c.fillStyle = hexCss(colorA);
    c.fillRect(-W / 2, -D / 2, W, D);
    c.strokeStyle = hexCss(colorB);
    c.lineWidth = step * 0.5 * this.scale;
    c.beginPath();
    for (let x = -w - d; x < w + d; x += step) {
      c.moveTo(x * this.scale, -D / 2);
      c.lineTo((x + d) * this.scale, D / 2);
    }
    c.stroke();
    c.restore();
  }

  text(cx: number, cz: number, str: string, size: number, color: number, rot = 0, alpha = 1) {
    const c = this.ctx;
    c.save();
    c.translate(this.px(cx), this.pz(cz));
    c.rotate(-rot);
    c.globalAlpha = alpha;
    c.fillStyle = hexCss(color);
    c.font = `900 ${size * this.scale}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(str, 0, 0);
    c.restore();
  }

  /** Chỉ giữ phần mặt đất nằm trong các hình chữ nhật; phần còn lại trong suốt (nhìn xuyên xuống dưới). */
  keepOnly(rects: { x: number; z: number; w: number; d: number; radius?: number }[]) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = "#000";
    c.beginPath();
    for (const r of rects) c.roundRect(this.px(r.x - r.w / 2), this.pz(r.z - r.d / 2), r.w * this.scale, r.d * this.scale, (r.radius ?? 0) * this.scale);
    c.fill();
    c.restore();
    this.cutout = true;
  }

  /** Thêm vùng bề mặt mà không vẽ gì (khi hình đã được vẽ bằng lệnh khác). */
  zoneRect(cx: number, cz: number, w: number, d: number, surface: Surface, rot = 0) {
    this.zones.push({ type: "rect", x: cx, z: cz, hx: w / 2, hz: d / 2, r: 0, cos: Math.cos(rot), sin: Math.sin(rot), pts: [], width: 0, surface });
  }

  /** Bề mặt dưới chân tại (x, z): vùng vẽ sau cùng thắng. */
  surfaceAt(x: number, z: number): Surface {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zn = this.zones[i];
      if (zn.type === "circle") {
        const dx = x - zn.x;
        const dz = z - zn.z;
        if (dx * dx + dz * dz <= zn.r * zn.r) return zn.surface;
      } else if (zn.type === "rect") {
        const dx = x - zn.x;
        const dz = z - zn.z;
        const lx = dx * zn.cos - dz * zn.sin;
        const lz = dx * zn.sin + dz * zn.cos;
        if (Math.abs(lx) <= zn.hx && Math.abs(lz) <= zn.hz) return zn.surface;
      } else {
        for (let k = 0; k < zn.pts.length - 1; k++) {
          if (segDist(x, z, zn.pts[k], zn.pts[k + 1]) <= zn.width) return zn.surface;
        }
      }
    }
    return this.base;
  }

  toTexture(anisotropy: number) {
    const tex = new THREE.CanvasTexture(this.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }
}

function segDist(x: number, z: number, a: Vec2, b: Vec2) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const len2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / len2));
  return Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t));
}
