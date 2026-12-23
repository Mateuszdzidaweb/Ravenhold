// Fault Line: a molten crack that opens along the ground, with dust, sparks and grit thrown up at its running tip.
import { HemisphereEmitter, SphereEmitter } from 'three.quarks';
import { layFlat, placeAt, start } from './particle-systems.js';
import { between, constant } from './values.js';

const COOLING_TIME = 1.8; // seconds, once open
const TIP_HEIGHT = 0.2; // metres

export function createFaultLineSet(particles) {
  const dust = particles.createSmoke({
    duration: 1,
    looping: true,
    shape: new SphereEmitter({ radius: 0.4 }),
    startLife: between(0.9, 1.5),
    startSpeed: between(0.5, 2),
    startSize: between(0.9, 1.5),
    emissionBursts: [],
  });
  const sparks = particles.createSparks({
    duration: 1,
    looping: true,
    shape: new HemisphereEmitter({ radius: 0.4 }),
    startLife: between(0.3, 0.7),
    startSpeed: between(4, 9),
    startSize: between(0.06, 0.12),
    emissionBursts: [],
  });
  const grit = particles.createGrit({
    duration: 1,
    looping: true,
    shape: new HemisphereEmitter({ radius: 0.5 }),
    startLife: between(0.5, 0.9),
    startSpeed: between(3, 6),
    startSize: between(0.06, 0.12),
  });
  return { dust, sparks: layFlat(sparks), grit: layFlat(grit) };
}

// `direction`: a unit vector on the ground. `length` and `width`: metres. `speed`: metres a second.
export function openFaultLine(kit, { from, direction, length, width, speed }) {
  const { dust, sparks, grit } = kit.take('line');
  const systems = [dust, sparks, grit];
  const openingTime = length / speed;
  kit.cracks.openLine({ from, direction, length, width, openingTime, duration: openingTime + COOLING_TIME });
  const moveTip = age => {
    const distance = length * Math.min(1, age / openingTime);
    for (const system of systems) {
      placeAt(system, from.x + direction.x * distance, TIP_HEIGHT, from.z + direction.z * distance);
    }
  };
  moveTip(0);
  dust.emissionOverTime = constant((length * 1.6) / openingTime);
  sparks.emissionOverTime = constant((length * 3.5) / openingTime);
  grit.emissionOverTime = constant((length * 3) / openingTime);
  start(...systems);
  kit.running.add(systems, openingTime, moveTip);
}
