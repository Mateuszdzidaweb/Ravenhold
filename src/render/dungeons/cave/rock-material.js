// The cave's rock: a photographed scan and its relief, greyed and tinted by the material's colour and each rock's own.
// Wet rock is darker, with runnels of seeping water that glint where a torch's light falls on them.
import * as THREE from 'three';
import { reliefNormal, TRI_RELIEF } from '../../cave.js';
import { FADE_GLSL, THREE_SIDES_GLSL } from './scan-glsl.js';

const TILE = 4.5; // metres
const WATER_MARK = '// water';

// `scan`: { map, normal }, or nothing in the themes without scans. `isWet`: the rocks say how wet each is (`wet`, see
// rocks() in cave.js).
export function createRockMaterial(colour, scan, isWet = false) {
  // matte, like the floor
  const material = new THREE.MeshLambertMaterial({ color: colour, flatShading: true });
  if (!scan) return material;
  material.onBeforeCompile = shader => {
    addScan(shader, scan);
    if (isWet) addWater(shader);
  };
  material.customProgramCacheKey = () => (isWet ? 'caveRockWet' : 'caveRock');
  return material;
}

function addScan(shader, { map, normal }) {
  shader.uniforms.uRock = { value: map };
  shader.uniforms.uRockN = { value: normal };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      mat4 rockToWorld = modelMatrix;
      #ifdef USE_INSTANCING
        rockToWorld = rockToWorld * instanceMatrix;
      #endif
      vWp = (rockToWorld * vec4(transformed, 1.0)).xyz;
      vWn = normalize(mat3(rockToWorld) * objectNormal);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform sampler2D uRock, uRockN;
      varying vec3 vWp;
      varying vec3 vWn;
      ${FADE_GLSL}
      ${THREE_SIDES_GLSL}
      ${TRI_RELIEF}`,
    )
    .replace(
      '#include <map_fragment>',
      `vec3 rockScan = readFromThreeSides(uRock, vWp / ${TILE.toFixed(2)}, normalize(vWn));
      diffuseColor.rgb *= fadeColour(rockScan, 0.2) * 6.4;
      ${WATER_MARK}`,
    )
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${reliefNormal(TILE, 1.0)}`);
}

// After addScan. The glint is the light's own matte share added again on the runnels: no shine and no new light.
function addWater(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aWet;\nvarying float vWet;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = aWet;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vWet;')
    .replace(
      WATER_MARK,
      `float glint = 0.0;
      if (vWet > 0.01) {
        float bend = sin(vWp.y * 1.9 + vWp.x * 2.3) * 1.4;
        float runnel = smoothstep(0.5, 0.85, sin(vWp.x * 6.1 + vWp.z * 4.7 + bend) * 0.5 + 0.5);
        float foot = 1.0 - smoothstep(0.1, 0.8, vWp.y);
        float wetness = vWet * (0.55 + 0.45 * max(runnel, foot));
        glint = vWet * runnel;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.68, 0.7, 0.72), wetness);
      }`,
    )
    .replace(
      '#include <opaque_fragment>',
      `outgoingLight += reflectedLight.directDiffuse * glint * 3.5;
      #include <opaque_fragment>`,
    );
}
