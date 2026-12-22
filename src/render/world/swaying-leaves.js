// The code-built trees' and bushes' foliage, which sways in the wind.
import * as THREE from 'three';

export function createSwayingLeaves(textures, time) {
  // solid clumps of leaves, coloured corner by corner
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: 0xffffff });
  // flat cards with leaves cut out of them
  const leafCards = new THREE.MeshStandardMaterial({
    map: textures.leaves,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.8,
  });
  foliage.onBeforeCompile = shader => addSway(shader, time);
  leafCards.onBeforeCompile = foliage.onBeforeCompile;
  return { foliage, leafCards };
}

// The higher above the ground, the further it moves.
function addSway(shader, time) {
  shader.uniforms.uTime = time;
  shader.vertexShader =
    'uniform float uTime;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
      float sway = max(0.0, transformed.y - 1.5) * 0.02;
      transformed.x += sin(uTime * 1.3 + wp0.x * 0.35 + wp0.z * 0.2) * sway;
      transformed.z += cos(uTime * 1.1 + wp0.z * 0.3) * sway * 0.7;`,
    );
}
