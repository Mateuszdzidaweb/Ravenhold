// The stone itself: dark rock split by glowing veins, which are worked out for each pixel from its place on the stone,
// without a texture.
import * as THREE from 'three';
import { MODELS } from '../../models.js';

const SCALE = 0.85; // the model is 3.1 metres across

// Until the model has loaded.
const STAND_IN = new THREE.DodecahedronGeometry(0.62, 0).scale(0.75, 1.75, 0.65).translate(0, 1.05, 0);

const NOISE_GLSL = `
varying vec3 vOp;
uniform float uGlow, uCrack;
uniform vec3 uVein;
float rH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float rN(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(rH(i), rH(i + vec3(1,0,0)), f.x), mix(rH(i + vec3(0,1,0)), rH(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(rH(i + vec3(0,0,1)), rH(i + vec3(1,0,1)), f.x), mix(rH(i + vec3(0,1,1)), rH(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}`;

// `low` is a glow welling up from the stone's foot; `top`, the crystal spikes that burst out of its top.
const VEINS_GLSL = `
{
  vec3 q = vOp * vec3(2.6, 1.5, 2.6);
  float n = rN(q) * 0.65 + rN(q * 2.3 + 7.0) * 0.35;
  float w = 0.022 + uCrack * 0.035, v = smoothstep(w, 0.0, abs(n - 0.5));
  float low = smoothstep(1.4, 0.0, vOp.y) * 0.35;
  float top = smoothstep(1.55, 2.3, vOp.y);
  totalEmissiveRadiance = uVein * (v * (0.7 + uGlow * 1.1) + low * uGlow * 0.25 + top * (0.5 + uGlow * 0.8));
}`;

// `glow`: how bright the veins are; `cracks`: how wide, 0 to 1. Both are uniforms: set their `value`.
export function createVeinedRock(colour) {
  const glow = { value: 0.5 };
  const cracks = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    color: 0x4e4a54,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
    emissive: 0xffffff,
  });
  material.customProgramCacheKey = () => 'riftstone';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uGlow: glow,
      uCrack: cracks,
      uVein: { value: new THREE.Color(colour) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${VEINS_GLSL}`);
  };
  const mesh = new THREE.Mesh(getShape(), material);
  mesh.scale.setScalar(SCALE);
  mesh.castShadow = true;
  return { mesh, material, glow, cracks };
}

function getShape() {
  const model = MODELS.props.rift_stone;
  return model ? model.gltf.scene.getObjectByProperty('isMesh', true).geometry : STAND_IN;
}
