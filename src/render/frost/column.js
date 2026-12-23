// A column of ice shooting up in the middle of a sprung trap, with crystals leaning out round its foot.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { flashCold, MIST_END } from './cold-light.js';
import { leanOut, raiseCrystals } from './crystals.js';

const TAU = Math.PI * 2;
const LIFE = 1.7; // seconds
const FOOT_CRYSTALS = 6;
const SPRAY = 18;
const SPRAY_COLOUR = [0.88, 0.93, 0.96, 0.85];

export function raiseColumn(frost, { x, z }, height) {
  const crystals = [{ x, z, turn: new THREE.Quaternion(), height, width: 0.28, delay: 0 }];
  for (let index = 1; index <= FOOT_CRYSTALS; index++) {
    const angle = (index / FOOT_CRYSTALS) * TAU + randomBetween(-0.2, 0.2);
    crystals.push({
      x: x + Math.cos(angle) * 0.3,
      z: z + Math.sin(angle) * 0.3,
      turn: leanOut(angle, 0.55),
      height: height * randomBetween(0.35, 0.55),
      width: randomBetween(0.3, 0.45),
      delay: 0.05,
    });
  }
  raiseCrystals(frost, crystals, { life: LIFE, growTime: 0.14, sinkDepth: 0.9 });
  sprayIce(frost.fx, x, z);
  flashCold(frost.fx, { x, y: 1, z }, 24);
}

function sprayIce(fx, x, z) {
  for (let count = 0; count < SPRAY; count++) {
    fx.norm.spawn(
      x,
      0.2,
      z,
      randomBetween(-1.5, 1.5),
      randomBetween(2, 5),
      randomBetween(-1.5, 1.5),
      randomBetween(0.6, 1),
      randomBetween(0.1, 0.2),
      0.3,
      SPRAY_COLOUR,
      MIST_END,
      4,
      1,
    );
  }
}
