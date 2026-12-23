// Dark fantasy's bushes, and ferns in the shade round about half the wild trees.
import { createCardBushes } from '../../nature/card-bushes.js';
import { createFerns } from '../../nature/ferns.js';
import { createRandom } from '../../random.js';
import { isOnDirtRoad } from '../open-ground.js';

export function addUndergrowth({ textures, world, time, plants }) {
  if (!plants.hasCardBushes) return;
  const ferns = pickFernSpots(plants.wildTrees);
  const { random } = createRandom(7331);
  world.town.add(createCardBushes({ time, texture: textures.bushCards, places: plants.bushes, random }));
  world.town.add(createFerns({ time, texture: textures.fernCards, places: ferns, random }));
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
