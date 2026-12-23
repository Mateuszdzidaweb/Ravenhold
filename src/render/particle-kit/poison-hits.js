// The archer's poison landing: acid splashing off what an arrow hits, and poison bursting over the ground.
import { CircleEmitter, ColorRange, HemisphereEmitter, SphereEmitter } from 'three.quarks';
import { aimAlong, layFlat, placeAt, start } from './particle-systems.js';
import { between, burst, color, constant, POISON_MIST } from './values.js';

// How many of each; `flare`: its size.
const SPLASHES = {
  venom: { drops: 48, speed: [2.5, 6], mist: 6, spores: 14, flare: 1 },
  contagion: { drops: 56, speed: [3, 7], mist: 10, spores: 28, flare: 1.3 },
  swarm: { drops: 14, speed: [1.5, 4], mist: 7, spores: 30, flare: 1 },
};

const USUAL_BURST_RADIUS = 3.5; // metres: what the smoke's counts and speeds below are for

// `ring`: times the radius.
const BURSTS = {
  gas: { smoke: 26, speed: [2.5, 5], drops: 26, spores: 22, ring: 0.45 },
  rain: { smoke: 10, speed: [1, 2.5], drops: 24, spores: 10, ring: 0.42 },
  small: { smoke: 12, speed: [1.5, 3], drops: 16, spores: 14, ring: 0.5 },
};

export function createPoisonHitSet(particles) {
  const drops = particles.createAcid();
  const spores = particles.createSpores({ shape: new SphereEmitter({ radius: 0.5 }) });
  const mist = particles.createSmoke({
    duration: 0.1,
    shape: new SphereEmitter({ radius: 0.35 }),
    startLife: between(0.9, 1.5),
    startSpeed: between(0.4, 1.4),
    startSize: between(0.8, 1.3),
    startColor: new ColorRange(...POISON_MIST),
  });
  const flare = particles.createFlare(0.18);
  flare.startColor = color(0.35, 0.6, 0.1);
  return { drops, spores, mist, flare };
}

export function createPoisonBurstSet(particles) {
  const smoke = particles.createSmoke({
    shape: new CircleEmitter({ radius: 0.8, thickness: 1 }),
    startLife: between(1.4, 2.2),
    startColor: new ColorRange(...POISON_MIST),
  });
  const drops = particles.createAcid({ shape: new HemisphereEmitter({ radius: 1 }), startSpeed: between(2, 5) });
  const spores = particles.createSpores({ shape: new CircleEmitter({ radius: 2, thickness: 1 }) });
  const ring = particles.createShockRing({ startColor: color(0.3, 0.55, 0.08, 0.6) });
  return { smoke: layFlat(smoke), drops: layFlat(drops), spores: layFlat(spores), ring };
}

// `direction`: the arrow's, a unit vector on the ground. `kind`: one of SPLASHES.
export function splashPoison(kit, place, direction, kind) {
  const look = SPLASHES[kind];
  const { drops, spores, mist, flare } = kit.take('poisonHit');
  aimAlong(drops, place, direction, 0.5);
  placeAt(spores, place.x, place.y, place.z);
  placeAt(mist, place.x, place.y - 0.2, place.z);
  placeAt(flare, place.x, place.y, place.z);
  drops.emissionBursts = burst(look.drops);
  drops.startSpeed = between(...look.speed);
  spores.emissionBursts = burst(look.spores);
  mist.emissionBursts = burst(look.mist);
  flare.startSize = constant(look.flare);
  start(drops, spores, mist, flare);
}

// `radius`: metres. `kind`: one of BURSTS.
export function burstPoison(kit, place, radius, kind) {
  const look = BURSTS[kind];
  const { smoke, drops, spores, ring } = kit.take('poisonBurst');
  const scale = Math.max(0.5, radius / USUAL_BURST_RADIUS);
  placeAt(smoke, place.x, 0.4, place.z);
  placeAt(drops, place.x, 0.15, place.z);
  placeAt(spores, place.x, 0.3, place.z);
  placeAt(ring, place.x, 0.08, place.z);
  smoke.emissionBursts = burst(Math.round(look.smoke * scale));
  smoke.startSpeed = between(look.speed[0] * scale, look.speed[1] * scale);
  smoke.emitterShape.radius = Math.max(0.5, radius * 0.2);
  drops.emissionBursts = burst(look.drops);
  drops.emitterShape.radius = Math.max(0.5, radius * 0.5);
  spores.emissionBursts = burst(look.spores);
  spores.emitterShape.radius = radius * 0.7;
  ring.startSize = constant(radius * look.ring);
  start(smoke, drops, spores, ring);
}
