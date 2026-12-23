// The parts of the body that worn armour covers stop drawing, so his jerkin's straps, hair and beard can't poke through
// a vest or a helm. meshy-armour.js marks each point of the body: `aZone` (1 chest, 2 hair, 3 shins and feet), `aCover`
// (sleeves, hips, hands, his own trousers) and `aHead`.
import * as THREE from 'three';
import { patchShader } from './shader-patch.js';

// Hands and trousers can be dyed as black leather instead of hidden, for a set without gloves or trousers of its own.
// Sleeves are always dyed; skin is too bright to take the dye.
const HIDDEN = 1;
const LEATHER = 2;

const SLEEVE_DYE = `if (uCover.x > 0.5 && vCover.x > 0.5) {
    float clothLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 dyed = clothLight * vec3(0.36, 0.34, 0.4);
    diffuseColor.rgb = mix(dyed, diffuseColor.rgb, smoothstep(0.2, 0.3, clothLight));
  }`;

const LEATHER_DYE = `if ((uCover.z > 1.5 && vCover.z > 0.5) || (uCover.w > 1.5 && vCover.w > 0.5)) {
    diffuseColor.rgb = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.09, 0.08, 0.08);
  }`;

const DISCARD_COVERED = `
  bool underChest = uHide.x > 0.5 && vZone > 0.5 && vZone < 1.5;
  bool underHelm = uHide.y > 0.5 && vZone > 1.5 && vZone < 2.5;
  bool underBoots = uHide.z > 0.5 && vZone > 2.5;
  if (underChest || underHelm || underBoots) discard;
  bool hipsHidden = uCover.y > 0.5 && vCover.y > 0.5;
  bool handsHidden = uCover.z > 0.5 && uCover.z < 1.5 && vCover.z > 0.5;
  bool trousersHidden = uCover.w > 0.5 && uCover.w < 1.5 && vCover.w > 0.5;
  if (hipsHidden || handsHidden || trousersHidden) discard;
  if (uHeadHidden > 0.5 && vHead > 0.5) discard;`;

// Returns { dress, show }: `dress` prepares one of the body's materials, `show` says what is covered now.
export function createCoveredBody() {
  const zones = { value: new THREE.Vector3(0, 0, 0) };
  const covers = { value: new THREE.Vector4(0, 0, 0, 0) };
  const isHeadHidden = { value: 0 };

  function dress(material) {
    patchShader(material, 'zones', shader => {
      shader.uniforms.uHide = zones;
      shader.uniforms.uCover = covers;
      shader.uniforms.uHeadHidden = isHeadHidden;
      markPoints(shader);
      hidePoints(shader);
    });
    return material;
  }

  // `parts`: what the worn pieces say they cover: 'arms', 'hips', 'hands', 'trousers', 'head', or 'handsLeather'...
  function show({ chest, hair, shins, parts }) {
    zones.value.set(+Boolean(chest), +Boolean(hair), +Boolean(shins));
    covers.value.fromArray(['arms', 'hips', 'hands', 'trousers'].map(part => howCovered(parts, part)));
    isHeadHidden.value = +parts.includes('head');
  }

  return { dress, show };
}

function howCovered(parts, part) {
  if (parts.includes(part)) return HIDDEN;
  return parts.includes(part + 'Leather') ? LEATHER : 0;
}

function markPoints(shader) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute float aZone;
      varying float vZone;
      attribute vec4 aCover;
      varying vec4 vCover;
      attribute float aHead;
      varying float vHead;`,
    )
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = aZone;\nvCover = aCover;\nvHead = aHead;');
}

function hidePoints(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform vec3 uHide;
      varying float vZone;
      uniform vec4 uCover;
      varying vec4 vCover;
      uniform float uHeadHidden;
      varying float vHead;`,
    )
    .replace('#include <color_fragment>', SLEEVE_DYE + LEATHER_DYE + '\n#include <color_fragment>')
    .replace('void main() {', 'void main() {\n' + DISCARD_COVERED);
}
