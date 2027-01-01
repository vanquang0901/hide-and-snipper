import * as THREE from "three";
import type { Character } from "../character/Character";
import { geo } from "../world/kit";
import { Rng } from "./math";

interface Pool {
  mesh: THREE.InstancedMesh;
  max: number;
  count: number;
  // struct-of-arrays để không cấp phát trong vòng lặp
  p: Float32Array; // x,y,z
  v: Float32Array; // vx,vy,vz
  life: Float32Array;
  maxLife: Float32Array;
  size: Float32Array;
  grav: Float32Array;
  drag: Float32Array;
}

interface Ring {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  max: number;
  from: number;
  to: number;
}

interface Tracer {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

interface Bubble {
  mesh: THREE.Mesh;
  target: Character | null;
  t: number;
}

interface Ambient {
  mesh: THREE.InstancedMesh;
  n: number;
  base: Float32Array;
  phase: Float32Array;
  kind: "motes" | "fireflies" | "petals" | "sparks" | "bubbles";
  hx: number;
  hz: number;
}

const _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();

/**
 * Hiệu ứng hình ảnh. Mọi hạt nằm trong hai InstancedMesh cấp phát sẵn (khói tròn và tia
 * sáng); vòng sóng, vệt đạn, bong bóng cũng lấy từ bể dùng lại.
 */
export class VFXManager {
  private puffs: Pool;
  private sparks: Pool;
  private rings: Ring[] = [];
  private tracers: Tracer[] = [];
  private bubbles: Bubble[] = [];
  private markers = new Map<Character, THREE.Mesh>();
  private markerMats: THREE.MeshBasicMaterial[];
  private muzzle: THREE.Mesh;
  private muzzleMat: THREE.MeshBasicMaterial;
  private muzzleLife = 0;
  private light: THREE.PointLight;
  private ambient: Ambient | null = null;
  private ambientMat: THREE.MeshBasicMaterial;
  private bubbleMat: THREE.MeshStandardMaterial;
  private mats: THREE.Material[] = [];
  private rng = new Rng(4242);
  private time = 0;

