// The Hollow King's hall: braziers round the arena, a gilded circle on the floor, and his throne of rock.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createFloorRing } from '../floor-ring.js';
import { createBoulders } from './boulders.js';
import { addFire } from './fires.js';

const BRAZIERS = 6;
const EMBER_RATE = 1.5; // a second
const THRONE_ROCKS = 7;

export function addThroneRoom(site) {
  const { group, findRoom } = site;
  const hall = findRoom('throne');
  if (!hall) return;
  addBraziers(site, hall);
  const gold = new THREE.Color(0xb08a3a).multiplyScalar(1.1);
  for (const share of [0.55, 0.6]) {
    group.add(createFloorRing(hall, { radius: hall.r * share, width: 0.08, colour: gold, opacity: 0.45 }));
  }
  const rock = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95, flatShading: true });
  group.add(createBoulders(placeThrone(hall), rock));
}

function addBraziers(site, hall) {
  for (let index = 0; index < BRAZIERS; index++) {
    const angle = (index / BRAZIERS) * FULL_TURN + 0.5;
    const x = hall.x + Math.cos(angle) * hall.r * 0.82;
    const z = hall.z + Math.sin(angle) * hall.r * 0.82;
    site.pieces.stone.push({ x, y: 0.5, z, sx: 0.5, sy: 1.0, sz: 0.5 });
    addFire(site, { x, y: 1.15, z, rate: 26, size: 0.65, glow: 6.5, brightness: 12.6 });
    const pos = new THREE.Vector3(x, 1.2, z);
    site.emitters.push({ type: 'ember', zone: site.dungeon.key, pos, rate: EMBER_RATE });
  }
}

function placeThrone({ x, z }) {
  return Array.from({ length: THRONE_ROCKS }, (_, index) => {
    const angle = -0.9 + index * 0.3;
    return {
      x: x + 9.5 + Math.cos(angle) * 1.6,
      y: randomBetween(0.8, 1.6),
      z: z + Math.sin(angle) * 2.4,
      sx: randomBetween(0.9, 1.3),
      sy: randomBetween(1.6, 2.6),
      sz: randomBetween(0.8, 1.1),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}
