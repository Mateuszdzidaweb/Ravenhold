// The Colossus's hall: a ring of tall pillars of ice, and two rings of light on the floor.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { createFloorRing } from '../floor-ring.js';
import { SHARD } from './shapes.js';

const PILLARS = 10;
const RING = { width: 0.08, colour: 0x8fd8ff, opacity: 0.4, blending: THREE.AdditiveBlending };

export function addColossusHall({ group, findPlace, isInside, makeIce }) {
  const hall = findPlace('throne');
  if (!hall) return;
  group.add(createCopies(SHARD, makeIce(0xd8f4ff), placePillars(hall, isInside)));
  for (const share of [0.5, 0.56]) {
    group.add(createFloorRing(hall, { ...RING, radius: hall.r * share }));
  }
}

function placePillars({ x: hallX, z: hallZ, r }, isInside) {
  const pillars = [];
  for (let index = 0; index < PILLARS; index++) {
    const angle = (index / PILLARS) * FULL_TURN;
    const x = hallX + Math.cos(angle) * r * 0.88;
    const z = hallZ + Math.sin(angle) * r * 0.88;
    if (isInside(x, z, 0.4)) pillars.push({ x, y: 0, z, s: randomBetween(2.8, 3.6) });
  }
  return pillars;
}
