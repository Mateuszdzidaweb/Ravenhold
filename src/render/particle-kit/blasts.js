// The archer's big fire, frost and lightning blows on the ground: smoke or mist rolling out, sparks and rising motes.
import { breakGround, createEruption, setSmoke } from './ground-impacts.js';
import { placeAt, start } from './particle-systems.js';
import { between, burst, COLD_MIST, color, constant, DUST, fadeOut, SOOT } from './values.js';

const USUAL_RADIUS = 4; // metres: what the counts and speeds below are for
const SMOKE_SIZE = [1.3, 2.2];
const FIRE = [1.45, 0.55, 0.14];
const ICE = [0.7, 0.92, 1.4];
const LIGHTNING = [0.85, 0.95, 1.6];

const BLASTS = {
  meteor: {
    smoke: { count: 20, speed: [4, 9], colors: SOOT },
    sparks: { count: 90, speed: [7, 16], color: FIRE },
    motes: { color: [1.3, 0.45, 0.1], perSecond: 60, seconds: 1.2 },
    cracks: { seconds: 2.8, size: 1.8 },
  },
  phoenix: {
    smoke: { count: 8, speed: [2, 5], colors: SOOT },
    sparks: { count: 60, speed: [5, 12], color: [1.45, 0.6, 0.16] },
    motes: { color: [1.3, 0.5, 0.12], perSecond: 45, seconds: 0.8 },
  },
  nova: {
    smoke: { count: 22, speed: [5, 10], colors: COLD_MIST },
    sparks: { count: 70, speed: [5, 12], color: ICE },
    motes: { color: [0.75, 0.9, 1.2], perSecond: 40, seconds: 0.9 },
  },
  blizzard: {
    smoke: { count: 18, speed: [4, 8], colors: COLD_MIST },
    sparks: { count: 30, speed: [3, 7], color: [0.75, 0.92, 1.3] },
    motes: { color: [0.8, 0.9, 1.1], perSecond: 30, seconds: 1 },
  },
  // Ball Lightning
  orb: {
    sparks: { count: 90, speed: [8, 18], color: LIGHTNING },
    motes: { color: [0.7, 0.8, 1.4], perSecond: 40, seconds: 0.6 },
  },
  // Flame Vault's take-off
  vault: {
    smoke: { count: 10, speed: [2, 5], colors: SOOT },
    sparks: { count: 40, speed: [4, 10], color: FIRE },
    motes: { color: [1.3, 0.45, 0.1], perSecond: 40, seconds: 0.5 },
  },
  // Storm Rod landing
  rod: {
    smoke: { count: 6, speed: [1.5, 3.5], colors: DUST },
    sparks: { count: 70, speed: [7, 16], color: LIGHTNING },
    motes: { color: [0.7, 0.8, 1.4], perSecond: 30, seconds: 0.8 },
  },
  // Frost Trap landing
  trap: {
    smoke: { count: 8, speed: [1.5, 3.5], colors: COLD_MIST },
    sparks: { count: 26, speed: [3, 7], color: ICE },
    motes: { color: [0.75, 0.9, 1.2], perSecond: 20, seconds: 0.6 },
  },
};

export const createBlastSet = particles => createEruption(particles, fadeOut());

// `radius`: metres. `kind`: one of BLASTS. `height`: where the sparks start.
export function showBlast(kit, place, radius, kind, height) {
  const look = BLASTS[kind];
  const { smoke, sparks, embers } = kit.take('blast');
  placeAt(smoke, place.x, 0.4, place.z);
  placeAt(sparks, place.x, height, place.z);
  placeAt(embers, place.x, 0.25, place.z);
  if (look.smoke) {
    setSmoke(smoke, { ...look.smoke, size: SMOKE_SIZE }, radius, radius / USUAL_RADIUS);
    start(smoke);
  }
  sparks.emissionBursts = burst(look.sparks.count);
  sparks.startSpeed = between(...look.sparks.speed);
  sparks.startColor = color(...look.sparks.color);
  embers.emitterShape.radius = radius * 0.8;
  embers.startColor = color(...look.motes.color);
  embers.emissionOverTime = constant(look.motes.perSecond);
  embers.duration = look.motes.seconds;
  start(sparks, embers);
  if (look.cracks) breakGround(kit, place, radius, look.cracks);
}
