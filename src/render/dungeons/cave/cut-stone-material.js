// Cut stone, for the altar, coffins, plinths and pillars: the crypt's blocks, projected from three sides in each box's
// own space, so the courses run level along it however it is turned. Each box starts at a different block.
// For boxes 1 m wide, scaled by their instance.
import * as THREE from 'three';
import { FADE_GLSL, THREE_SIDES_GLSL } from './scan-glsl.js';

const TILE = 1.6; // metres

export function createCutStoneMaterial(colour, scan) {
  const material = new THREE.MeshLambertMaterial({ color: colour });
  material.onBeforeCompile = shader => {
    shader.uniforms.uStone = { value: scan.map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStonePlace;\nvarying vec3 vStoneFacing;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 stoneSize = vec3(1.0);
        vec3 stoneAt = vec3(0.0);
        #ifdef USE_INSTANCING
          stoneSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          stoneAt = instanceMatrix[3].xyz;
        #endif
        vStonePlace = transformed * stoneSize + vec3(stoneAt.x + stoneAt.z, stoneAt.y, stoneAt.z - stoneAt.x);
        vStoneFacing = objectNormal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uStone;
        varying vec3 vStonePlace;
        varying vec3 vStoneFacing;
        ${FADE_GLSL}
        ${THREE_SIDES_GLSL}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 stoneScan = readFromThreeSides(uStone, vStonePlace / ${TILE.toFixed(2)}, normalize(vStoneFacing));
        diffuseColor.rgb *= fadeColour(stoneScan, 0.25) * 6.4;`,
      );
  };
  material.customProgramCacheKey = () => 'caveCutStone';
  return material;
}
