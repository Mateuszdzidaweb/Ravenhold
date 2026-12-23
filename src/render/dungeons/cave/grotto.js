// The grotto: glowing mushrooms in clumps, and drifting spores.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';

const CLUMPS = 9;
const MUSHROOMS_PER_CLUMP = 6;
const SPORE_RATE = 3; // a second

export function addGrotto({ dungeon, group, emitters, findRoom, isInside, lights, pools }) {
  const grotto = findRoom('grotto');
  if (!grotto) return;
  const mushrooms = [];
  for (let clump = 0; clump < CLUMPS; clump++) {
    const angle = randomBetween(0, FULL_TURN);
    const distance = randomBetween(grotto.r * 0.4, grotto.r * 0.9);
    const x = grotto.x + Math.cos(angle) * distance;
    const z = grotto.z + Math.sin(angle) * distance;
    if (!isInside(x, z, 0.4)) continue;
    pools.push({ x, z, r: 2.6, col: [0.04, 0.18, 0.15], flick: 0 });
    const hasLight = clump % 2 === 0;
    if (hasLight) lights.push({ x, y: 0.9, z, colour: 0x3ae0b8, brightness: 2.6, reach: 7, flickers: false });
    placeClump(mushrooms, x, z);
  }
  addMushrooms(group, mushrooms);
  const pos = new THREE.Vector3(grotto.x, 0, grotto.z);
  emitters.push({ type: 'wisps', zone: dungeon.key, pos, rate: SPORE_RATE });
}

function placeClump(mushrooms, x, z) {
  for (let count = 0; count < MUSHROOMS_PER_CLUMP; count++) {
    mushrooms.push({
      x: x + randomBetween(-0.7, 0.7),
      z: z + randomBetween(-0.7, 0.7),
      height: randomBetween(0.25, 0.9),
    });
  }
}

function addMushrooms(group, mushrooms) {
  const stems = mushrooms.map(({ x, z, height }) => {
    const width = 0.06 + height * 0.06;
    return { x, z, sx: width, sy: height, sz: width };
  });
  const caps = mushrooms.map(({ x, z, height }) => {
    const width = 0.18 + height * 0.3;
    return { x, y: height, z, sx: width, sy: 0.12 + height * 0.12, sz: width };
  });
  const stem = new THREE.CylinderGeometry(1, 1.2, 1, 6).translate(0, 0.5, 0);
  const cap = new THREE.SphereGeometry(1, 10, 6, 0, FULL_TURN, 0, Math.PI / 2);
  const pale = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.8 });
  const glowing = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2aa890).multiplyScalar(0.85) });
  group.add(createCopies(stem, pale, stems, false));
  group.add(createCopies(cap, glowing, caps, false));
}
