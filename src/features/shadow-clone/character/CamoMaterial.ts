import * as THREE from "three";
import { emptyPaintTexture, PAINT_MIN, PAINT_SIZE } from "./PaintLayer";

/** Uniform dùng chung cho mọi vật liệu của một nhân vật: đổi một chỗ, cả người đổi màu. */
export interface CamoUniforms {
  uCamo: { value: number };
  uCamoA: { value: THREE.Color };
  uCamoB: { value: THREE.Color };
  uCamoScale: { value: number };
  uFlash: { value: number };
  /** Khối màu vẽ tay (xem PaintLayer). */
  uPaint: { value: THREE.Data3DTexture };
  uPaintOn: { value: number };
}

export function createCamoUniforms(): CamoUniforms {
  return {
    uCamo: { value: 0 },
    uCamoA: { value: new THREE.Color(0x888888) },
    uCamoB: { value: new THREE.Color(0x666666) },
    uCamoScale: { value: 2.6 },
    uFlash: { value: 0 },
    uPaint: { value: emptyPaintTexture() },
    uPaintOn: { value: 0 },
  };
}

const vec3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(5)).join(", ")})`;

const NOISE = /* glsl */ `
#define PAINT_MIN ${vec3(PAINT_MIN)}
#define PAINT_INV ${vec3(PAINT_SIZE.map((s) => 1 / s))}
uniform float uCamo;
uniform float uCamoMul;
uniform vec3 uCamoA;
uniform vec3 uCamoB;
uniform float uCamoScale;
uniform float uFlash;
uniform sampler3D uPaint;
uniform float uPaintOn;
varying vec3 vCamoPos;
varying vec3 vRest;
vec3 scSrgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
float scHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float scNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(scHash(i), scHash(i + vec3(1, 0, 0)), f.x), mix(scHash(i + vec3(0, 1, 0)), scHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(scHash(i + vec3(0, 0, 1)), scHash(i + vec3(1, 0, 1)), f.x), mix(scHash(i + vec3(0, 1, 1)), scHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

/**
 * Vật liệu nhân vật có lớp nguỵ trang: pha màu gốc với hoạ tiết loang hai màu của bề mặt
 * môi trường. Hoạ tiết bám theo toạ độ thế giới nên trông như "chiếu" cảnh vật lên người;
 * hình dáng nhân vật giữ nguyên (chỉ đổi màu, không đổi hình).
 */
export function makeCamoMaterial(color: number, u: CamoUniforms, opts: { roughness?: number; mul?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.72, metalness: 0 });
  const mul = { value: opts.mul ?? 1 };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uCamo = u.uCamo;
    shader.uniforms.uCamoA = u.uCamoA;
    shader.uniforms.uCamoB = u.uCamoB;
    shader.uniforms.uCamoScale = u.uCamoScale;
    shader.uniforms.uFlash = u.uFlash;
    shader.uniforms.uCamoMul = mul;
    shader.uniforms.uPaint = u.uPaint;
    shader.uniforms.uPaintOn = u.uPaintOn;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRest;\nvarying vec3 vCamoPos;\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCamoPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRest = aRest;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          float n1 = scNoise(vCamoPos * uCamoScale);
          float n2 = scNoise(vCamoPos * uCamoScale * 2.9 + 11.0);
          vec3 camoCol = mix(uCamoA, uCamoB, smoothstep(0.5, 0.62, n1 * 0.72 + n2 * 0.28));
          camoCol *= 0.9 + 0.2 * n2;
          diffuseColor.rgb = mix(diffuseColor.rgb, camoCol, clamp(uCamo * uCamoMul, 0.0, 1.0));
          // Nét vẽ tay nằm trên cùng: lấy mẫu khối màu theo vị trí ở dáng nghỉ.
          if (uPaintOn > 0.5) {
            vec4 pt = texture(uPaint, (vRest - PAINT_MIN) * PAINT_INV);
            if (pt.a > 0.004) diffuseColor.rgb = mix(diffuseColor.rgb, scSrgbToLinear(pt.rgb / pt.a), min(1.0, pt.a));
          }
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.45, 0.9, 1.0) * uFlash;`,
      );
  };
  m.customProgramCacheKey = () => "sc-camo-v2";
  return m;
}
