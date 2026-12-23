// The materials of the glacier's ice.
import * as THREE from 'three';

// The ice scan projected from three sides, over its own average, so it adds cracks but doesn't darken.
export const ICE_SCAN_GLSL = `
vec3 triIce(sampler2D scan, vec3 place, vec3 facing) {
  vec3 weight = pow(abs(facing), vec3(4.0));
  weight /= weight.x + weight.y + weight.z;
  vec3 tile = place / 3.0;
  vec3 ice = texture2D(scan, tile.zy).rgb * weight.x
    + texture2D(scan, tile.xz).rgb * weight.y
    + texture2D(scan, tile.xy).rgb * weight.z;
  return ice / 0.0937;
}`;

const SHARD_HEIGHT = '1.8'; // metres, of the SHARD shape before it is scaled

// Glassy ice with flat faces.
export function createIce(colour, options = {}) {
  return new THREE.MeshStandardMaterial({
    color: colour,
    roughness: 0.18,
    metalness: 0.05,
    flatShading: true,
    emissive: 0x0c2230,
    emissiveIntensity: 0.6,
    ...options,
  });
}

// Makes ice that is deep blue at the foot and bright at the tip, with a pale rim where it turns away from you.
// `scan`: the ice scan that runs through it, where the theme has one.
export function createIceMaker(scan) {
  return (colour, options) => {
    const material = createIce(colour, options);
    material.onBeforeCompile = shader => {
      if (scan) addScan(shader, scan.map);
      shadeByHeight(shader);
    };
    material.customProgramCacheKey = () => (scan ? 'iceShardT' : 'iceShard');
    return material;
  };
}

// Ice that shines by itself.
export function createGlowingIce(colour, glow) {
  return new THREE.MeshStandardMaterial({
    color: colour,
    emissive: glow,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    flatShading: true,
  });
}

function shadeByHeight(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vIceY;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIceY = position.y;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vIceY;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float iceHeight = smoothstep(0.0, ${SHARD_HEIGHT}, vIceY);
      diffuseColor.rgb *= 0.45 + 0.75 * iceHeight;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float iceRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      totalEmissiveRadiance += vec3(0.55, 0.8, 1.0) * (iceRim * 0.55 + iceHeight * 0.12);`,
    );
}

function addScan(shader, scan) {
  shader.uniforms.uIce = { value: scan };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vIcePlace;\nvarying vec3 vIceFacing;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      mat4 iceToWorld = modelMatrix;
      #ifdef USE_INSTANCING
        iceToWorld = iceToWorld * instanceMatrix;
      #endif
      vIcePlace = (iceToWorld * vec4(transformed, 1.0)).xyz;
      vIceFacing = normalize(mat3(iceToWorld) * objectNormal);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vIcePlace;
      varying vec3 vIceFacing;
      uniform sampler2D uIce;
      ${ICE_SCAN_GLSL}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= mix(vec3(1.0), triIce(uIce, vIcePlace, normalize(vIceFacing)), 0.6);`,
    );
}
