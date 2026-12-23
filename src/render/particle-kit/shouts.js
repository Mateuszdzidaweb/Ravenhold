// Shouts, stances and buffs: dust or mist driven out, motes rising round the character, a ring and sparks thrown up.
import { ApplyForce, CircleEmitter, ColorOverLife, ColorRange, HemisphereEmitter, SizeOverLife } from 'three.quarks';
import { layFlat, placeAt, start } from './particle-systems.js';
import {
  between,
  burst,
  COLD_MIST,
  color,
  constant,
  DOWN,
  DUST,
  fadeOut,
  overLife,
  POISON_MIST,
  SOOT,
  UP,
} from './values.js';

const RING_OPACITY = 0.7;
const LIGHTNING = [0.85, 0.95, 1.6];

const RALLIES = {
  warcry: {
    motes: { color: [1.3, 0.45, 0.15], perSecond: 55, seconds: 1 },
    dust: { count: 16, colors: DUST },
    ring: { size: 1.6, color: [1, 0.35, 0.12] },
    sparks: { count: 40, color: [1.3, 0.5, 0.18] },
  },
  berserk: {
    motes: { color: [1.4, 0.18, 0.08], perSecond: 85, seconds: 1.4 },
    dust: { count: 22, colors: SOOT },
    ring: { size: 1.9, color: [1, 0.15, 0.06] },
    sparks: { count: 70, color: [1.4, 0.3, 0.12] },
  },
  // Shield Wall
  wall: {
    motes: { color: [0.6, 0.8, 1.2], perSecond: 45, seconds: 1 },
    dust: { count: 8, colors: DUST },
    ring: { size: 1.1, color: [0.3, 0.42, 0.6] },
  },
  riposte: {
    motes: { color: [0.95, 1, 1.15], perSecond: 30, seconds: 0.8 },
    ring: { size: 0.9, color: [0.45, 0.48, 0.55] },
    sparks: { count: 18, color: [1, 1.05, 1.2] },
  },
  unbreakable: {
    motes: { color: [1.25, 0.95, 0.5], perSecond: 60, seconds: 1.3 },
    dust: { count: 22, colors: DUST },
    ring: { size: 1.8, color: [1, 0.8, 0.4] },
    sparks: { count: 36, color: [1.2, 0.9, 0.45] },
  },
  // Leeching Venom
  leech: {
    motes: { color: [0.55, 1, 0.25], perSecond: 45, seconds: 1.2 },
    dust: { count: 14, colors: POISON_MIST },
    ring: { size: 1.3, color: [0.35, 0.6, 0.1] },
    sparks: { count: 30, color: [0.6, 1, 0.25] },
  },
  // The rest have no ring: a flat one looks like a sticker under these.
  kindle: {
    motes: { color: [1.4, 0.5, 0.12], perSecond: 70, seconds: 1.2 },
    dust: { count: 12, colors: SOOT },
    sparks: { count: 46, color: [1.45, 0.6, 0.16] },
  },
  // Frost Ward
  ward: {
    motes: { color: [0.75, 0.9, 1.25], perSecond: 40, seconds: 1 },
    dust: { count: 14, colors: COLD_MIST },
    sparks: { count: 34, color: [0.8, 0.95, 1.35] },
  },
  // Stormcaller
  storm: {
    motes: { color: [0.7, 0.8, 1.5], perSecond: 55, seconds: 1 },
    dust: { count: 10, colors: DUST },
    sparks: { count: 60, color: LIGHTNING },
  },
  // Conductive Mark, on the marked enemy
  mark: {
    motes: { color: [0.6, 0.7, 1.4], perSecond: 30, seconds: 0.8 },
    sparks: { count: 24, color: LIGHTNING },
  },
};

export function createRoarSet(particles) {
  const dust = particles.createSmoke({
    shape: new CircleEmitter({ radius: 0.6, thickness: 1 }),
    startLife: between(1.1, 1.7),
    startSpeed: between(6, 10),
    startSize: between(1, 1.7),
    emissionBursts: burst(22),
  });
  const motes = particles.createMotes({
    duration: 1.2,
    shape: new CircleEmitter({ radius: 2.4, thickness: 1 }),
    startLife: between(1, 1.8),
    startSpeed: between(0.1, 0.5),
    startSize: between(0.06, 0.12),
    startColor: color(1.1, 0.8, 0.35),
    emissionOverTime: constant(45),
    behaviors: [
      new ApplyForce(UP, constant(2.2)),
      new ColorOverLife(fadeOut()),
      new SizeOverLife(overLife(1, 1, 0.7, 0.2)),
    ],
  });
  const ring = particles.createShockRing({
    startSize: constant(1.6),
    startColor: color(1, 0.75, 0.35, RING_OPACITY),
  });
  return { dust: layFlat(dust), motes: layFlat(motes), ring };
}

export function createRallySet(particles) {
  const set = createRoarSet(particles);
  set.motes.emitterShape.radius = 0.9;
  const sparks = particles.createSparks({
    shape: new HemisphereEmitter({ radius: 0.6 }),
    startLife: between(0.5, 1),
    startSpeed: between(4, 9),
    startSize: between(0.05, 0.1),
    behaviors: [new ApplyForce(DOWN, constant(9)), new ColorOverLife(fadeOut())],
  });
  return { ...set, sparks: layFlat(sparks) };
}

// Bedrock Roar.
export function showRoar(kit, place) {
  const set = kit.take('roar');
  placeOnGround(set, place);
  start(set.dust, set.motes, set.ring);
}

// `kind`: one of RALLIES.
export function showRally(kit, place, kind) {
  const look = RALLIES[kind];
  const set = kit.take('rally');
  const { dust, motes, ring, sparks } = set;
  placeOnGround(set, place);
  placeAt(sparks, place.x, 1, place.z);
  motes.startColor = color(...look.motes.color);
  motes.emissionOverTime = constant(look.motes.perSecond);
  motes.duration = look.motes.seconds;
  start(motes);
  if (look.ring) {
    ring.startSize = constant(look.ring.size);
    ring.startColor = color(...look.ring.color, RING_OPACITY);
    start(ring);
  }
  if (look.dust) {
    dust.emissionBursts = burst(look.dust.count);
    dust.startColor = new ColorRange(...look.dust.colors);
    start(dust);
  }
  if (look.sparks) {
    sparks.emissionBursts = burst(look.sparks.count);
    sparks.startColor = color(...look.sparks.color);
    start(sparks);
  }
}

function placeOnGround({ dust, motes, ring }, { x, z }) {
  placeAt(dust, x, 0.3, z);
  placeAt(motes, x, 0.2, z);
  placeAt(ring, x, 0.08, z);
}
