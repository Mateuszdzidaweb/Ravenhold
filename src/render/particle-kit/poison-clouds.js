// Poison that hangs about: Gas Arrow's cloud on the ground and Toxic Rain's in the sky.
import {
  ApplyForce,
  CircleEmitter,
  ColorOverLife,
  ColorRange,
  RotationOverLife,
  SizeOverLife,
} from 'three.quarks';
import { layFlat, placeAt, playSmokeSheet, start } from './particle-systems.js';
import { between, constant, fadeOut, overLife, POISON_MIST, UP } from './values.js';

const MOST_PER_SECOND = 16; // smoke, and spores, however big the cloud
const DRIPS_PER_SECOND = 30;

const createDisc = () => new CircleEmitter({ radius: 3, thickness: 1 });

export function createCloudSet(particles) {
  const smoke = particles.createSmoke({
    duration: 1,
    looping: true,
    shape: createDisc(),
    startSpeed: between(0.1, 0.5),
    startSize: between(1.6, 2.6),
    startColor: new ColorRange(...POISON_MIST),
    emissionBursts: [],
    behaviors: [
      new SizeOverLife(overLife(0.5, 1, 1.2, 1.3)),
      new ColorOverLife(fadeOut(0.9)),
      playSmokeSheet(),
      new RotationOverLife(between(-0.4, 0.4)),
      new ApplyForce(UP, constant(0.12)),
    ],
  });
  const spores = particles.createSpores({ duration: 1, looping: true, shape: createDisc(), emissionBursts: [] });
  const drips = particles.createAcid({
    duration: 1,
    looping: true,
    shape: createDisc(),
    startSpeed: between(0, 0.3),
    startLife: between(0.6, 0.9),
    emissionBursts: [],
  });
  return { smoke: layFlat(smoke), spores: layFlat(spores), drips: layFlat(drips) };
}

// `radius` and `height`: metres. `hasDrips`: acid falls from it. Returns what ends it before `duration` seconds.
export function hangCloud(kit, { place, radius, duration, height, hasDrips = false }) {
  const { smoke, spores, drips } = kit.take('cloud');
  const area = (radius * radius) / 12;
  placeAt(smoke, place.x, height + 0.2, place.z);
  placeAt(spores, place.x, height, place.z);
  placeAt(drips, place.x, height, place.z);
  smoke.emitterShape.radius = radius * 0.75;
  spores.emitterShape.radius = radius * 0.9;
  drips.emitterShape.radius = radius * 0.9;
  smoke.emissionOverTime = constant(Math.min(MOST_PER_SECOND, 10 * area));
  spores.emissionOverTime = constant(Math.min(MOST_PER_SECOND, 8 * area));
  drips.emissionOverTime = constant(hasDrips ? DRIPS_PER_SECOND : 0);
  const systems = hasDrips ? [smoke, spores, drips] : [smoke, spores];
  start(...systems);
  return kit.running.add(systems, duration);
}
