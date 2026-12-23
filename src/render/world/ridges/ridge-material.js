// How the ridges look: layered rock on the steep faces, mapped from three sides; the town's meadow at the foot, where
// they rise out of it; meadow and broken stone on the ledges. (Poly Haven's rock_face_03 and rocks_ground_05, made by
// tools/building_variants.py.)
import * as THREE from 'three';
import { pictureOf } from '../../models/building-kit/kit-textures.js';
import { loadPhoto } from '../../textures/photos.js';

const VERTEX_DECLARATIONS = 'varying vec3 vRP;\nvarying vec3 vRN;\n';

const PASS_ON = `#include <begin_vertex>
vRP = (modelMatrix * vec4(position, 1.0)).xyz;
vRN = normal;`;

const FRAGMENT_DECLARATIONS = `uniform sampler2D tCliff, tCliffN, tRocky, tMead;
varying vec3 vRP;
varying vec3 vRN;
float rGrass;
`;

// A second, larger scale is mixed into the cliff, so its repeat doesn't show on the tall faces. Grass holds on the
// ledges and the gentle slopes.
const COLOUR = `
vec3 rw = pow(abs(normalize(vRN)), vec3(4.0));
rw /= dot(rw, vec3(1.0));
vec3 rp = vRP / 5.0;
vec3 cliff = (texture2D(tCliff, rp.zy).rgb * rw.x
  + texture2D(tCliff, rp.xz).rgb * rw.y
  + texture2D(tCliff, rp.xy).rgb * rw.z);
cliff = mix(cliff, texture2D(tCliff, rp.zy * 0.23 + 0.5).rgb, 0.35) * 1.05;
vec3 mead = texture2D(tMead, vRP.xz / 3.2).rgb, rocky = mix(texture2D(tRocky, vRP.xz / 4.0).rgb, mead, 0.25);
float rN = texture2D(tCliff, vRP.xz / 23.0).r;
rGrass = smoothstep(0.7, 0.86, normalize(vRN).y + (rN - 0.15) * 0.5);
float foot = 1.0 - smoothstep(0.3, 2.2, vRP.y);
vec3 flatC = mix(rocky, mead, clamp(foot + smoothstep(0.88, 0.97, normalize(vRN).y) * 0.5, 0.0, 1.0));
diffuseColor.rgb *= mix(cliff, flatC, max(rGrass, foot));`;

const RELIEF = `
{
  vec3 wn = normalize(vRN), rw2 = pow(abs(wn), vec3(4.0));
  rw2 /= dot(rw2, vec3(1.0));
  vec3 rp2 = vRP / 5.0;
  vec3 nx = texture2D(tCliffN, rp2.zy).xyz * 2.0 - 1.0,
    ny = texture2D(tCliffN, rp2.xz).xyz * 2.0 - 1.0,
    nz = texture2D(tCliffN, rp2.xy).xyz * 2.0 - 1.0;
  float k = 1.0 - max(rGrass, 1.0 - smoothstep(0.3, 2.2, vRP.y)) * 0.75;
  wn = normalize(wn + (vec3(0.0, nx.y, nx.x) * rw2.x
    + vec3(ny.x, 0.0, ny.y) * rw2.y
    + vec3(nz.x, nz.y, 0.0) * rw2.z) * 1.1 * k);
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
}`;

export function createRidgeMaterial(meadow) {
  const cliff = loadPhoto(pictureOf('crag', 'c'), { isColour: true });
  const cliffRelief = loadPhoto(pictureOf('crag', 'n'));
  const scree = loadPhoto(pictureOf('scree', 'c'), { isColour: true });
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    envMapIntensity: 0.3,
    map: meadow,
    normalMap: cliffRelief,
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      tCliff: { value: cliff },
      tCliffN: { value: cliffRelief },
      tRocky: { value: scree },
      tMead: { value: meadow },
    });
    shader.vertexShader = VERTEX_DECLARATIONS + shader.vertexShader.replace('#include <begin_vertex>', PASS_ON);
    const fragment = shader.fragmentShader
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <normal_fragment_maps>', RELIEF);
    shader.fragmentShader = FRAGMENT_DECLARATIONS + fragment;
  };
  material.customProgramCacheKey = () => 'ridges';
  return material;
}
