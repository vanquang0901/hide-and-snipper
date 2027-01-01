import * as THREE from "three";
import { Rng } from "../core/math";
import type { MapLighting } from "./MapBuilder";

/** Vòm trời chuyển sắc + quầng mặt trời/mặt trăng + sao (bản đồ đêm). Luôn bám theo camera. */
export class Sky {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private geo: THREE.SphereGeometry;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private starGeo: THREE.BufferGeometry;

  constructor() {
    this.geo = new THREE.SphereGeometry(1000, 32, 16);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uBottom: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = d.y > 0.0 ? mix(uHorizon, uTop, pow(d.y, 0.55)) : mix(uHorizon, uBottom, pow(-d.y, 0.45));
          float s = max(dot(d, uSunDir), 0.0);
          c += uSunColor * (smoothstep(0.9993, 0.9997, s) * 0.9 + pow(s, 64.0) * 0.22 + pow(s, 8.0) * 0.1);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(this.geo, this.mat);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.group.add(dome);

    const rng = new Rng(99);
    const pts: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = rng.range(0, Math.PI * 2);
      const y = rng.range(0.08, 1);
      const r = Math.sqrt(1 - y * y);
      pts.push(Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900);
    }
    this.starGeo = new THREE.BufferGeometry();
    this.starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.stars = new THREE.Points(this.starGeo, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.group.add(this.stars);
  }

  apply(l: MapLighting) {
    const u = this.mat.uniforms;
    (u.uTop.value as THREE.Color).setHex(l.sky.top);
    (u.uHorizon.value as THREE.Color).setHex(l.sky.horizon);
    (u.uBottom.value as THREE.Color).setHex(l.sky.bottom);
    (u.uSunDir.value as THREE.Vector3).set(...l.sun.dir).normalize();
    (u.uSunColor.value as THREE.Color).setHex(l.sun.color);
    this.stars.visible = !!l.stars;
  }

  follow(camera: THREE.Camera) {
    this.group.position.copy(camera.position);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
  }
}
