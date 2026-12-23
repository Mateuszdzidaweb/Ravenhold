// An explosion: a fireball, a shockwave, the rim bursting into flame, embers, smoke and scorched ground.
import { randomBetween } from '../random.js';
import { scorchGround } from './burnt-ground.js';
import { lightUp, raiseSmoke, throwEmbers } from './embers.js';
import { burstFlameRing, rollFireWave } from './fire-ring.js';
import { swellFireball } from './fireball.js';

// `ball`: the fireball's radius, as a share of the blast's. `flames`: how many through the blast, and how tall.
// Times are in seconds.
const ORDINARY = {
  ball: { share: 0.36, seconds: 0.45 },
  waveTime: 0.38,
  rim: { count: 16, size: 1, life: 0.8, outward: 1.5 },
  flames: { count: 16, height: 1 },
  embers: { count: 40, speed: 5, rise: 6 },
  smoke: 12,
  scorch: { seconds: 3.5, glow: 0.9 },
  light: 38,
};
const BIG = {
  ball: { share: 0.45, seconds: 0.65 },
  waveTime: 0.5,
  rim: { count: 26, size: 1.4, life: 1.1, outward: 1.5 },
  flames: { count: 30, height: 1.3 },
  embers: { count: 70, speed: 7, rise: 8 },
  smoke: 22,
  scorch: { seconds: 5, glow: 1.1 },
  light: 55,
};

// `hasRim`: with its shockwave and the ring of flames; without, for a skill that draws its own.
export function explodeInFire(fire, { x, z }, radius, { isBig, hasRim }) {
  const { fx } = fire;
  const look = isBig ? BIG : ORDINARY;
  const center = { x, z };
  swellFireball(fire, center, radius * look.ball.share, look.ball.seconds);
  if (hasRim) {
    rollFireWave(fire, center, radius * 1.1, look.waveTime);
    burstFlameRing(fire, center, { ...look.rim, radius: radius * 0.85 });
  }
  fillWithFlames(fire, center, radius, look.flames);
  throwEmbers(fx, { x, y: 0.5, z }, look.embers.count, look.embers);
  raiseSmoke(fx, { x, y: 0.4, z }, look.smoke, radius * 0.4);
  scorchGround(fire, center, { ...look.scorch, radius: radius * 1.05 });
  lightUp(fx, { x, y: 1.4, z }, look.light);
}

function fillWithFlames(fire, { x, z }, radius, { count, height }) {
  for (let index = 0; index < count; index++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(Math.random()) * radius * 0.7;
    fire.flame(
      x + Math.cos(angle) * distance,
      0.05,
      z + Math.sin(angle) * distance,
      randomBetween(0.6, 1),
      randomBetween(1.2, 2.2) * height,
      randomBetween(0.45, 0.8),
      Math.cos(angle) * 1.2,
      randomBetween(0.5, 1.5),
      Math.sin(angle) * 1.2,
      0.5,
    );
  }
}
