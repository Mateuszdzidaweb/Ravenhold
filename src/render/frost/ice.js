// What the ice is made of: its shapes and its material.
import * as THREE from 'three';

// A long, pointed crystal, 1.7 m high about its middle.
export const CRYSTAL = new THREE.OctahedronGeometry(0.5, 0).scale(0.32, 1.7, 0.32);

// A flat splinter.
export const SPLINTER = new THREE.OctahedronGeometry(0.5, 0).scale(0.25, 0.9, 0.12);

export function createIceMaterial(opacity = 0.92) {
  return new THREE.MeshStandardMaterial({
    color: 0xcfe6f2,
    roughness: 0.08,
    metalness: 0.05,
    emissive: 0x24465a,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity,
    flatShading: true,
    depthWrite: true,
  });
}
