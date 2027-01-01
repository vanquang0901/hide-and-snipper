import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Rng } from "../core/math";

/**
 * Thư viện hình khối và vật liệu dùng chung cho mọi bản đồ. Mọi hình đều có kích thước
 * đơn vị (gói trong hộp 1×1×1, tâm ở gốc) để co giãn bằng ma trận instance, nhờ đó cả
 * bản đồ chỉ cần vài chục lệnh vẽ.
 */
export type GeoKey =
  | "box"
  | "rbox"
  | "rbox2"
  | "cyl"
  | "cyl8"
  | "cyl6"
  | "taper"
  | "cone"
  | "cone4"
  | "sphere"
  | "dome"
  | "blob"
  | "rock"
  | "torus"
  | "torusFat"
  | "arch"
  | "prism"
  | "capsule";

export type MatKey = "matte" | "soft" | "gloss" | "metal" | "glow" | "glass" | "water" | "cloud";

const geos = new Map<GeoKey, THREE.BufferGeometry>();
const mats = new Map<MatKey, THREE.Material>();

function lumpy(detail: number, amount: number, seed: number) {
  const base = new THREE.IcosahedronGeometry(0.5, detail);
  base.deleteAttribute("normal");
  base.deleteAttribute("uv");
  const g = mergeVertices(base, 1e-4);
  base.dispose();
  const rng = new Rng(seed);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(1 + rng.range(-amount, amount));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function prism() {
  // Lăng trụ tam giác (mái nhà): tam giác trong mặt XY, đùn theo trục Z.
  const a = [-0.5, -0.5];
  const b = [0.5, -0.5];
  const c = [0, 0.5];
  const f = 0.5;
  const k = -0.5;
  const verts: number[] = [];
  const tri = (p: number[], q: number[], r: number[]) => verts.push(...p, ...q, ...r);
  tri([a[0], a[1], f], [b[0], b[1], f], [c[0], c[1], f]);
  tri([b[0], b[1], k], [a[0], a[1], k], [c[0], c[1], k]);
  const quad = (p: number[], q: number[]) => {
    tri([p[0], p[1], f], [p[0], p[1], k], [q[0], q[1], k]);
    tri([p[0], p[1], f], [q[0], q[1], k], [q[0], q[1], f]);
  };
  quad(b, a);
  quad(c, b);
  quad(a, c);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

function makeGeo(key: GeoKey): THREE.BufferGeometry {
  switch (key) {
    case "box":
      return new THREE.BoxGeometry(1, 1, 1);
    case "rbox":
      return new RoundedBoxGeometry(1, 1, 1, 3, 0.09);
    case "rbox2":
      return new RoundedBoxGeometry(1, 1, 1, 4, 0.22);
    case "cyl":
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 22);
    case "cyl8":
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    case "cyl6":
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
    case "taper":
      return new THREE.CylinderGeometry(0.32, 0.5, 1, 14);
    case "cone":
      return new THREE.ConeGeometry(0.5, 1, 22);
    case "cone4":
      return new THREE.ConeGeometry(0.7071, 1, 4, 1, false, Math.PI / 4);
    case "sphere":
      return new THREE.SphereGeometry(0.5, 22, 14);
    case "dome": {
      const g = new THREE.SphereGeometry(0.5, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      g.scale(1, 2, 1);
      g.translate(0, -0.5, 0);
      return g;
    }
    case "blob":
      return lumpy(2, 0.07, 11);
    case "rock":
      return lumpy(1, 0.16, 23);
    case "torus": {
      const g = new THREE.TorusGeometry(0.5, 0.055, 8, 28);
      g.rotateX(Math.PI / 2);
      return g;
    }
    case "torusFat": {
      const g = new THREE.TorusGeometry(0.42, 0.16, 10, 26);
      g.rotateX(Math.PI / 2);
      return g;
    }
    case "arch":
      return new THREE.TorusGeometry(0.5, 0.09, 8, 18, Math.PI);
    case "prism":
      return prism();
    case "capsule":
      return new THREE.CapsuleGeometry(0.25, 0.5, 6, 14);
  }
}

export function geo(key: GeoKey) {
  let g = geos.get(key);
  if (!g) {
    g = makeGeo(key);
    geos.set(key, g);
  }
  return g;
}

function makeMat(key: MatKey): THREE.Material {
  switch (key) {
    case "matte":
      return new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
    case "soft":
      return new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
    case "gloss":
      return new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.02 });
    case "metal":
      return new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.82 });
    case "glow":
      return new THREE.MeshBasicMaterial({ toneMapped: false });
    case "glass":
      return new THREE.MeshStandardMaterial({
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
    case "water":
      return new THREE.MeshStandardMaterial({
        roughness: 0.1,
        metalness: 0.25,
        transparent: true,
        opacity: 0.86,
      });
    case "cloud":
      return new THREE.MeshStandardMaterial({
        roughness: 1,
        metalness: 0,
        fog: false,
        emissive: 0xffffff,
        emissiveIntensity: 0.12,
      });
  }
}

export function mat(key: MatKey) {
  let m = mats.get(key);
  if (!m) {
    m = makeMat(key);
    m.name = `kit-${key}`;
    mats.set(key, m);
  }
  return m;
}

export const MAT_CASTS: Record<MatKey, boolean> = {
  matte: true,
  soft: true,
  gloss: true,
  metal: true,
  glow: false,
  glass: false,
  water: false,
  cloud: false,
};

export const MAT_RECEIVES: Record<MatKey, boolean> = {
  matte: true,
  soft: true,
  gloss: true,
  metal: true,
  glow: false,
  glass: false,
  water: true,
  cloud: false,
};

export function disposeKit() {
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  geos.clear();
  mats.clear();
}
