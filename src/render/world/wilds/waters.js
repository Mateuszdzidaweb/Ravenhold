// The lakes, ponds, bogs and streams outside the town: the map's props of type 'water'. A stream has a course (`pts`);
// the others are ellipses with a wavering shore (waterRim, shared/world.js, which the walk grid uses too). The ground
// stays flat under them: the water is a sheet just above it, over a band of wet mud that fades into the grass.
//
// Cost: five draws for all of it (one mesh each for the water, mud, reeds, lily pads and flowers), no lights, and no
// shadows cast.
import * as THREE from 'three';
import { createRandom } from '../../random.js';
import { createLilyPads } from './waters/lily-pads.js';
import { createMud } from './waters/mud.js';
import { createReeds } from './waters/reeds.js';
import { createWaterSheet } from './waters/water-sheet.js';

const REED_MARGIN = 1; // metres round the jetties and the boat without reeds

export function addWaters({ textures, world, time }, props) {
  const waters = props.filter(prop => prop.type === 'water');
  if (!waters.length) return;
  const streams = waters.filter(water => water.pts);
  const lakes = waters.filter(water => !water.pts);
  const random = createRandom(5813); // the reeds and the lily pads draw from it in turn

  const group = new THREE.Group();
  group.name = 'waters';
  group.add(
    createWaterSheet({ lakes, streams, textures, time }),
    createMud({ lakes, streams, textures }),
    createReeds({ lakes, streams, time, canGrowAt: createLandingTest(props), ...random }),
    ...createLilyPads({ lakes, ...random }),
  );
  world.town.add(group);
}

// Whether a place is clear of the jetties and the boat.
function createLandingTest(props) {
  const landings = props.filter(prop => prop.type === 'jetty' || prop.type === 'boat');
  const isNear = (x, z, { x: middleX, z: middleZ, r: radius, w: width = 2 * radius, d: depth = 2 * radius }) =>
    Math.abs(x - middleX) < width / 2 + REED_MARGIN && Math.abs(z - middleZ) < depth / 2 + REED_MARGIN;
  return (x, z) => !landings.some(landing => isNear(x, z, landing));
}
