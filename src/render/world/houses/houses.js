// Every building on the map, in its place.
import { BUILDINGS } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { MODELS } from '../../models.js';
import { createWindmillSails } from '../windmill-sails.js';
import { withOwnSequence } from '../world-random.js';
import { buildHouse } from './house.js';

const TOWN_EDGE_X = 36; // the buildings east of it stand outside the walls

export function addHouses(site) {
  for (const building of BUILDINGS) {
    const house = createHouse(site, building);
    house.position.set(building.cx, 0, building.cz);
    site.world.town.add(house);
    if (building.model === 'windmill' && THEME.id === 'dark' && MODELS.buildings[building.id]) {
      house.add(createWindmillSails(site));
    }
  }
}

// The buildings outside the walls take a sequence of their own, so adding one doesn't change the town.
function createHouse(site, building) {
  if (building.cx <= TOWN_EDGE_X) return buildHouse(site, building);
  return withOwnSequence(seedFrom(building.id), () => buildHouse(site, building));
}

const seedFrom = id => 1 + [...id].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) % 2147483000, 7);
