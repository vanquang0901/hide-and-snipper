import * as THREE from "three";
import { geo } from "../world/kit";
import type { Character } from "./Character";

/**
 * Súng ngắm quan sát của Seeker ("Spotter"): thân gỗ, nòng dài, ống ngắm to bản.
 * Gắn vào bàn tay phải; khi tay giơ ngang, trục -Y của tay hướng về phía trước.
 */
export function attachRifle(ch: Character) {
  const mats = {
    body: new THREE.MeshStandardMaterial({ color: 0x3a3f52, roughness: 0.45, metalness: 0.55 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb8824a, roughness: 0.7 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4, metalness: 0.2 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x4cc9f0, roughness: 0.05, metalness: 0.4, emissive: 0x4cc9f0, emissiveIntensity: 0.5 }),
  };
  const g = new THREE.Group();
  const add = (geoKey: Parameters<typeof geo>[0], m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0) => {
    const mesh = new THREE.Mesh(geo(geoKey), m);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.x = rx;
    mesh.castShadow = true;
    g.add(mesh);
  };
  // nòng hướng -Y, ống ngắm nằm phía +Z (sẽ là "phía trên" khi tay giơ ngang)
  add("rbox", mats.wood, 0, 0.16, 0, 0.09, 0.5, 0.13);
  add("rbox", mats.body, 0, -0.18, 0.01, 0.08, 0.42, 0.1);
  add("cyl", mats.body, 0, -0.62, 0.01, 0.05, 0.62, 0.05);
  add("cyl", mats.accent, 0, -0.93, 0.01, 0.075, 0.09, 0.075);
  add("cyl", mats.body, 0, -0.12, 0.12, 0.1, 0.42, 0.1);
  add("cyl", mats.accent, 0, 0.08, 0.12, 0.125, 0.06, 0.125);
  add("cyl", mats.lens, 0, -0.335, 0.12, 0.09, 0.02, 0.09);
  add("box", mats.body, 0, -0.12, 0.065, 0.03, 0.12, 0.05);
  g.position.set(0.02, 0.02, 0.04);
  ch.model.rig.handR.add(g);
  return {
    group: g,
    dispose() {
      g.removeFromParent();
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}
