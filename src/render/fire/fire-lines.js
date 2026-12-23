// Fire bursting up along a line, front to back: behind a passing arrow with the ground scorched under it, or racing
// along the ground from one creature to the next.
import { randomBetween } from '../random.js';
import { scorchGround } from './burnt-ground.js';
import { EMBER, EMBER_END } from './embers.js';

const SHORTEST = 0.1; // metres

// `width`: metres. `flames`: how many a metre. `size`: how much wider and taller they are.
const THIN = { width: 0.9, flames: 2.5, size: { width: 1, height: 1 }, scorchTime: 2.4 };
const WIDE = { width: 1.2, flames: 4, size: { width: 1.3, height: 1.5 }, scorchTime: 3.2 };

// `speed`: the arrow's, in metres a second. `density`: 1 for the usual number of flames.
export function burnLine(fire, from, to, { isBig, speed, density }) {
  const look = isBig ? WIDE : THIN;
  const path = createPath(from, to, speed);
  const spread = { count: Math.round(path.length * look.flames * density), aside: look.width / 2 };
  runAlong(fire, path, spread, (x, z) => {
    fire.flame(
      x,
      0.03,
      z,
      randomBetween(0.45, 0.75) * look.size.width,
      randomBetween(0.8, 1.5) * look.size.height,
      randomBetween(0.6, 1.1),
      path.aheadX * 0.8,
      randomBetween(0.2, 0.7),
      path.aheadZ * 0.8,
      0.3,
    );
    if (Math.random() < 0.5) throwEmber(fire.fx, x, z, { speed: 1, rise: 3, life: 0.9 });
  });
  scorchLine(fire, path, look);
}

// Lighter: no scorched stripe, as eight can run at once in a pack fight.
export function raceFlames(fire, from, to, speed) {
  const path = createPath(from, to, speed);
  const spread = { count: Math.max(2, Math.round(path.length * 2.2)), aside: 0.3 };
  runAlong(fire, path, spread, (x, z) => {
    fire.flame(
      x,
      0.03,
      z,
      randomBetween(0.4, 0.6),
      randomBetween(0.7, 1.2),
      randomBetween(0.5, 0.8),
      path.aheadX * 1.2,
      randomBetween(0.3, 0.8),
      path.aheadZ * 1.2,
      0.35,
    );
    throwEmber(fire.fx, x, z, { speed: 0.8, rise: 2.5, life: 0.8 });
  });
}

function createPath(from, to, speed) {
  const length = Math.hypot(to.x - from.x, to.z - from.z) || SHORTEST;
  return { from, length, speed, aheadX: (to.x - from.x) / length, aheadZ: (to.z - from.z) / length };
}

// Calls `ignite(x, z)` at places spread along the path as the fire's front reaches them, up to `aside` metres off it.
function runAlong(fire, { from, length, speed, aheadX, aheadZ }, { count, aside }, ignite) {
  const waiting = Array.from({ length: count }, (_, index) => ((index + Math.random()) / count) * length);
  let next = 0; // they are in order
  let front = 0; // metres
  fire._run(null, length / speed + 0.05, (progress, dt) => {
    front += dt * speed;
    while (next < count && waiting[next] <= front) {
      const along = waiting[next];
      const off = randomBetween(-aside, aside);
      ignite(from.x + aheadX * along - aheadZ * off, from.z + aheadZ * along + aheadX * off);
      next++;
    }
  });
}

function throwEmber(fx, x, z, { speed, rise, life }) {
  fx.add.spawn(
    x,
    0.3,
    z,
    randomBetween(-speed, speed),
    randomBetween(1, rise),
    randomBetween(-speed, speed),
    randomBetween(0.4, life),
    randomBetween(0.05, 0.09),
    0.02,
    EMBER,
    EMBER_END,
    2,
  );
}

// Each stretch as the fire reaches it.
function scorchLine(fire, { from, length, speed, aheadX, aheadZ }, { width, scorchTime }) {
  const stretches = Math.max(1, Math.round(length / (width * 1.6)));
  for (let index = 0; index < stretches; index++) {
    const along = ((index + 0.5) / stretches) * length;
    const place = { x: from.x + aheadX * along, z: from.z + aheadZ * along };
    const scorch = { radius: width * 0.95, seconds: scorchTime, glow: 1.1 };
    setTimeout(() => scorchGround(fire, place, scorch), (along / speed) * 1000);
  }
}
