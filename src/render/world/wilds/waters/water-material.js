// How the water looks: ripples drifting over each other, carried downstream on a stream; on a bog, an oily sheen under
// patches of scum. All of it from the harbour's ripple picture.
import * as THREE from 'three';

const VERTEX_DECLARATIONS = `
attribute float aBog;
attribute vec2 aFlow;
varying float vBog;
varying vec2 vFlow;
`;

const PASS_ON = `#include <begin_vertex>
vBog = aBog;
vFlow = aFlow;`;

const FRAGMENT_DECLARATIONS = `
uniform float uTime;
varying float vBog;
varying vec2 vFlow;
float vScum = 0.0;
`;

const RIPPLES = `
vec2 wu = vNormalMapUv - vFlow * uTime * 0.55;
vec3 n1 = texture2D(normalMap, wu * 0.16 + vec2(uTime * 0.011, uTime * 0.007)).xyz * 2.0 - 1.0;
vec3 n2 = texture2D(normalMap, wu * 0.093 - vec2(uTime * 0.008, -uTime * 0.01)).xyz * 2.0 - 1.0;
vec3 mapN = vec3((n1.xy + n2.xy) * mix(1.0, 0.35, vBog), 1.0);
mapN.xy *= normalScale;
normal = normalize(tbn * mapN);`;

// The scum lies still, ragged at the edges (two scales of the picture as noise) and thicker towards the banks.
const BOG_COLOUR = `#include <color_fragment>
if (vBog > 0.5) {
  float sh = texture2D(normalMap, vNormalMapUv * 0.045 + uTime * 0.0015).r;
  diffuseColor.rgb += vec3(0.035, 0.05, 0.0) * smoothstep(0.5, 0.75, sh) * diffuseColor.a;
  float sc = texture2D(normalMap, vNormalMapUv * 0.07 + 0.31).r * 0.6
    + texture2D(normalMap, vNormalMapUv * 0.23 + 0.7).g * 0.4;
  float cover = smoothstep(0.56, 0.62, sc + (1.0 - diffuseColor.a) * 0.25);
  vScum = cover;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.047, 0.018) * (0.8 + sc * 0.5), cover * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 1.0, cover * 0.7);
}`;

const SCUM_IS_ROUGH = `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.85, vScum);`;

export function createWaterMaterial(ripples, time) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.07,
    metalness: 0.1,
    normalMap: ripples ? copyUnrepeated(ripples) : null,
    normalScale: new THREE.Vector2(0.3, 0.3),
    envMapIntensity: 0.5,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = VERTEX_DECLARATIONS + shader.vertexShader.replace('#include <begin_vertex>', PASS_ON);
    const fragment = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', RIPPLES)
      .replace('#include <color_fragment>', BOG_COLOUR)
      .replace('#include <roughnessmap_fragment>', SCUM_IS_ROUGH);
    shader.fragmentShader = FRAGMENT_DECLARATIONS + fragment;
  };
  material.customProgramCacheKey = () => 'waters';
  return material;
}

// The harbour's water sets how often its own repeats. The picture on the graphics card is still shared.
function copyUnrepeated(texture) {
  const copy = texture.clone();
  copy.repeat = new THREE.Vector2(1, 1);
  return copy;
}
