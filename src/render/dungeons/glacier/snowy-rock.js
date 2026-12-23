// Rock with snow lying on it: the dungeons' lumpy rock, white where it faces up. Copies may only be turned about the
// vertical, so that up stays up.
import * as THREE from 'three';
import { LUMPY_ROCK } from '../lumpy-rock.js';
import { bendNormal, RELIEF_GLSL } from '../rock-relief.js';

const ROCK_TILE = 5; // metres to one repeat of the rock scan

export const SNOWY_ROCK = createSnowyRock();

function createSnowyRock() {
  const geometry = LUMPY_ROCK.clone().toNonIndexed();
  geometry.computeVertexNormals();
  const { normal, position } = geometry.attributes;
  const colours = [];
  for (let index = 0; index < normal.count; index++) {
    const ragged = Math.sin(position.getX(index) * 5.3 + position.getZ(index) * 4.1) * 0.12; // the snow's edge
    const snow = THREE.MathUtils.smoothstep(normal.getY(index) + ragged, 0.6, 0.85);
    colours.push(0.24 + 0.64 * snow, 0.27 + 0.64 * snow, 0.33 + 0.62 * snow);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

// The rock scan's colour at world position p with world normal n, projected from three sides.
export const ROCK_SCAN_GLSL = `
vec3 triRock(sampler2D t, vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
  vec3 q = p / ${ROCK_TILE.toFixed(1)};
  vec3 c = texture2D(t, q.zy).rgb * w.x + texture2D(t, q.xz).rgb * w.y + texture2D(t, q.xy).rgb * w.z;
  return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.15) * 6.4;
}`;

const PASS_ON_PLACE = `#include <begin_vertex>
{
  mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
  vWp = (mm * vec4(transformed, 1.0)).xyz;
  vWn = normalize(mat3(mm) * objectNormal);
}`;

// How much of a spot is rock and not snow, by its vertex colour.
const ROCK_SHARE = '1.0 - smoothstep(0.45, 0.8, dot(vColor.rgb, vec3(0.333)))';

const PAINT_ROCK = `#include <color_fragment>
{
  float rk = ${ROCK_SHARE};
  diffuseColor.rgb *= mix(vec3(1.0), triRock(uRock, vWp, normalize(vWn)) * 1.15, rk);
}`;

// For SNOWY_ROCK. `scan` ({ map, normal }) is laid over the rock, and the snow left white; without one the rock stays
// plain.
export function createSnowyRockMaterial(scan) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    flatShading: true,
  });
  if (!scan) return material;
  material.onBeforeCompile = shader => {
    addScanColour(shader, scan.map);
    if (scan.normal) addScanRelief(shader, scan.normal);
  };
  material.customProgramCacheKey = () => (scan.normal ? 'iceRockN' : 'iceRock');
  return material;
}

function addScanColour(shader, map) {
  shader.uniforms.uRock = { value: map };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;')
    .replace('#include <begin_vertex>', PASS_ON_PLACE);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nuniform sampler2D uRock;\nvarying vec3 vWp;\nvarying vec3 vWn;\n${ROCK_SCAN_GLSL}`,
    )
    .replace('#include <color_fragment>', PAINT_ROCK);
}

function addScanRelief(shader, normalMap) {
  shader.uniforms.uRockN = { value: normalMap };
  shader.fragmentShader = shader.fragmentShader
    .replace(ROCK_SCAN_GLSL, `${ROCK_SCAN_GLSL}\nuniform sampler2D uRockN;\n${RELIEF_GLSL}`)
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>\n${bendNormal(ROCK_TILE, 1, ROCK_SHARE)}`,
    );
}
