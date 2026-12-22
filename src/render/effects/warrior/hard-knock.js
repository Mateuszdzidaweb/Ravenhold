// A hard blow landing (Shield Bash, Heavy Strike, Execute): a ring of light facing the camera, sparks, a flash.
import { flashAt } from '../flash.js';
import { addPierceRing } from '../gem-hits.js';
import { addSparks } from '../small-bursts.js';

const RING_TIME = 0.2; // seconds

export function addHardKnock(fx, place, { color, size, sparks }) {
  if (fx.camera) {
    const direction = fx.camera.position.clone().sub(place).normalize();
    addPierceRing(fx, place, { direction, color, radius: size * 0.6, duration: RING_TIME });
  }
  addSparks(fx, place, sparks);
  flashAt(fx, place, color, 16);
}
