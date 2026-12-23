// Spire Wave: a ring of dust and grit that rolls out with the spikes.
import { ApplyForce, CircleEmitter, ColorOverLife } from 'three.quarks';
import { layFlat, placeAt, start } from './particle-systems.js';
import { between, color, constant, DOWN, GRIT_FADE, UP } from './values.js';

const FIRST_RADIUS = 0.5; // metres
const HEIGHT = 0.25; // metres

const createThinRing = () => new CircleEmitter({ radius: 1, thickness: 0.05 });

export function createSpireWaveSet(particles) {
  const dust = particles.createSmoke({
    duration: 1,
    looping: true,
    shape: createThinRing(),
    startLife: between(1, 1.6),
    startSpeed: between(1.5, 3.5),
    startSize: between(1.2, 2),
    emissionBursts: [],
  });
  const grit = particles.createGrit({
    duration: 1,
    looping: true,
    shape: createThinRing(),
    startLife: between(0.4, 0.8),
    startSpeed: between(1, 3),
    startSize: between(0.06, 0.12),
    startColor: color(0.32, 0.27, 0.22),
    behaviors: [new ApplyForce(UP, constant(9)), new ApplyForce(DOWN, constant(22)), new ColorOverLife(GRIT_FADE)],
  });
  return { dust: layFlat(dust), grit: layFlat(grit) };
}

// Out to `radius` metres in `duration` seconds.
export function rollSpireWave(kit, place, radius, duration) {
  const { dust, grit } = kit.take('wave');
  const systems = [dust, grit];
  const widen = age => {
    for (const system of systems) {
      system.emitterShape.radius = Math.max(FIRST_RADIUS, radius * Math.min(1, age / duration));
    }
  };
  for (const system of systems) {
    placeAt(system, place.x, HEIGHT, place.z);
  }
  widen(0);
  dust.emissionOverTime = constant((radius * 5) / duration);
  grit.emissionOverTime = constant((radius * 10) / duration);
  start(...systems);
  kit.running.add(systems, duration, widen);
}
