// The shapes of light the warrior's skills are made of. The shapes are shared and scaled to size; each effect has its
// own material, so that it can fade by itself.
import * as THREE from 'three';

export const LIGHT_SHAPES = {
  blade: new THREE.RingGeometry(0.9, 1, 40, 1, -1.15, 2.3).rotateX(-Math.PI / 2),
  wideBlade: new THREE.RingGeometry(0.55, 1, 40, 1, -1.15, 2.3).rotateX(-Math.PI / 2),
  disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
  shell: new THREE.SphereGeometry(1, 20, 12),
};

// `brightness`: times the colour, as over 1 it glows
export function createLightMesh(shape, { color, brightness, opacity, side = THREE.DoubleSide }) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(brightness),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.userData.sharedGeo = true;
  return mesh;
}
