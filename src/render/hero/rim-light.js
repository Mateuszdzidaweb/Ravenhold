// A faint light round the edges of the figures, so they stand out from dark ground.
import * as THREE from 'three';

const COLOUR = { value: new THREE.Color(0xb7b2a7).multiplyScalar(0.065) };
const SHARPNESS = { value: 2.4 };

const ADD_LIGHT = `
  outgoingLight += uRimC * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), uRimP);
  #include <opaque_fragment>`;

// Safe to call again on the same material.
export function addRim(material) {
  if (material.userData.rim) return material;
  material.userData.rim = true;
  const compileBefore = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compileBefore?.call(material, shader, renderer);
    shader.uniforms.uRimC = COLOUR;
    shader.uniforms.uRimP = SHARPNESS;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimC; uniform float uRimP;')
      .replace('#include <opaque_fragment>', ADD_LIGHT);
  };
  const getKeyBefore = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (getKeyBefore ? getKeyBefore() : '') + '|rim';
  return material;
}
