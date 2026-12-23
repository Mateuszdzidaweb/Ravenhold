// The cave's floor: one flat mesh under its painted picture.
import * as THREE from 'three';
import { createFloorMaterial } from './floor-material.js';
import { createFloorPicture } from './floor-picture.js';
import { createPavingMask } from './paving-mask.js';

export function addFloor({ dungeon, group, scans }) {
  const { minX, maxX, minZ, maxZ } = dungeon.bounds;
  const picture = createFloorPicture(dungeon);
  const paving = scans && createPavingMask(dungeon);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(maxX - minX, maxZ - minZ).rotateX(-Math.PI / 2),
    createFloorMaterial(picture, scans, paving),
  );
  floor.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  floor.receiveShadow = true;
  group.add(floor);
}
