// The shrine: the cultists' altar with candles, and a purple rune on the floor. Not a red one: those mean the boss is
// about to strike.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { createFloorRing } from '../floor-ring.js';

const CANDLES = 5;
const CANDLE_RATE = 6; // flames a second

export function addShrine({ dungeon, group, emitters, findRoom, lights, pieces, pools }) {
  const shrine = findRoom('shrine');
  if (!shrine) return;
  const altar = { x: shrine.x + 2, z: shrine.z - 4 };
  pieces.stone.push({ ...altar, y: 0.45, sx: 2.2, sy: 0.9, sz: 1.1 });
  for (let index = 0; index < CANDLES; index++) {
    const pos = new THREE.Vector3(shrine.x + 1.2 + index * 0.4, 1.0, altar.z + randomBetween(-0.3, 0.3));
    emitters.push({ type: 'fire', zone: dungeon.key, pos, rate: CANDLE_RATE, scale: 0.18 });
  }
  pools.push({ ...altar, r: 3.5, col: [0.24, 0.12, 0.035], flick: 1 });
  lights.push({ ...altar, y: 1.4, colour: 0xffa060, brightness: 5, reach: 9, flickers: true });
  const colour = new THREE.Color(0x7a3aa8).multiplyScalar(1.2);
  group.add(createFloorRing(shrine, { radius: 2.45, width: 0.25, colour, opacity: 0.35, segments: 48 }));
}