  constructor(private scene: THREE.Object3D) {
    const puffMat = new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.18 });
    const sparkMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.mats.push(puffMat, sparkMat);
    this.puffs = this.makePool(geo("blob"), puffMat, 360);
    this.sparks = this.makePool(new THREE.OctahedronGeometry(0.5, 0), sparkMat, 320);

    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(geo("torus"), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.rings.push({ mesh, mat, life: 0, max: 1, from: 1, to: 2 });
    }
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo("cyl8"), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracers.push({ mesh, mat, life: 0 });
    }
    this.bubbleMat = new THREE.MeshStandardMaterial({
      color: 0x9fe8ff,
      roughness: 0.05,
      metalness: 0.2,
      transparent: true,
      opacity: 0.34,
      emissive: 0x4cc9f0,
      emissiveIntensity: 0.35,
      depthWrite: false,
    });
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(geo("sphere"), this.bubbleMat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.bubbles.push({ mesh, target: null, t: 0 });
    }
    this.muzzleMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
    this.muzzle = new THREE.Mesh(geo("sphere"), this.muzzleMat);
    this.muzzle.visible = false;
    scene.add(this.muzzle);
    this.light = new THREE.PointLight(0xffe2a0, 0, 30, 1.6);
    scene.add(this.light);
    this.markerMats = [
      new THREE.MeshBasicMaterial({ color: 0xffb13d, toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: 0x7c8aa5, toneMapped: false }),
    ];
    this.ambientMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false });
    this.mats.push(this.bubbleMat, this.muzzleMat, this.ambientMat, ...this.markerMats);
  }

  private makePool(g: THREE.BufferGeometry, m: THREE.Material, max: number): Pool {
    const mesh = new THREE.InstancedMesh(g, m, max);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    (mesh.instanceColor as THREE.InstancedBufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    return {
      mesh,
      max,
      count: 0,
      p: new Float32Array(max * 3),
      v: new Float32Array(max * 3),
      life: new Float32Array(max),
      maxLife: new Float32Array(max),
      size: new Float32Array(max),
      grav: new Float32Array(max),
      drag: new Float32Array(max),
    };
  }

  private emit(pool: Pool, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, grav: number, drag: number) {
    let i = pool.count;
    if (i >= pool.max) i = Math.floor(this.rng.next() * pool.max);
    else pool.count++;
    pool.p[i * 3] = x;
    pool.p[i * 3 + 1] = y;
    pool.p[i * 3 + 2] = z;
    pool.v[i * 3] = vx;
    pool.v[i * 3 + 1] = vy;
    pool.v[i * 3 + 2] = vz;
    pool.life[i] = pool.maxLife[i] = life;
    pool.size[i] = size;
    pool.grav[i] = grav;
    pool.drag[i] = drag;
    _c.setHex(color);
    const col = (pool.mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array;
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }

  // ------------------------------------------------------------------ API hiệu ứng

  /** Cụm khói tròn bung ra. */
  puff(x: number, y: number, z: number, color: number, count = 8, speed = 1.6, size = 0.34, life = 0.6, up = 0.8) {
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      const a = r.range(0, Math.PI * 2);
      const s = speed * r.range(0.4, 1);
      this.emit(this.puffs, x, y, z, Math.cos(a) * s, r.range(0.1, 1) * up, Math.sin(a) * s, life * r.range(0.7, 1.2), size * r.range(0.6, 1.2), color, -0.6, 2.6);
    }
  }

  /** Tia sáng lấp lánh bắn ra. */
  sparkle(x: number, y: number, z: number, color: number, count = 10, speed = 3, size = 0.12, life = 0.6, grav = 5) {
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      const a = r.range(0, Math.PI * 2);
      const e = r.range(-0.3, 1);
      const s = speed * r.range(0.45, 1);
      this.emit(this.sparks, x, y, z, Math.cos(a) * s * (1 - Math.abs(e) * 0.5), e * s, Math.sin(a) * s * (1 - Math.abs(e) * 0.5), life * r.range(0.6, 1.2), size * r.range(0.6, 1.3), color, grav, 1.2);
    }
  }

  ring(x: number, y: number, z: number, color: number, from: number, to: number, life = 0.5) {
    const r = this.rings.reduce((a, b) => (a.life <= b.life ? a : b));
    r.life = r.max = life;
    r.from = from;
    r.to = to;
    r.mat.color.setHex(color);
    r.mesh.position.set(x, y, z);
    r.mesh.visible = true;
  }

  cloneSpawn(x: number, y: number, z: number) {
    this.puff(x, y + 0.5, z, 0xffffff, 10, 2.2, 0.36, 0.55);
    this.puff(x, y + 0.8, z, 0xb9a4f5, 6, 1.6, 0.28, 0.5);
    this.sparkle(x, y + 0.8, z, 0xd7c8ff, 12, 3, 0.1, 0.55, 3);
    this.ring(x, y + 0.06, z, 0xc9b6ff, 0.5, 2.4, 0.45);
  }

  cloneVanish(x: number, y: number, z: number, popped: boolean) {
    this.puff(x, y + 0.6, z, 0xf4f1ff, popped ? 16 : 9, popped ? 3 : 1.8, 0.4, 0.7);
    if (popped) {
      this.puff(x, y + 0.9, z, 0xb9a4f5, 8, 2.2, 0.3, 0.6, 1.6);
      this.sparkle(x, y + 0.8, z, 0xffffff, 18, 4.5, 0.11, 0.7, 6);
      this.ring(x, y + 0.7, z, 0xffffff, 0.4, 3, 0.4);
    }
  }

  camoShift(x: number, y: number, z: number, color: number) {
    this.ring(x, y + 0.08, z, color, 1.6, 0.5, 0.5);
    this.ring(x, y + 0.9, z, color, 1.3, 0.6, 0.6);
    const r = this.rng;
    for (let i = 0; i < 12; i++) {
      const a = r.range(0, Math.PI * 2);
      const rad = r.range(0.7, 1.2);
      this.emit(this.sparks, x + Math.cos(a) * rad, y + r.range(0.1, 1.3), z + Math.sin(a) * rad, -Math.cos(a) * 1.8, 0.4, -Math.sin(a) * 1.8, 0.5, 0.09, color, 0, 1);
    }
  }

  dust(x: number, y: number, z: number, color = 0xd9cdb4) {
    this.puff(x, y + 0.08, z, color, 2, 0.7, 0.16, 0.42, 0.45);
  }

  land(x: number, y: number, z: number, color = 0xd9cdb4) {
    this.puff(x, y + 0.08, z, color, 7, 1.8, 0.2, 0.45, 0.3);
  }

  impact(x: number, y: number, z: number, color = 0xe6dcc6) {
    this.puff(x, y, z, color, 9, 2.4, 0.26, 0.55, 1.5);
    this.sparkle(x, y, z, 0xfff0b8, 10, 5, 0.08, 0.4, 9);
    this.ring(x, y + 0.05, z, 0xffffff, 0.3, 1.8, 0.32);
  }

  sweat(x: number, y: number, z: number) {
    this.emit(this.sparks, x + 0.28, y + 0.12, z, 0.5, 1.5, 0.1, 0.75, 0.1, 0x8fd8ff, 6, 0.4);
    this.emit(this.sparks, x - 0.2, y + 0.2, z + 0.1, -0.4, 1.2, 0.2, 0.65, 0.07, 0x8fd8ff, 6, 0.4);
  }

  confetti(x: number, y: number, z: number) {
    const colors = [0xff6b6b, 0xffd23f, 0x3ddc97, 0x4cc9f0, 0x8e6cff, 0xffffff];
    for (const c of colors) this.sparkle(x, y, z, c, 7, 5.5, 0.12, 1.2, 6);
  }

  /** Vệt đạn + chớp nòng. */
  shot(from: THREE.Vector3, to: THREE.Vector3, showMuzzle: boolean) {
    const t = this.tracers.reduce((a, b) => (a.life <= b.life ? a : b));
    _d.subVectors(to, from);
    const len = _d.length();
    if (len > 0.01) {
      t.mesh.position.copy(from).addScaledVector(_d, 0.5);
      t.mesh.quaternion.setFromUnitVectors(_up, _d.multiplyScalar(1 / len));
      t.mesh.scale.set(0.07, len, 0.07);
      t.mesh.visible = true;
      t.life = 0.32;
    }
    if (showMuzzle) {
      this.muzzle.position.copy(from);
      this.muzzle.visible = true;
      this.muzzleLife = 0.09;
      this.light.position.copy(from);
      this.light.intensity = 40;
      this.sparkle(from.x, from.y, from.z, 0xffe9a8, 6, 4, 0.07, 0.25, 2);
    }
  }

  /** Bong bóng bắt giữ bao quanh Hider bị bắn trúng. */
  capture(ch: Character) {
    const b = this.bubbles.find((x) => !x.target) ?? this.bubbles[0];
    b.target = ch;
    b.t = 0;
    b.mesh.visible = true;
    this.confetti(ch.x, ch.y + 1.2, ch.z);
    this.ring(ch.x, ch.y + 0.1, ch.z, 0x4cc9f0, 0.5, 4, 0.6);
    this.puff(ch.x, ch.y + 0.6, ch.z, 0xffffff, 10, 2.6, 0.34, 0.6);
  }

  /** Dấu ghi chú của Seeker trên đầu nhân vật. 0 = gỡ. */
  setMarker(ch: Character, mark: number) {
    let m = this.markers.get(ch);
    if (!mark) {
      if (m) {
        m.removeFromParent();
        this.markers.delete(ch);
      }
      return;
    }
    if (!m) {
      m = new THREE.Mesh(this.sparks.mesh.geometry, this.markerMats[0]);
      m.scale.set(0.3, 0.42, 0.3);
      this.scene.add(m);
      this.markers.set(ch, m);
    }
    m.material = this.markerMats[mark === 1 ? 0 : 1];
  }

  setAmbient(kind: Ambient["kind"], color: number, count: number, hx: number, hz: number) {
    this.clearAmbient();
    const mesh = new THREE.InstancedMesh(this.sparks.mesh.geometry, this.ambientMat, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const base = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      base[i * 3] = this.rng.range(-hx - 6, hx + 6);
      base[i * 3 + 1] = this.rng.range(0.4, kind === "fireflies" ? 3.2 : 8);
      base[i * 3 + 2] = this.rng.range(-hz - 6, hz + 6);
      phase[i] = this.rng.range(0, 100);
      mesh.setColorAt(i, _c.setHex(color).offsetHSL(this.rng.range(-0.04, 0.04), 0, this.rng.range(-0.08, 0.08)));
    }
    this.scene.add(mesh);
    this.ambient = { mesh, n: count, base, phase, kind, hx, hz };
  }

  private clearAmbient() {
    if (!this.ambient) return;
    this.ambient.mesh.removeFromParent();
    this.ambient.mesh.dispose();
    this.ambient = null;
  }

  // ------------------------------------------------------------------ cập nhật

  private updatePool(pool: Pool, dt: number) {
    const m = pool.mesh.instanceMatrix.array as Float32Array;
    const col = (pool.mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array;
    let n = pool.count;
    for (let i = 0; i < n; i++) {
      pool.life[i] -= dt;
      if (pool.life[i] <= 0) {
        // Gỡ bằng cách đổi chỗ với phần tử cuối.
        n--;
        if (i !== n) {
          for (let k = 0; k < 3; k++) {
            pool.p[i * 3 + k] = pool.p[n * 3 + k];
            pool.v[i * 3 + k] = pool.v[n * 3 + k];
            col[i * 3 + k] = col[n * 3 + k];
          }
          pool.life[i] = pool.life[n];
          pool.maxLife[i] = pool.maxLife[n];
          pool.size[i] = pool.size[n];
          pool.grav[i] = pool.grav[n];
          pool.drag[i] = pool.drag[n];
        }
        i--;
        continue;
      }
      const damp = Math.max(0, 1 - pool.drag[i] * dt);
      pool.v[i * 3] *= damp;
      pool.v[i * 3 + 1] = pool.v[i * 3 + 1] * damp - pool.grav[i] * dt;
      pool.v[i * 3 + 2] *= damp;
      pool.p[i * 3] += pool.v[i * 3] * dt;
      pool.p[i * 3 + 1] += pool.v[i * 3 + 1] * dt;
      pool.p[i * 3 + 2] += pool.v[i * 3 + 2] * dt;
      const k = pool.life[i] / pool.maxLife[i];
      const s = pool.size[i] * (k > 0.8 ? (1 - k) * 5 : Math.sqrt(k / 0.8));
      const o = i * 16;
      m[o] = s;
      m[o + 1] = 0;
      m[o + 2] = 0;
      m[o + 3] = 0;
      m[o + 4] = 0;
      m[o + 5] = s;
      m[o + 6] = 0;
      m[o + 7] = 0;
      m[o + 8] = 0;
      m[o + 9] = 0;
      m[o + 10] = s;
      m[o + 11] = 0;
      m[o + 12] = pool.p[i * 3];
      m[o + 13] = pool.p[i * 3 + 1];
      m[o + 14] = pool.p[i * 3 + 2];
      m[o + 15] = 1;
    }
    pool.count = n;
    pool.mesh.count = n;
    pool.mesh.instanceMatrix.needsUpdate = true;
    (pool.mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  update(dt: number) {
    this.time += dt;
    this.updatePool(this.puffs, dt);
    this.updatePool(this.sparks, dt);

    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const k = 1 - r.life / r.max;
      const s = r.from + (r.to - r.from) * (1 - (1 - k) * (1 - k));
      r.mesh.scale.set(s, s * 1.4, s);
      r.mat.opacity = (1 - k) * 0.85;
    }
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.mat.opacity = Math.max(0, t.life / 0.32) * 0.8;
      if (t.life <= 0) t.mesh.visible = false;
    }
    if (this.muzzleLife > 0) {
      this.muzzleLife -= dt;
      const k = Math.max(0, this.muzzleLife / 0.09);
      this.muzzle.scale.setScalar(0.5 + (1 - k) * 1.4);
      this.muzzleMat.opacity = k;
      this.light.intensity = 40 * k;
      if (this.muzzleLife <= 0) {
        this.muzzle.visible = false;
        this.light.intensity = 0;
      }
    }
    for (const b of this.bubbles) {
      if (!b.target) continue;
      b.t += dt;
      const ch = b.target;
      if (ch.removed) {
        b.target = null;
        b.mesh.visible = false;
        continue;
      }
      const s = Math.min(1, b.t / 0.35);
      const grow = 2.1 * (1 - (1 - s) * (1 - s)) * (1 + Math.sin(this.time * 3) * 0.03);
      b.mesh.scale.set(grow, grow * 1.08, grow);
      b.mesh.position.set(ch.x, ch.y + 0.95 + Math.min(0.5, b.t * 0.7) + Math.sin(this.time * 2.6) * 0.06, ch.z);
    }
    this.markers.forEach((m, ch) => {
      if (!ch.targetable) {
        m.visible = false;
        return;
      }
      m.visible = true;
      m.position.set(ch.x, ch.y + 2.05 + Math.sin(this.time * 3 + ch.id) * 0.07, ch.z);
      m.rotation.y = this.time * 2;
    });

    const a = this.ambient;
    if (a) {
      const m = a.mesh.instanceMatrix.array as Float32Array;
      const t = this.time;
      for (let i = 0; i < a.n; i++) {
        const ph = a.phase[i];
        let x = a.base[i * 3];
        let y = a.base[i * 3 + 1];
        let z = a.base[i * 3 + 2];
        let s = 0.07;
        if (a.kind === "fireflies") {
          x += Math.sin(t * 0.5 + ph) * 1.6;
          y += Math.sin(t * 0.8 + ph * 2) * 0.5;
          z += Math.cos(t * 0.43 + ph) * 1.6;
          s = 0.1 * Math.max(0.1, Math.sin(t * 1.7 + ph * 3));
        } else if (a.kind === "petals") {
          const fall = (t * 0.45 + ph) % 9;
          y = 8.5 - fall;
          x += Math.sin(t * 0.6 + ph) * 1.4 + fall * 0.5;
          z += Math.cos(t * 0.5 + ph) * 1.2;
          s = 0.08;
        } else if (a.kind === "bubbles" || a.kind === "sparks") {
          const rise = (t * (a.kind === "sparks" ? 0.8 : 0.4) + ph) % 9;
          y = 0.2 + rise;
          x += Math.sin(t * 0.7 + ph) * 0.8;
          z += Math.cos(t * 0.6 + ph) * 0.8;
          s = a.kind === "sparks" ? 0.06 * Math.max(0.2, Math.sin(t * 3 + ph)) : 0.09;
        } else {
          x += Math.sin(t * 0.2 + ph) * 2;
          y += Math.sin(t * 0.3 + ph * 1.7) * 0.8;
          z += Math.cos(t * 0.17 + ph) * 2;
          s = 0.045;
        }
        const o = i * 16;
        m[o] = s;
        m[o + 1] = m[o + 2] = m[o + 3] = m[o + 4] = 0;
        m[o + 5] = s;
        m[o + 6] = m[o + 7] = m[o + 8] = m[o + 9] = 0;
        m[o + 10] = s;
        m[o + 11] = 0;
        m[o + 12] = x;
        m[o + 13] = y;
        m[o + 14] = z;
        m[o + 15] = 1;
      }
      a.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Dọn hiệu ứng khi rời trận / đổi bản đồ. */
  clear() {
    this.puffs.count = this.puffs.mesh.count = 0;
    this.sparks.count = this.sparks.mesh.count = 0;
    for (const r of this.rings) {
      r.life = 0;
      r.mesh.visible = false;
    }
    for (const t of this.tracers) {
      t.life = 0;
      t.mesh.visible = false;
    }
    for (const b of this.bubbles) {
      b.target = null;
      b.mesh.visible = false;
    }
    this.markers.forEach((m) => m.removeFromParent());
    this.markers.clear();
    this.clearAmbient();
  }

  dispose() {
    this.clear();
    this.sparks.mesh.geometry.dispose();
    for (const p of [this.puffs, this.sparks]) {
      p.mesh.removeFromParent();
      p.mesh.dispose();
    }
    for (const r of this.rings) {
      r.mesh.removeFromParent();
      r.mat.dispose();
    }
    for (const t of this.tracers) {
      t.mesh.removeFromParent();
      t.mat.dispose();
    }
    for (const b of this.bubbles) b.mesh.removeFromParent();
    this.muzzle.removeFromParent();
    this.light.removeFromParent();
    for (const m of this.mats) m.dispose();
  }
}
