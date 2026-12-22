// High fantasy's decoration: a circle of runes on the market square, crystals, glowing mushrooms, and dead trees
// outside the gate.
import { addCrystals, addMushrooms, addRuneCircle } from '../fantasy-magic.js';
import { isInGateCamp } from '../plants/woods.js';
import { randomBetween } from '../world-random.js';

const MUSHROOMS = [
  [-13.5, -29],
  [12, -28],
  [-27, 9],
  [27, 15],
  [-5, 31],
];

export function addFantasyDecoration({ batch, world, plants }) {
  const circle = addRuneCircle(world, 0, 0, { radius: 3.6, y: 0.035, colour: '#ffcf7a', opacity: 0.6 });
  world.pulse.push({ mat: circle.material, base: 0.4, amp: 0.25, speed: 0.8, rot: circle });
  addCrystals(batch, 3.4, -18.6, 0xa07aff);
  addCrystals(batch, -3.6, -19.2, 0xa07aff, 0.8);
  for (const [x, z] of MUSHROOMS) {
    addMushrooms(batch, x, z);
  }
  for (let index = 0; index < 10; index++) {
    const x = randomBetween(38, 62);
    const z = randomBetween(-30, 30);
    if (Math.abs(z) >= 4 && !isInGateCamp(x, z)) plants.addDeadTree(x, z, randomBetween(0.9, 1.4));
  }
}
