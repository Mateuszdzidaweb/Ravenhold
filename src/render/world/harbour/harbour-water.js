// The harbour's water. In Dark fantasy a line of foam breathes along the quay wall, with broken bits drifting off it.
import * as THREE from 'three';
import { QUAY_X } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { WATER_LEVEL } from './harbour-sizes.js';

const isDark = THEME.id === 'dark';

const WIDTH = 140; // metres
const LENGTH = 340;
const BED_LEVEL = -2.4;
const QUAY_WALL = 1.2; // the wall's thickness, out from the quay's line

export function addHarbourWater({ textures, world, time }) {
  const water = addSheet(world.town, createWaterMaterial(textures, time), WATER_LEVEL);
  water.receiveShadow = true;
  world.water = water; // its ripples are moved by the game (src/game/world-motion.js)
  addSheet(world.town, new THREE.MeshStandardMaterial({ color: 0x0c2026, roughness: 1 }), BED_LEVEL);
}

function addSheet(town, material, y) {
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, LENGTH), material);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(QUAY_X - WIDTH / 2, y, 0);
  town.add(sheet);
  return sheet;
}

function createWaterMaterial({ waterNormal }, time) {
  const material = new THREE.MeshStandardMaterial({
    color: isDark ? 0x12292e : 0x1f4b55,
    roughness: 0.06,
    metalness: 0.15,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    transparent: true,
    opacity: 0.93,
    envMapIntensity: isDark ? 0.45 : 1,
  });
  waterNormal.repeat.set(14, 34);
  if (isDark) addFoam(material, time);
  return material;
}

const FOAM_DECLARATIONS = `#include <common>
uniform float uTime;
varying vec3 vPlace;
float foamHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float foamNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(foamHash(i), foamHash(i + vec2(1, 0)), f.x),
    mix(foamHash(i + vec2(0, 1)), foamHash(i + vec2(1, 1)), f.x),
    f.y);
}`;

const FOAM_COLOUR = `#include <color_fragment>
float fromWall = ${(QUAY_X - QUAY_WALL).toFixed(2)} - vPlace.x;
if (fromWall < 2.2 && abs(vPlace.z) < 60.0) {
  float drift = uTime * 0.35,
    breath = foamNoise(vec2(vPlace.z * 1.3 + drift, drift * 0.7)),
    bits = foamNoise(vec2(vPlace.z * 6.0 - drift * 1.7, fromWall * 5.0 + drift));
  float line = 1.0 - smoothstep(0.02, 0.18 + 0.3 * breath, fromWall);
  float scum = smoothstep(0.72, 0.9, bits) * (1.0 - smoothstep(0.2, 1.4, fromWall));
  float f = clamp(line * (0.7 + 0.3 * bits) + scum * 0.45, 0.0, 1.0) * smoothstep(60.0, 57.0, abs(vPlace.z));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.37, 0.37), f * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 1.0, f);
  gFoam = f;
}`;

function addFoam(material, time) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FOAM_DECLARATIONS)
      .replace('#include <color_fragment>', FOAM_COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.5, gFoam);',
      )
      .replace('void main() {', 'float gFoam = 0.0;\nvoid main() {');
  };
  material.customProgramCacheKey = () => 'harbourWater';
}
