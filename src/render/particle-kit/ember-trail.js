// Embers shed by something that moves (Titan's Fall's maul), by the metre.
import { ColorOverLife, ColorRange, HemisphereEmitter, SizeOverLife, Vector4 } from 'three.quarks';
import { start } from './particle-systems.js';
import { between, constant, fadeOut, overLife } from './values.js';

const EMBERS_PER_METRE = 9;
const EMBER_COLORS = [new Vector4(1.1, 0.6, 0.2, 1), new Vector4(0.9, 0.3, 0.06, 1)];

export function createTrail(particles) {
  return particles.createMotes({
    duration: 5,
    looping: true,
    shape: new HemisphereEmitter({ radius: 0.9 }),
    startLife: between(0.3, 0.7),
    startSpeed: between(0.2, 1.2),
    startSize: between(0.12, 0.3),
    startColor: new ColorRange(...EMBER_COLORS),
    emissionOverDistance: constant(EMBERS_PER_METRE),
    behaviors: [new ColorOverLife(fadeOut()), new SizeOverLife(overLife(1, 0.8, 0.5, 0.1))],
  });
}

// Follows `object` until the function it returns is called; the embers already shed burn out.
export function trailEmbers(kit, object) {
  const trail = kit.take('trail');
  const { emitter } = trail;
  emitter.removeFromParent();
  object.add(emitter);
  emitter.position.set(0, 0, 0);
  start(trail);
  let hasStopped = false;
  return () => {
    if (hasStopped) return;
    hasStopped = true;
    trail.endEmit();
    object.remove(emitter);
    kit.scene.add(emitter);
  };
}
