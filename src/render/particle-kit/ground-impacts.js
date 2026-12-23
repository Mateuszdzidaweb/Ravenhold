// A heavy blow on the ground: dust rolling out, sparks, embers rising, a ring, and cracks that glow and cool.
import { ApplyForce, CircleEmitter, ColorOverLife, ColorRange, SizeOverLife } from 'three.quarks';
import { layFlat, placeAt, start } from './particle-systems.js';
import {
  between,
  burst,
  color,
  constant,
  DOWN,
  DUST,
  fadeOut,
  overLife,
  SOOT,
  SPARKS_COOLING,
  UP,
} from './values.js';

const USUAL_RADIUS = 5; // metres: what the counts and speeds below are for
const NO_EMBERS = { perSecond: 0, seconds: 0 };

// `ring` and the size of `cracks` are times the blow's radius. `heat` of the cracks: 0 leaves them cold.
const IMPACTS = {
  titan: {
    smoke: { count: 24, speed: [5, 11], size: [1.8, 3], colors: DUST },
    sparks: { count: 80, speed: [7, 17] },
    embers: { perSecond: 55, seconds: 1.6 },
    ring: 0.45,
    cracks: { seconds: 3.2, size: 2 },
  },
  tremor: {
    smoke: { count: 14, speed: [3, 7], size: [1.3, 2.2], colors: DUST },
    sparks: { count: 30, speed: [5, 11] },
    embers: { perSecond: 20, seconds: 0.8 },
    ring: 0.4,
    cracks: { seconds: 1.6, size: 1.8 },
  },
  erupt: {
    smoke: { count: 16, speed: [3, 8], size: [1.4, 2.4], colors: DUST },
    sparks: { count: 45, speed: [8, 15] },
    embers: { perSecond: 25, seconds: 0.8 },
    ring: 0.4,
    cracks: { seconds: 1.4, size: 1.6 },
  },
  echo: {
    smoke: { count: 7, speed: [2, 4], size: [1, 1.6], colors: DUST },
    sparks: { count: 14, speed: [4, 9] },
    embers: NO_EMBERS,
    ring: 0.35,
    cracks: null,
  },
  rift: {
    smoke: { count: 14, speed: [2, 6], size: [1.4, 2.4], colors: SOOT },
    sparks: { count: 70, speed: [6, 14] },
    embers: { perSecond: 60, seconds: 4.5 },
    ring: 0.45,
    cracks: { seconds: 5, size: 2.1 },
  },
  // Ground Slam
  slam: {
    smoke: { count: 16, speed: [3, 8], size: [1.3, 2.2], colors: DUST },
    sparks: { count: 36, speed: [5, 12] },
    embers: NO_EMBERS,
    ring: 0.45,
    cracks: { seconds: 2.4, size: 1.7, heat: 0 },
  },
  // Leap Slam's landing
  leap: {
    smoke: { count: 14, speed: [3, 7], size: [1.2, 2], colors: DUST },
    sparks: { count: 44, speed: [6, 13] },
    embers: { perSecond: 18, seconds: 0.6 },
    ring: 0.4,
    cracks: { seconds: 1.3, size: 1.5 },
  },
  // dust kicked up by feet: Leap Slam's take-off, a charge's end
  hop: {
    smoke: { count: 9, speed: [1.5, 3.5], size: [0.9, 1.5], colors: DUST },
    sparks: { count: 0, speed: [1, 2] },
    embers: NO_EMBERS,
    ring: 0.25,
    cracks: null,
  },
};

export function createImpactSet(particles) {
  return {
    ...createEruption(particles, SPARKS_COOLING),
    ring: particles.createShockRing({
      startLife: constant(0.55),
      startColor: color(0.9, 0.5, 0.18, 0.6),
      behaviors: [new SizeOverLife(overLife(1, 3.5, 5.5, 6.5)), new ColorOverLife(fadeOut())],
    }),
  };
}

// Smoke, sparks and embers. `sparkFade`: the sparks' colours over their life.
export function createEruption(particles, sparkFade) {
  const smoke = layFlat(particles.createSmoke());
  const sparks = particles.createSparks({
    behaviors: [new ApplyForce(DOWN, constant(18)), new ColorOverLife(sparkFade)],
  });
  const embers = particles.createMotes({
    duration: 1.6,
    shape: new CircleEmitter({ radius: 4, thickness: 0.9 }),
    startLife: between(0.9, 1.8),
    startSpeed: between(0.1, 0.6),
    startSize: between(0.07, 0.14),
    startColor: color(1.1, 0.4, 0.1),
    behaviors: [
      new ApplyForce(UP, constant(1.8)),
      new ColorOverLife(fadeOut()),
      new SizeOverLife(overLife(1, 0.9, 0.6, 0.2)),
    ],
  });
  return { smoke, sparks: layFlat(sparks), embers: layFlat(embers) };
}

// `radius`: metres. `kind`: one of IMPACTS.
export function showImpact(kit, place, radius, kind) {
  const look = IMPACTS[kind];
  const { smoke, sparks, embers, ring } = kit.take('impact');
  placeAt(smoke, place.x, 0.4, place.z);
  placeAt(sparks, place.x, 0.25, place.z);
  placeAt(embers, place.x, 0.25, place.z);
  placeAt(ring, place.x, 0.08, place.z);
  setSmoke(smoke, look.smoke, radius, radius / USUAL_RADIUS);
  sparks.emissionBursts = burst(look.sparks.count);
  sparks.startSpeed = between(...look.sparks.speed);
  embers.emitterShape.radius = radius * 0.8;
  embers.emissionOverTime = constant(look.embers.perSecond);
  embers.duration = Math.max(0.05, look.embers.seconds);
  ring.startSize = constant(radius * look.ring);
  start(smoke, sparks, ring);
  if (look.embers.perSecond) start(embers);
  if (look.cracks) breakGround(kit, place, radius, look.cracks);
}

// `scale`: more and faster smoke for a bigger blow.
export function setSmoke(smoke, { count, speed, size, colors }, radius, scale) {
  smoke.emissionBursts = burst(Math.round(count * Math.max(0.6, scale)));
  smoke.startSpeed = between(speed[0] * scale, speed[1] * scale);
  smoke.startSize = between(...size);
  smoke.startColor = new ColorRange(...colors);
  smoke.emitterShape.radius = Math.max(0.6, radius * 0.24);
}

export function breakGround(kit, place, radius, { seconds, size, heat = 1 }) {
  kit.cracks.breakGround({ place, size: radius * size, duration: seconds, heat });
}
