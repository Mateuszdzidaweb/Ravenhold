// The forge: the cultists' fire pit ringed with stones, anvils, barrels and a crate.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createBoulders } from './boulders.js';
import { addProp, addPropsAround } from './props.js';
import { createRockMaterial } from './rock-material.js';

const RING_STONES = 12;
const RING_RADIUS = 1.65; // metres
const FLAMES = 3;
const ANVIL_ANGLES = [1.2, 3.9];
const ANVIL_DISTANCE = 5; // metres
const GOODS = [
  { type: 'barrel', angle: 2.4 },
  { type: 'barrel', angle: 2.6 },
  { type: 'crate', angle: 5.2 },
  { type: 'barrel', angle: 5.5 },
];

export function addForge(site) {
  const { group, findRoom, pieces, wildsRock } = site;
  const forge = findRoom('forge');
  if (!forge) return;
  group.add(createBoulders(placeRing(forge), createRockMaterial(0x4a4038, wildsRock)));
  addPitFire(site, forge);
  for (const angle of ANVIL_ANGLES) {
    addAnvil(group, forge, angle, pieces.stone);
  }
  addPropsAround(group, forge, 0.78, GOODS);
}

function placeRing({ x, z }) {
  const ring = [];
  for (let index = 0; index < RING_STONES; index++) {
    const angle = (index / RING_STONES) * FULL_TURN + randomBetween(-0.08, 0.08);
    ring.push({
      x: x + Math.cos(angle) * RING_RADIUS,
      y: 0.18,
      z: z + Math.sin(angle) * RING_RADIUS,
      sx: randomBetween(0.32, 0.42),
      sy: randomBetween(0.24, 0.34),
      sz: randomBetween(0.3, 0.4),
      ry: randomBetween(0, FULL_TURN),
    });
  }
  return ring;
}

function addPitFire({ dungeon, emitters, lights, pools }, { x, z }) {
  const zone = dungeon.key;
  for (let count = 0; count < FLAMES; count++) {
    const pos = new THREE.Vector3(x + randomBetween(-0.4, 0.4), 0.25, z + randomBetween(-0.4, 0.4));
    emitters.push({ type: 'fire', zone, pos, rate: 30, scale: 1.0 });
  }
  pools.push({ x, z, r: 8, col: [0.42, 0.17, 0.04], flick: 1 });
  lights.push({ x, y: 1.4, z, colour: 0xff7a2a, brightness: 10, reach: 15, flickers: true });
  emitters.push({ type: 'ember', zone, pos: new THREE.Vector3(x, 0.6, z), rate: 7 });
}

function addAnvil(group, forge, angle, stone) {
  const at = { x: forge.x + Math.cos(angle) * ANVIL_DISTANCE, z: forge.z + Math.sin(angle) * ANVIL_DISTANCE };
  const isShown = addProp(group, 'anvil', { ...at, turn: angle });
  if (!isShown) stone.push({ ...at, y: 0.45, sx: 0.6, sy: 0.9, sz: 1.2, ry: angle });
}
