// Dark fantasy's bushes, and ferns in the shade round about half the wild trees.
import { makeBushes } from '../../nature.js';
import { createRandom } from '../../random.js';
import { isOnDirtRoad } from '../open-ground.js';

export function addUndergrowth({ textures, world, time, plants }) {
  if (!plants.hasCardBushes) return;
  const ferns = pickFernSpots(plants.wildTrees);
  world.town.add(makeBushes({ uTime: time, bushes: plants.bushes, ferns, T: textures }));
}

function pickFernSpots(trees) {
  const { random } = createRandom(5051);
  const ferns = []; // [x, z, scale]
  for (const [treeX, treeZ] of trees) {
    if (random() > 0.5) continue;
    const count = 1 + Math.floor(random() * 3);
    for (let index = 0; index < count; index++) {
      const angle = random() * Math.PI * 2;
      const distance = 1.1 + random() * 2.6;
      const x = treeX + Math.cos(angle) * distance;
      const z = treeZ + Math.sin(angle) * distance;
      if (!isOnDirtRoad(x, z)) ferns.push([x, z, 0.75 + random() * 0.55]);
    }
  }
  return ferns;
}
