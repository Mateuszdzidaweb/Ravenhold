// What stays with the warrior while he moves: Whirlwind's ring of sparks and Shield Charge's dust. `place` is his own
// position, read again every frame.
import { ApplyForce, CircleEmitter, ColorOverLife, HemisphereEmitter, SphereEmitter } from 'three.quarks';
import { layFlat, placeAt, start } from './particle-systems.js';
import { between, color, constant, DOWN, fadeOut } from './values.js';

export function createSpinSet(particles) {
  const sparks = particles.createSparks({
    duration: 1,
    looping: true,
    shape: new CircleEmitter({ radius: 3, thickness: 0.15 }),
    startLife: between(0.25, 0.55),
    startSpeed: between(3, 8),
    startSize: between(0.1, 0.2),
    startColor: color(1.3, 0.5, 0.2),
    emissionBursts: [],
    emissionOverTime: constant(280),
    behaviors: [new ApplyForce(DOWN, constant(8)), new ColorOverLife(fadeOut())],
  });
  const dust = particles.createSmoke({
    duration: 1,
    looping: true,
    shape: new CircleEmitter({ radius: 1.2, thickness: 1 }),
    startLife: between(0.7, 1.2),
    startSpeed: between(1.5, 3.5),
    startSize: between(0.8, 1.4),
    emissionBursts: [],
    emissionOverTime: constant(30),
  });
  return { sparks: layFlat(sparks), dust: layFlat(dust) };
}

// Shed by the metre.
export function createChargeSet(particles) {
  const dust = particles.createSmoke({
    duration: 5,
    looping: true,
    shape: new SphereEmitter({ radius: 0.35 }),
    startLife: between(0.6, 1.1),
    startSpeed: between(0.3, 1.2),
    startSize: between(0.7, 1.2),
    emissionBursts: [],
    emissionOverDistance: constant(4),
  });
  const grit = particles.createGrit({
    duration: 5,
    looping: true,
    shape: new HemisphereEmitter({ radius: 0.4 }),
    startLife: between(0.4, 0.7),
    startSpeed: between(2, 4),
    startSize: between(0.05, 0.1),
    emissionOverDistance: constant(8),
  });
  return { dust, grit: layFlat(grit) };
}

// `radius`: Whirlwind's reach, in metres.
export function spinSparks(kit, place, radius, duration) {
  const { sparks, dust } = kit.take('spin');
  sparks.emitterShape.radius = radius * 0.9;
  dust.emitterShape.radius = radius * 0.55;
  follow(kit, place, duration, [sparks, 1], [dust, 0.3]);
}

export function chargeDust(kit, place, duration) {
  const { dust, grit } = kit.take('charge');
  follow(kit, place, duration, [dust, 0.3], [grit, 0.2]);
}

// `parts`: each a system and its height.
function follow(kit, place, duration, ...parts) {
  const move = () => {
    for (const [system, height] of parts) {
      placeAt(system, place.x, height, place.z);
    }
  };
  const systems = parts.map(([system]) => system);
  move();
  start(...systems);
  kit.running.add(systems, duration, move);
}
