// Rock hot from the fire, for the meteor and what its crater throws out.
import * as THREE from 'three';

export const ROCK = new THREE.IcosahedronGeometry(0.5, 0);

export function createBurningRockMaterial(glowColour, glow) {
  return new THREE.MeshStandardMaterial({
    color: 0x2a1c14,
    roughness: 0.9,
    emissive: glowColour,
    emissiveIntensity: glow,
    flatShading: true,
  });
}
