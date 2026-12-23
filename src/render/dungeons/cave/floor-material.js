// What the cave's floor is made of: its painted picture, with the detail and relief of a scan of mud and stones, and of
// flagstones where the burial chambers are paved. The scans' own brightness is evened out: they add detail, not light.
import * as THREE from 'three';
import { FADE_GLSL } from './scan-glsl.js';

const MUD_TILE = 4.5; // metres; smaller, and its gravel reads as fine speckle from the camera
const PAVING_TILE = 2.4; // metres

const PAVING_UNIFORMS_GLSL = `
uniform sampler2D uPaving, uPavingNormal, uPavingMask;
float paved;
#define PAVING_UV (vFloorUv * ${(MUD_TILE / PAVING_TILE).toFixed(4)})`;

const PAVING_COLOUR_GLSL = `
paved = texture2D(uPavingMask, vMapUv).r;
detail = mix(detail, fadeColour(texture2D(uPaving, PAVING_UV).rgb, 0.35) * 7.8, paved);`;

const PAVING_RELIEF_GLSL = 'relief = mix(relief, texture2D(uPavingNormal, PAVING_UV).xyz * 2.0 - 1.0, paved);';

// `scans` and `paving` (the mask that says where) may be null.
export function createFloorMaterial(picture, scans, paving) {
  // matte: a shine would be most of a light's cost on the biggest surface in view
  const material = new THREE.MeshLambertMaterial({ map: picture });
  if (!scans) return material;
  material.onBeforeCompile = shader => {
    addUniforms(shader, scans, paving);
    addScans(shader, paving !== null);
  };
  material.customProgramCacheKey = () => (paving ? 'caveFloorCrypt' : 'caveFloor');
  return material;
}

function addUniforms(shader, { caveFloor, crypt }, paving) {
  shader.uniforms.uMud = { value: caveFloor.map };
  shader.uniforms.uMudNormal = { value: caveFloor.normal };
  if (!paving) return;
  shader.uniforms.uPaving = { value: crypt.map };
  shader.uniforms.uPavingNormal = { value: crypt.normal };
  shader.uniforms.uPavingMask = { value: paving };
}

function addScans(shader, isPaved) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vFloorUv;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vFloorUv = (modelMatrix * vec4(transformed, 1.0)).xz / ${MUD_TILE.toFixed(2)};`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform sampler2D uMud, uMudNormal;
      varying vec2 vFloorUv;
      ${FADE_GLSL}
      ${isPaved ? PAVING_UNIFORMS_GLSL : ''}`,
    )
    .replace(
      '#include <map_fragment>',
      `vec4 sampledDiffuseColor = texture2D(map, vMapUv);
      vec3 detail = fadeColour(texture2D(uMud, vFloorUv).rgb, 0.35) * 8.0;
      ${isPaved ? PAVING_COLOUR_GLSL : ''}
      diffuseColor *= vec4(sampledDiffuseColor.rgb * detail, 1.0);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      vec3 relief = texture2D(uMudNormal, vFloorUv).xyz * 2.0 - 1.0;
      ${isPaved ? PAVING_RELIEF_GLSL : ''}
      vec3 upright = normalize(vec3(relief.x * 1.3, relief.z, -relief.y * 1.3));
      normal = normalize((viewMatrix * vec4(upright, 0.0)).xyz);`,
    );
}
