// The rough, pale ice a frozen enemy stands in. One geometry and one material for all of them.
import * as THREE from 'three';

export const BLOCK_RADIUS = 0.7; // metres, before scaling

const geometry = new THREE.IcosahedronGeometry(BLOCK_RADIUS, 1);
const material = new THREE.MeshStandardMaterial({
  color: 0x9fb4be,
  transparent: true,
  opacity: 0.26,
  roughness: 0.1,
  metalness: 0,
  flatShading: true,
  depthWrite: false,
});

export const createFrozenBlock = () => new THREE.Mesh(geometry, material);
