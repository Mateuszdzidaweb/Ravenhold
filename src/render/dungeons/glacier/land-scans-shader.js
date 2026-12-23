// The photographed snow, ice and rock on the land (tools/glacier_textures.py). Each scan is divided by its own average,
// so it adds detail but doesn't change the light, and is read only where it shows.
import * as THREE from 'three';
import { ICE_SCAN_GLSL } from './ice-materials.js';
import { COLOUR_MARK, RELIEF_MARK } from './land-shader.js';
import { ROCK_SCAN_GLSL } from './snowy-rock.js';

const UNIFORMS_GLSL = `
uniform sampler2D uRock, uSnowC, uTrailC, uTrailN, uIce, uIceN, uMask;
uniform vec2 uMin, uSize;
${ICE_SCAN_GLSL}
${ROCK_SCAN_GLSL}`;

// The cliffs, and the ice on their faces of old glacier ice.
const CLIFFS_GLSL = `
if (rock > 0.02) {
  vec3 facing = normalize(vWn);
  float oldIce = smoothstep(0.16, 0.3, vColor.b - vColor.r);
  vec3 cliff;
  if (oldIce < 0.01) cliff = triRock(uRock, vWp, facing);
  else if (oldIce > 0.99) cliff = triIce(uIce, vWp, facing) * 0.9;
  else cliff = mix(triRock(uRock, vWp, facing), triIce(uIce, vWp, facing) * 0.9, oldIce);
  diffuseColor.rgb *= mix(vec3(1.0), cliff, rock * 0.9);
}`;

// The mask (trail-mask.js) says where the trails and the floors of ice are; hoar frost rims the ice.
const FLOORS_GLSL = `
vec3 mask = texture2D(uMask, (vWp.xz - uMin) / uSize).rgb;
float trailAngle = mask.b * 3.14159265;
vec2 alongTrail = vec2(cos(trailAngle), sin(trailAngle));
vec2 acrossTrail = vec2(alongTrail.y, -alongTrail.x);
vec2 trailUv = vec2(dot(vWp.xz, acrossTrail), dot(vWp.xz, alongTrail)) / 2.0;
vec2 iceUv = vWp.xz / 6.5;
float iceFloor = smoothstep(0.3, 0.7, mask.g);
float frost = smoothstep(0.02, 0.3, mask.g) * (1.0 - iceFloor);
float trail = mask.r * (1.0 - mask.g);
float snowCover = (1.0 - rock) * (1.0 - iceFloor) * smoothstep(0.3, 0.8, normalize(vWn).y);
if (snowCover > 0.01) {
  vec3 openSnow = trail < 0.99 ? texture2D(uSnowC, vWp.xz / 5.5).rgb / 0.383 : vec3(1.0);
  openSnow = max(mix(vec3(1.0), openSnow, 1.35), vec3(0.0));
  vec3 trodden = trail > 0.01 ? texture2D(uTrailC, trailUv).rgb / 0.4095 : vec3(1.0);
  diffuseColor.rgb *= mix(vec3(1.0), mix(openSnow, trodden * 0.97, trail), snowCover);
}
if (iceFloor > 0.01) {
  // the power softens the scan's seams
  vec3 plates = pow(texture2D(uIce, iceUv).rgb / 0.0937, vec3(0.6));
  diffuseColor.rgb *= mix(vec3(1.0), plates, iceFloor * 0.75);
}
vec3 frosted = diffuseColor.rgb * vec3(1.1, 1.16, 1.26) + vec3(0.02, 0.03, 0.05);
diffuseColor.rgb = mix(diffuseColor.rgb, frosted, frost * 0.7);`;

const RELIEF_GLSL = `
snow *= 1.0 - iceFloor;
relief *= 1.0 - max(iceFloor, frost * 0.6);
vec3 prints = trail > 0.01 ? texture2D(uTrailN, trailUv).xyz * 2.0 - 1.0 : vec3(0.0);
vec2 printSlope = acrossTrail * prints.x - alongTrail * prints.y;
relief = mix(relief, vec3(printSlope.x, 0.0, printSlope.y) * 0.8 * snow, trail);
vec3 cracks = iceFloor > 0.01 ? texture2D(uIceN, iceUv).xyz * 2.0 - 1.0 : vec3(0.0);
relief += vec3(cracks.x, 0.0, -cracks.y) * iceFloor * upward;`;

// Ice is glassy.
const ROUGHNESS_GLSL = 'roughnessFactor = mix(roughnessFactor, 0.32, iceFloor);';

// After addSnowAndRock.
export function addLandScans(shader, { scans, mask, bounds }) {
  Object.assign(shader.uniforms, {
    uRock: { value: scans.cliff.map },
    uSnowC: { value: scans.snowC },
    uTrailC: { value: scans.trail.map },
    uTrailN: { value: scans.trail.normal },
    uIce: { value: scans.ice.map },
    uIceN: { value: scans.ice.normal },
    uMask: { value: mask },
    uMin: { value: new THREE.Vector2(bounds.minX, bounds.minZ) },
    uSize: { value: new THREE.Vector2(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
  });
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${UNIFORMS_GLSL}`)
    .replace(COLOUR_MARK, CLIFFS_GLSL + FLOORS_GLSL)
    .replace(RELIEF_MARK, RELIEF_GLSL)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${ROUGHNESS_GLSL}`);
}
