// Cleave: sparks thrown off the blade's edge as it sweeps round, and dust below it. The emitter walks the arc in the
// sweep's time, so they leave the blade where it is.
import { ApplyForce, CircleEmitter, ColorOverLife, EmitterMode } from 'three.quarks';
import { layFlat, start } from './particle-systems.js';
import { between, color, constant, DOWN, fadeOut } from './values.js';

const DUST_SHARE = 0.25; // of the sparks' number
const EDGE = 0.85; // how far out along the reach they start

const createArc = thickness =>
  new CircleEmitter({ radius: 2, thickness, arc: 2, mode: EmitterMode.Loop, speed: constant(3) });

export function createSweepSet(particles) {
  const sparks = particles.createSparks({
    duration: 0.3,
    shape: createArc(0.25),
    startLife: between(0.35, 0.8),
    startSpeed: between(3, 8),
    startSize: between(0.1, 0.2),
    emissionBursts: [],
    behaviors: [new ApplyForce(DOWN, constant(10)), new ColorOverLife(fadeOut())],
  });
  const dust = particles.createSmoke({
    duration: 0.3,
    shape: createArc(0.3),
    startLife: between(0.6, 1),
    startSpeed: between(1, 2.5),
    startSize: between(0.8, 1.3),
    emissionBursts: [],
  });
  return { sparks: layFlat(sparks), dust: layFlat(dust) };
}

// `facing` and `arc`: radians, the arc centred on the facing. `reach`: metres. `duration`: seconds.
export function sweepSparks(kit, { place, facing, reach, arc, duration, color: sparkColor, count }) {
  const { sparks, dust } = kit.take('sweep');
  const sweep = { place, facing, reach, arc, duration };
  setSweep(sparks, sweep, 1, count);
  setSweep(dust, sweep, 0.3, Math.round(count * DUST_SHARE));
  sparks.startColor = color(...sparkColor);
  start(sparks, dust);
}

function setSweep(system, { place, facing, reach, arc, duration }, height, count) {
  const { emitter, emitterShape } = system;
  emitter.position.set(place.x, height, place.z);
  // the emitter counts its angle from a quarter turn before where the character faces
  emitter.rotation.set(-Math.PI / 2, 0, facing - Math.PI / 2 - arc / 2);
  emitter.updateMatrixWorld(true);
  emitterShape.radius = reach * EDGE;
  emitterShape.arc = arc;
  emitterShape.currentValue = 0;
  emitterShape.speed = constant(1 / duration);
  system.duration = duration;
  system.emissionOverTime = constant(count / duration);
}
