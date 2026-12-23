// Small arcs crawling round someone.
import * as THREE from 'three';
import { randomBetween, randomIn } from '../random.js';
import { placeRound } from './places.js';

const start = new THREE.Vector3();
const end = new THREE.Vector3();

export const CRAWLING = { w: 0.018, life: 0.08, br: 0, rough: 0.28, every: 1, a: 0.85 };

// One of them. Each a number, or a pair to draw between: `radius` and `height`, where it starts, in metres; `turn`,
// how far round it goes, in radians. `climb`: the most it goes up or down, in metres. `look`: see BoltPool.
export function crawlRound(light, place, { radius, height, turn, climb }, look) {
  const angle = randomBetween(0, Math.PI * 2);
  const endAngle = angle + randomIn(turn);
  const distance = randomIn(radius);
  const y = randomIn(height);
  placeRound(start, place, angle, distance, y);
  placeRound(end, place, endAngle, distance, y + randomBetween(-climb, climb));
  light.bolt(start, end, look);
}
