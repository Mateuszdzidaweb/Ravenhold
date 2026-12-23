// How worn pieces look: a set's own pieces as they were made, the standard ones dyed by tier with trim by rarity.
import * as THREE from 'three';
import { addRim } from '../hero/rim-light.js';
import { DARKEST, DARKEST_HOOD, polish } from './polish.js';
import { patchShader } from './shader-patch.js';

// by tier
const DYES = [
  [0.94, 0.75, 0.55],
  [0.78, 1.05, 0.84],
  [0.65, 0.88, 1.35],
  [1.28, 0.58, 0.49],
  [0.74, 0.68, 0.96],
];

// by rarity
const TRIMS = [
  [0.86, 0.68, 0.49],
  [0.93, 1.08, 1.18],
  [1.6, 1.05, 0.43],
  [1.65, 0.62, 0.31],
];

const DYE_UNIFORMS = `#include <common>
uniform vec3 armourDye;
uniform vec3 armourTrim;
uniform float armourGrade;`;

// Bright grey or brass is trim, the rest is dyed.
const DYE_COLOUR = `#include <color_fragment>
vec3 baseGear = diffuseColor.rgb;
float brightness = dot(baseGear, vec3(0.2126, 0.7152, 0.0722));
float peak = max(baseGear.r, max(baseGear.g, baseGear.b));
float saturation = 1.0 - min(baseGear.r, min(baseGear.g, baseGear.b)) / max(peak, 0.0001);
float steel = 1.0 - smoothstep(0.14, 0.4, saturation);
float brass = step(baseGear.b, baseGear.g) * smoothstep(0.55, 0.8, baseGear.g / max(baseGear.r, 0.0001));
float trim = max(steel, brass) * smoothstep(0.045, 0.2, brightness);
vec3 dyed = mix(baseGear, vec3(brightness), 0.34) * armourDye;
diffuseColor.rgb = mix(dyed, brightness * armourTrim, trim);`;

const DYE_METAL = `#include <metalnessmap_fragment>
metalnessFactor = trim * (0.18 + 0.36 * armourGrade);
roughnessFactor = mix(0.78, 0.59 - 0.16 * armourGrade, trim);`;

// `code`: the item's tier and rarity in one number (tier * 4 + rarity + 1). Adds the new materials to `materials`.
export function dressPiece(objects, { slot, code, isFromSet, materials }) {
  const darkest = slot === 'helmet' ? DARKEST_HOOD : DARKEST;
  for (const object of objects) {
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const material = polish(mesh.material.clone(), darkest);
      material.side = THREE.DoubleSide;
      if (!isFromSet) dyeArmour(material, code);
      mesh.material = addRim(material);
      materials.push(material);
    });
  }
}

function dyeArmour(material, code) {
  const rarity = (code - 1) % 4;
  const tier = Math.min(DYES.length - 1, Math.floor((code - 1) / 4));
  material.bumpScale = 0.48;
  material.emissiveMap = null;
  material.emissive.setRGB(0, 0, 0);
  patchShader(material, 'armourFinish', shader => {
    shader.uniforms.armourDye = { value: new THREE.Color(...DYES[tier]) };
    shader.uniforms.armourTrim = { value: new THREE.Color(...TRIMS[rarity]) };
    shader.uniforms.armourGrade = { value: rarity / 3 };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', DYE_UNIFORMS)
      .replace('#include <color_fragment>', DYE_COLOUR)
      .replace('#include <metalnessmap_fragment>', DYE_METAL);
  });
}
