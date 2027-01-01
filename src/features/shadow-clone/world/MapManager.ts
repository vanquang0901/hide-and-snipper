import * as THREE from "three";
import type { Settings } from "../core/types";
import type { VFXManager } from "../core/VFXManager";
import { MapBuilder, type BuiltMap, type MapDefinition } from "./MapBuilder";
import { Sky } from "./Sky";

const _d = new THREE.Vector3();

/**
 * Nạp / gỡ bản đồ và áp ánh sáng riêng của từng bản đồ: mặt trời + bóng đổ, ánh sáng trời,
 * sương mù, vòm trời và hạt bay trong không khí.
 */
export class MapManager {
  current: BuiltMap | null = null;
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  readonly sky = new Sky();
  private quality: Settings["quality"] = "high";

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGLRenderer,
    private vfx: VFXManager,
  ) {
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.045;
    scene.add(this.sun, this.sun.target, this.hemi, this.sky.group);
  }

  /** Dựng bản đồ theo định nghĩa và đưa vào cảnh. Bản đồ cũ (nếu có) bị gỡ. */
  load(def: MapDefinition): BuiltMap {
    this.unload();
    const b = new MapBuilder(def);
    def.build(b);
    const map = b.finalize(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.scene.add(map.group);
    this.current = map;

    const L = def.lighting;
    this.sky.apply(L);
    this.sun.color.setHex(L.sun.color);
    this.sun.intensity = L.sun.intensity;
    _d.set(L.sun.dir[0], L.sun.dir[1], L.sun.dir[2]).normalize();
    this.sun.position.copy(_d).multiplyScalar(170);
    this.sun.target.position.set(0, 0, 0);
    const half = Math.max(def.hx, def.hz) + 16;
    const cam = this.sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 20;
    cam.far = 400;
    cam.updateProjectionMatrix();
    this.hemi.color.setHex(L.hemi.sky);
    this.hemi.groundColor.setHex(L.hemi.ground);
    this.hemi.intensity = L.hemi.intensity;
    this.scene.fog = new THREE.Fog(L.fog.color, L.fog.near, L.fog.far);
    this.scene.background = new THREE.Color(L.sky.horizon);
    this.scene.environmentIntensity = L.env;
    this.renderer.toneMappingExposure = L.exposure;
    this.vfx.setAmbient(def.ambient.kind, def.ambient.color, def.ambient.count, def.hx, def.hz);
    this.applyQuality(this.quality);
    return map;
  }

  applyQuality(q: Settings["quality"]) {
    this.quality = q;
    const size = q === "high" ? 4096 : 2048;
    const enabled = q !== "low";
    const sh = this.sun.shadow;
    this.sun.castShadow = enabled;
    if (sh.mapSize.x !== size) {
      sh.mapSize.set(size, size);
      sh.map?.dispose();
      sh.map = null;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  unload() {
    if (!this.current) return;
    this.current.dispose();
    this.current = null;
  }

  update(camera: THREE.Camera) {
    this.sky.follow(camera);
  }

  dispose() {
    this.unload();
    this.sun.shadow.map?.dispose();
    this.sun.removeFromParent();
    this.sun.target.removeFromParent();
    this.hemi.removeFromParent();
    this.sky.dispose();
    this.sun.dispose();
    this.hemi.dispose();
  }
}
