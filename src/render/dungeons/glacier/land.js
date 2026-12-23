// The land: one mesh with the paths, the cliffs and the chasms.
import * as THREE from 'three';
import { createLandMaterial } from './land-material.js';
import { createLandShape } from './land-shape.js';

// Returns `getLand(x, z)`: the height there, and the distance to the nearest path.
export function addLand({ dungeon, group, scans, uTime }) {
  const { geometry, getLand } = createLandShape(dungeon);
  const land = new THREE.Mesh(geometry, createLandMaterial(dungeon, scans, uTime));
  land.receiveShadow = true;
  land.castShadow = true;
  group.add(land);
  return getLand;
}
