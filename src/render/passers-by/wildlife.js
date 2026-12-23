// The animals in the wilds: deer, crows and fireflies. Decoration only, each player's own: the server knows nothing of
// them. Cost: the deer are figures with a skeleton, animated only on screen; the crows are one draw, and so are the
// fireflies, which are hidden by day.
import * as THREE from 'three';
import { walkable } from '../../../shared/path.js';
import { buildGrid } from '../../../shared/world.js';
import { createCrows } from './wildlife/crows.js';
import { createDeer } from './wildlife/deer.js';
import { createFireflies } from './wildlife/fireflies.js';

const NOWHERE = { x: 1e9, z: 1e9 }; // stands in for the hero before you are in the world

// `make(model)` gives a figure, or null if there is no such model.
export function createWildlife({ parent, make }) {
  const group = new THREE.Group();
  group.name = 'wildlife';
  parent.add(group);
  const grid = buildGrid('town');
  const canStand = (x, z) => walkable(grid, x, z);
  const time = { value: 0 }; // seconds, for the shaders

  const deer = createDeer({ group, make, canStand });
  const crows = createCrows({ group, time });
  const fireflies = createFireflies({ group, time, canStand });

  return {
    noAO: [fireflies.points], // kept out of the soft shadows in corners
    // `hour`: the town's clock. `isInView(x, z, height)`: only what is on screen is animated.
    update(dt, hour, isInView, hero) {
      time.value += dt;
      fireflies.update(hour);
      deer.update(dt, isInView, hero || NOWHERE);
      crows.update(dt, isInView, hero || NOWHERE);
    },
  };
}
