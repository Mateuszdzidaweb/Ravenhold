// The small pieces the chambers are furnished with. Each chamber adds its own to these lists, and at the end each kind
// is drawn as one instanced mesh.
import * as THREE from 'three';
import { createCopies } from '../copies.js';
import { createBones, createSkulls } from './bones.js';
import { createCutStoneMaterial } from './cut-stone-material.js';
import { createRockMaterial } from './rock-material.js';

const STONE = 0x6a6058;

export const createPieces = () => ({ wood: [], stone: [], bones: [], skulls: [], cloth: [] });

export function addPieces({ group, scans, pieces }) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.85 });
  const stone = scans ? createCutStoneMaterial(STONE, scans.crypt) : createRockMaterial(STONE);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x5a1418, roughness: 0.9, side: THREE.DoubleSide });
  group.add(createCopies(box, wood, pieces.wood));
  group.add(createCopies(box, stone, pieces.stone));
  group.add(createBones(pieces.bones));
  group.add(createSkulls(pieces.skulls));
  group.add(createCopies(new THREE.PlaneGeometry(1, 1), cloth, pieces.cloth, false));
}
