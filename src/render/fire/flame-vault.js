// Flame Vault: fire bursting out where the archer springs from, a trail behind them in the air, and their landing.
import { randomBetween } from '../random.js';
import { EMBER, EMBER_END, lightUp, throwEmbers } from './embers.js';
import { burstFlameRing, rollFireWave } from './fire-ring.js';

export function launchVault(fire, { x, z }) {
  burstFlameRing(fire, { x, z }, { radius: 0.9, count: 12, size: 1.1, life: 0.7, outward: 2.2 });
  rollFireWave(fire, { x, z }, 2.6, 0.35);
  throwEmbers(fire.fx, { x, y: 0.4, z }, 26, { speed: 3, rise: 4 });
  lightUp(fire.fx, { x, y: 1, z }, 30);
}

// Called each frame in the air.
export function trailVault(fire, { x, y, z }) {
  fire.flame(
    x + randomBetween(-0.15, 0.15),
    y + randomBetween(0.3, 1.0),
    z + randomBetween(-0.15, 0.15),
    randomBetween(0.35, 0.55),
    randomBetween(0.5, 0.8),
    randomBetween(0.2, 0.35),
    0,
    0.3,
    0,
    0.4,
  );
  if (Math.random() >= 0.6) return;
  fire.fx.add.spawn(
    x,
    y + 0.6,
    z,
    randomBetween(-0.6, 0.6),
    randomBetween(0.2, 1),
    randomBetween(-0.6, 0.6),
    randomBetween(0.4, 0.8),
    randomBetween(0.05, 0.08),
    0.02,
    EMBER,
    EMBER_END,
    1.5,
  );
}

export function landVault(fire, { x, z }) {
  rollFireWave(fire, { x, z }, 2.2, 0.3);
  throwEmbers(fire.fx, { x, y: 0.2, z }, 16, { speed: 2.5, rise: 2.5 });
}
