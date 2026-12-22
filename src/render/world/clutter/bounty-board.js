// The bounty board (shared/bounty.js) just inside the east gate, facing the town. Its prop in town.json makes it solid.
import * as THREE from 'three';
import { VENDORS } from '../../../../shared/world.js';
import { randomBetween } from '../world-random.js';

const BOARD_Y = 1.75;

export function addBountyBoard({ materials, batch }) {
  const board = VENDORS.find(vendor => vendor.kind === 'board');
  if (!board) return;
  const { x, z } = board;
  const { timber, woodDark, slate } = materials;
  for (const side of [-1.05, 1.05]) {
    batch.add(timber, new THREE.BoxGeometry(0.16, 2.7, 0.16), x + side, 1.35, z - 0.1);
  }
  batch.add(woodDark, new THREE.BoxGeometry(2.2, 1.3, 0.08), x, BOARD_Y, z);
  for (const offset of [-0.62, 0.62]) {
    batch.add(timber, new THREE.BoxGeometry(2.3, 0.07, 0.12), x, BOARD_Y + offset, z + 0.02);
  }
  batch.add(slate, new THREE.BoxGeometry(2.5, 0.05, 0.45), x, 2.62, z + 0.15, 0.55);
  batch.add(slate, new THREE.BoxGeometry(2.5, 0.05, 0.45), x, 2.62, z - 0.35, -0.55);
  addNotices({ materials, batch }, x, z);
}

function addNotices({ materials, batch }, x, z) {
  const paper = new THREE.MeshStandardMaterial({ color: 0xd9ceaa, roughness: 0.95, side: THREE.DoubleSide });
  for (let notice = 0; notice < 5; notice++) {
    const noticeY = 1.42 + randomBetween(0, 0.55);
    const noticeX = x - 0.84 + notice * 0.42 + randomBetween(0, 0.08);
    const tilt = randomBetween(-0.12, 0.12);
    batch.add(paper, new THREE.PlaneGeometry(0.3, 0.4), noticeX, noticeY, z + 0.06, 0, 0, tilt);
    batch.add(materials.iron, new THREE.SphereGeometry(0.02, 6, 4), noticeX, noticeY + 0.19, z + 0.07);
  }
}
