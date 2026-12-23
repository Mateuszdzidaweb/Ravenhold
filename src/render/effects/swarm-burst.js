// Plague Swarm loosed: the arrow bursts into flies on the target, a puff of sick air with them.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';
import { flashAt } from './flash.js';
import { addRotBurst } from './gem-hits.js';

const IS_DARK = THEME.id === 'dark';
const SICK_GREEN = 0x8ab040;

export function burstIntoFlies(fx, place) {
  if (IS_DARK) {
    fx.earth.vfx.poisonHit(place, new THREE.Vector3(0, 1, 0), 'swarm');
    flashAt(fx, place, SICK_GREEN, 10);
    return;
  }
  for (let count = 0; count < 30; count++) addFly(fx, place);
  for (let count = 0; count < 6; count++) addSickAir(fx, place);
  addRotBurst(fx, place, 3);
  flashAt(fx, place, SICK_GREEN, 12);
}

function addFly(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    randomBetween(-3, 3),
    randomBetween(-1, 2.5),
    randomBetween(-3, 3),
    randomBetween(0.3, 0.6),
    randomBetween(0.05, 0.08),
    0.03,
    [0.1, 0.12, 0.04, 1],
    [0.08, 0.1, 0.03, 0],
    1,
  );
}

function addSickAir(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    randomBetween(-0.8, 0.8),
    randomBetween(0.2, 0.8),
    randomBetween(-0.8, 0.8),
    randomBetween(0.8, 1.2),
    randomBetween(0.4, 0.6),
    randomBetween(1, 1.4),
    [0.36, 0.46, 0.14, 0.4],
    [0.3, 0.4, 0.12, 0],
    0,
    1,
  );
}
