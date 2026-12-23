// A soft shadow under the feet. The sun's shadow falls to the side; this one keeps the figure on the ground.
import * as THREE from 'three';
import { clamp01 } from '../easing.js';
import { getShadowTexture } from './textures.js';

const SIZE = 0.95; // metres
const STRENGTH = 0.6;
const PATCH = new THREE.PlaneGeometry(1, 1);

export function createGroundShadow() {
  const material = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    color: 0x000000,
    transparent: true,
    opacity: STRENGTH,
    depthWrite: false,
  });
  const patch = new THREE.Mesh(PATCH, material);
  patch.userData.shared = true;
  patch.rotation.x = -Math.PI / 2;
  patch.position.y = 0.012;
  patch.scale.setScalar(SIZE);
  patch.renderOrder = 1;
  return {
    patch,
    // Smaller and fainter with `height`, and it moves back under a falling body. `fallen` is 0 to 1.
    update(height, fallen) {
      patch.scale.setScalar(SIZE * Math.max(0.45, 1 - height * 0.35));
      material.opacity = STRENGTH * Math.max(0.3, 1 - height * 0.4);
      patch.position.z = -0.45 * clamp01(fallen * 1.5);
    },
  };
}
