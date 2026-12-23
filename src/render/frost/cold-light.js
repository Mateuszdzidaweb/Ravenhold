// The ice's flash of light, and the glints and mist that go with it.
import { flashAt } from '../effects/flash.js';

export const COLD = 0xa8d4f0;

// The colours of particles: [red, green, blue, opacity], as they start and as they end.
export const GLINT = [0.85, 0.94, 1, 1];
export const GLINT_END = [0.6, 0.8, 1, 0];
export const MIST_END = [0.8, 0.88, 0.92, 0];

// A little above the place.
export function flashCold(fx, { x, y, z }, strength) {
  flashAt(fx, { x, y: y + 0.6, z }, COLD, strength);
}
