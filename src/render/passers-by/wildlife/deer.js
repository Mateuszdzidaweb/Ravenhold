// Three small herds of deer grazing in clearings. Come near and they bolt, running away from you for a few seconds, then
// drift back to their clearing at a walk.
import { randomBetween } from '../../random.js';
import { turnTowards } from '../turning.js';

// Clearings away from the roads.
const HERDS = [
  { x: 44, z: -72, count: 3 },
  { x: 131, z: 63, count: 3 },
  { x: 70, z: -10, count: 2 },
];

// metres
const BOLT_WITHIN = 13;
const FEEL_SAFE_BEYOND = 16;
const RUN_FROM_HERO_WITHIN = 18; // further off they run straight on
const GRAZING_RANGE = 6;
const STRAYED_BEYOND = 9;

const RUN_SPEED = 6.5; // metres a second
const WALK_SPEED = 1.1;

export function createDeer({ group, make, canStand }) {
  const herds = HERDS.flatMap(herd => Array.from({ length: herd.count }, () => herd));
  const deer = herds.map(herd => createOne(herd, make, canStand)).filter(Boolean);
  deer.forEach(({ figure }) => group.add(figure.root));

  return {
    update(dt, isInView, hero) {
      for (const one of deer) {
        const speed = move(one, dt, hero, canStand);
        show(one, dt, speed, isInView);
      }
    },
  };
}

function createOne(herd, make, canStand) {
  const figure = make('deer');
  if (!figure) return null;
  const x = herd.x + randomBetween(-3, 3);
  const z = herd.z + randomBetween(-3, 3);
  const place = canStand(x, z) ? { x, z } : { x: herd.x, z: herd.z };
  const deer = {
    figure,
    herd,
    ...place,
    rotation: randomBetween(0, Math.PI * 2),
    state: 'graze',
    timeLeft: randomBetween(2, 8), // seconds until it does something else
    target: null, // where it is walking to
  };
  figure.root.scale.multiplyScalar(randomBetween(0.85, 1.05));
  return deer;
}

// Returns how fast it goes, for its legs.
function move(deer, dt, hero, canStand) {
  const distance = Math.hypot(deer.x - hero.x, deer.z - hero.z);
  if (distance < BOLT_WITHIN && deer.state !== 'flee') bolt(deer, hero);
  if (deer.state === 'flee') return flee(deer, dt, { hero, distance, canStand });
  if (deer.state === 'walk') return walk(deer, dt, canStand);
  return graze(deer, dt, canStand);
}

const angleAwayFrom = (deer, hero) => Math.atan2(deer.x - hero.x, deer.z - hero.z);

function bolt(deer, hero) {
  deer.state = 'flee';
  deer.timeLeft = randomBetween(2.5, 4);
  deer.rotation = angleAwayFrom(deer, hero) + randomBetween(-0.4, 0.4);
}

function flee(deer, dt, { hero, distance, canStand }) {
  if (distance < RUN_FROM_HERO_WITHIN) deer.rotation = turnTowards(deer.rotation, angleAwayFrom(deer, hero), dt * 4);
  if (!stepForward(deer, RUN_SPEED * dt, canStand)) {
    const turn = randomBetween(0.8, 1.6);
    deer.rotation += Math.random() < 0.5 ? turn : -turn;
  }
  deer.timeLeft -= dt;
  if (deer.timeLeft <= 0 && distance > FEEL_SAFE_BEYOND) startGrazing(deer, randomBetween(3, 6));
  return RUN_SPEED;
}

function walk(deer, dt, canStand) {
  const dx = deer.target.x - deer.x;
  const dz = deer.target.z - deer.z;
  if (Math.hypot(dx, dz) < 0.3) {
    startGrazing(deer, randomBetween(5, 12));
    return 0;
  }
  deer.rotation = turnTowards(deer.rotation, Math.atan2(dx, dz), dt * 3);
  if (!stepForward(deer, WALK_SPEED * dt, canStand)) startGrazing(deer, 0); // and picks another way at once
  return WALK_SPEED;
}

function graze(deer, dt, canStand) {
  deer.timeLeft -= dt;
  if (deer.timeLeft <= 0) {
    deer.target = pickGrazingSpot(deer, canStand);
    deer.state = 'walk';
  }
  return 0;
}

function startGrazing(deer, seconds) {
  deer.state = 'graze';
  deer.timeLeft = seconds;
}

// Returns whether the way was clear.
function stepForward(deer, metres, canStand) {
  const x = deer.x + Math.sin(deer.rotation) * metres;
  const z = deer.z + Math.cos(deer.rotation) * metres;
  if (!canStand(x, z)) return false;
  deer.x = x;
  deer.z = z;
  return true;
}

function pickGrazingSpot({ x, z, herd }, canStand) {
  const spotWithin = range => ({
    x: herd.x + randomBetween(-range, range),
    z: herd.z + randomBetween(-range, range),
  });
  if (Math.hypot(x - herd.x, z - herd.z) > STRAYED_BEYOND) return spotWithin(2);
  for (let attempt = 0; attempt < 12; attempt++) {
    const spot = spotWithin(GRAZING_RANGE);
    if (canStand(spot.x, spot.z)) return spot;
  }
  return { x: herd.x, z: herd.z };
}

function show({ figure, x, z, rotation }, dt, speed, isInView) {
  const { root } = figure;
  root.position.set(x, 0, z);
  root.rotation.y = rotation;
  root.visible = isInView(x, z);
  if (root.visible) figure.update(dt, speed);
}
