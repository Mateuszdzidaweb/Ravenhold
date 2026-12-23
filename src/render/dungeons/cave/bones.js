// Old, dirty bones and skulls. In Dark fantasy a bone swells into knobs at both ends, and a skull has a face; both are
// grimed underneath where they lie in the dirt, and each has its own tint. Elsewhere they are a rod and a ball.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { createCopies } from '../copies.js';

const BONE_COLOUR = 0x8a8272;
const SKULL_COLOUR = 0x9c9482;
const HALF_LENGTH = 0.275; // metres, of a bone
const SKULL_RADIUS = 0.13; // metres
const SKULL_TILT = 1.2; // radians: tipped back, its face turned up to the camera

export function createBones(places) {
  if (THEME.id === 'dark') return createCopies(createBoneShape(), createBoneMaterial(), places, false);
  const rod = new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5).rotateZ(Math.PI / 2);
  return createCopies(rod, new THREE.MeshStandardMaterial({ color: BONE_COLOUR, roughness: 0.85 }), places, false);
}

export function createSkulls(places) {
  if (THEME.id === 'dark') return createCopies(createSkullShape(), createSkullMaterial(), places, false);
  const ball = new THREE.SphereGeometry(SKULL_RADIUS, 8, 6).scale(1, 0.85, 1.15);
  return createCopies(ball, new THREE.MeshStandardMaterial({ color: SKULL_COLOUR, roughness: 0.8 }), places, false);
}

function createBoneShape() {
  const steps = 12;
  const outline = [];
  for (let step = 0; step <= steps; step++) {
    const along = -HALF_LENGTH + (2 * HALF_LENGTH * step) / steps;
    const fromMiddle = Math.abs(along) / HALF_LENGTH;
    const knob = Math.max(0, (fromMiddle - 0.72) / 0.28);
    const swelling = 0.03 * Math.sin(knob * Math.PI * 0.8) * (1 - 0.35 * knob);
    outline.push(new THREE.Vector2(0.026 + swelling + 0.004 * fromMiddle, along));
  }
  outline[0].x = 0.012;
  outline[steps].x = 0.012;
  return new THREE.LatheGeometry(outline, 7).rotateZ(Math.PI / 2);
}

// A ball pulled into a cranium with a brow, cheeks and a jaw.
function createSkullShape() {
  const geometry = new THREE.SphereGeometry(SKULL_RADIUS, 14, 10);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const front = Math.max(0, z / SKULL_RADIUS);
    const low = Math.max(0, -y / SKULL_RADIUS);
    const isFace = front > 0.2 && low > 0.2;
    const setBack = isFace ? 0.03 * low * front : 0;
    const flatBase = low > 0.55 ? 0.02 * (low - 0.55) : 0;
    position.setXYZ(index, x * (1 - 0.28 * front * low), y * 0.88 + flatBase, z * 1.15 - setBack);
  }
  geometry.computeVertexNormals();
  return geometry.rotateX(-SKULL_TILT);
}

function createBoneMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: BONE_COLOUR, roughness: 0.85 });
  material.onBeforeCompile = shader => shadeInDirt(shader, { dirtTop: '0.07' });
  material.customProgramCacheKey = () => 'boneS';
  return material;
}

// The eye sockets and the nose are shaded in, dark and soft-edged, from the skull's shape before it was tilted.
function createSkullMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: SKULL_COLOUR, roughness: 0.8 });
  const cos = Math.cos(SKULL_TILT).toFixed(4);
  const sin = Math.sin(SKULL_TILT).toFixed(4);
  const upright = `vec3(
    position.x,
    position.y * ${cos} - position.z * ${sin},
    position.y * ${sin} + position.z * ${cos}
  )`;
  const face = `
    if (vShape.z > 0.06) {
      float eye = 1.0 - smoothstep(0.024, 0.04, length(vec2(abs(vShape.x) - 0.047, vShape.y - 0.006)));
      float nose = 1.0 - smoothstep(0.008, 0.02, length(vec2(abs(vShape.x) * 1.6, vShape.y + 0.045)));
      diffuseColor.rgb *= 1.0 - 0.88 * max(eye, nose) * smoothstep(0.06, 0.1, vShape.z);
    }`;
  material.onBeforeCompile = shader => {
    shadeInDirt(shader, { shape: upright, dirtTop: '0.14', details: face });
  };
  material.customProgramCacheKey = () => 'skullS';
  return material;
}

// `dirtTop`: how high the grime comes, in metres. `details`: GLSL for more shading, which can read vShape, the place on
// the shape; `shape` is the GLSL for that place.
// The tint comes from where the piece lies, so it needs no data of its own.
function shadeInDirt(shader, { dirtTop, shape = 'position', details = '' }) {
  const varyings = 'varying vec3 vShape;\nvarying float vTint;\nvarying float vHeight;';
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${varyings}`).replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
      vShape = ${shape};
      vTint = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      vHeight = (instanceMatrix * vec4(position, 1.0)).y;`,
  );
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${varyings}`).replace(
    '#include <color_fragment>',
    `#include <color_fragment>
      vec3 ownTint = mix(vec3(0.9, 0.88, 0.83), vec3(1.08, 1.05, 0.98), vTint);
      diffuseColor.rgb *= ownTint * mix(0.45, 1.0, smoothstep(0.0, ${dirtTop}, vHeight));
      ${details}`,
  );
}
