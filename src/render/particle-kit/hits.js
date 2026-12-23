// A weapon or an element arrow landing: sparks sprayed along the blow, a flare, drops (blood, grit, soot or ice chips)
// and a puff of dust or mist.
import { ApplyForce, ColorOverLife, ColorRange, ConeEmitter, SphereEmitter } from 'three.quarks';
import { aimAlong, placeAt, start } from './particle-systems.js';
import { between, burst, COLD_MIST, color, constant, DOWN, DUST, fadeOut, SOOT } from './values.js';

const GRIT = [0.32, 0.27, 0.22];
const BLOOD = [0.3, 0.01, 0.01];
const STEEL = [0.95, 1.05, 1.3];
const STEEL_FLARE = { size: 1.1, color: [0.35, 0.5, 0.8] };

const WEAPON_HITS = {
  // Heavy Strike
  heavy: {
    sparks: { count: 60, speed: [6, 14], color: [1.3, 0.75, 0.35] },
    flare: { size: 1.5, color: [0.9, 0.5, 0.2] },
    drops: { count: 14, color: GRIT },
    puff: { count: 6, colors: DUST },
  },
  execute: {
    sparks: { count: 50, speed: [5, 12], color: [1.4, 0.35, 0.18] },
    flare: { size: 1.6, color: [0.9, 0.15, 0.06] },
    drops: { count: 30, color: BLOOD },
  },
  // Shield Bash
  bash: {
    sparks: { count: 60, speed: [5, 12], color: STEEL },
    flare: STEEL_FLARE,
    puff: { count: 5, colors: DUST },
  },
  riposte: {
    sparks: { count: 40, speed: [6, 13], color: [1.1, 1.1, 1.25] },
    flare: { size: 0.9, color: [0.5, 0.55, 0.7] },
  },
  // Shield Charge's end
  charge: {
    sparks: { count: 55, speed: [5, 11], color: STEEL },
    flare: STEEL_FLARE,
    puff: { count: 14, colors: DUST },
  },
};

const ELEMENT_HITS = {
  fire: {
    sparks: { count: 34, speed: [3, 9], color: [1.45, 0.55, 0.14] },
    flare: { size: 1.1, color: [0.9, 0.32, 0.06] },
    drops: { count: 8, color: [0.09, 0.07, 0.06] },
    puff: { count: 3, colors: SOOT },
  },
  frost: {
    sparks: { count: 26, speed: [3, 8], color: [0.7, 0.92, 1.4] },
    flare: { size: 0.9, color: [0.3, 0.5, 0.8] },
    drops: { count: 18, color: [0.72, 0.86, 1] },
    puff: { count: 4, colors: COLD_MIST },
  },
  lightning: {
    sparks: { count: 40, speed: [7, 15], color: [0.85, 0.95, 1.6] },
    flare: { size: 1.2, color: [0.4, 0.5, 1] },
  },
};

const STRAIGHT_UP = { x: 0, z: 0 };
const LOWEST_PUFF = 0.3; // metres

export function createHitSet(particles) {
  const sparks = particles.createSparks({
    shape: new ConeEmitter({ radius: 0.15, angle: 0.75, thickness: 1 }),
    startLife: between(0.3, 0.7),
    startSize: between(0.08, 0.17),
    behaviors: [new ApplyForce(DOWN, constant(14)), new ColorOverLife(fadeOut())],
  });
  const flare = particles.createFlare(0.16);
  const drops = particles.createGrit({
    duration: 0.05,
    shape: new ConeEmitter({ radius: 0.12, angle: 0.9, thickness: 1 }),
    startLife: between(0.5, 0.9),
    startSpeed: between(2.5, 6),
    startSize: between(0.05, 0.11),
  });
  const puff = particles.createSmoke({
    duration: 0.1,
    shape: new SphereEmitter({ radius: LOWEST_PUFF }),
    startLife: between(0.7, 1.2),
    startSpeed: between(0.8, 2.2),
    startSize: between(0.7, 1.2),
  });
  return { sparks, flare, drops, puff };
}

// `place`: where the weapon lands. `direction`: the blow's, a unit vector on the ground. `kind`: one of WEAPON_HITS.
export function showWeaponHit(kit, place, direction, kind) {
  showHit(kit.take('strike'), WEAPON_HITS[kind], { place, direction, lift: 0.35, puffDrop: 0.7 });
}

// `direction`: the arrow's; null throws the sparks straight up. Poison has its own (poison-hits.js).
export function showElementHit(kit, place, direction, element, isHeavy) {
  const look = ELEMENT_HITS[element];
  if (!look) return;
  const amount = isHeavy ? 1.5 : 1;
  const flareScale = isHeavy ? 1.3 : 1;
  const aim = { place, direction: direction ?? STRAIGHT_UP, lift: 0.45, puffDrop: 0.3 };
  showHit(kit.take('elementHit'), look, aim, { amount, flareScale });
}

// `lift` tips the sparks up; the puff starts `puffDrop` metres below the hit.
function showHit(set, look, { place, direction, lift, puffDrop }, { amount = 1, flareScale = 1 } = {}) {
  const { sparks, flare, drops, puff } = set;
  aimAlong(sparks, place, direction, lift);
  aimAlong(drops, place, direction, lift);
  placeAt(flare, place.x, place.y, place.z);
  placeAt(puff, place.x, Math.max(LOWEST_PUFF, place.y - puffDrop), place.z);
  sparks.emissionBursts = burst(Math.round(look.sparks.count * amount));
  sparks.startSpeed = between(...look.sparks.speed);
  sparks.startColor = color(...look.sparks.color);
  flare.startSize = constant(look.flare.size * flareScale);
  flare.startColor = color(...look.flare.color);
  start(sparks, flare);
  if (look.drops) {
    drops.emissionBursts = burst(Math.round(look.drops.count * amount));
    drops.startColor = color(...look.drops.color);
    start(drops);
  }
  if (look.puff) {
    puff.emissionBursts = burst(Math.round(look.puff.count * amount));
    puff.startColor = new ColorRange(...look.puff.colors);
    start(puff);
  }
}
