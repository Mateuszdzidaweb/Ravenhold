// The harbour: the water, the quay and its pier, the boats and ships, the rocks and the shore.
import { PIER } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { Batch } from '../../builder.js';
import { addBoats, addShips } from './boats-and-ships.js';
import { addHarbourRocks } from './harbour-rocks.js';
import { addHarbourWater } from './harbour-water.js';
import { addPier } from './pier.js';
import { addQuay } from './quay.js';
import { addShore } from './shore.js';
import { createWetCopies } from './wet-line.js';

const BOAT_ROOM = 3.5; // metres the rocks keep from a rowboat's middle
const PIER_ROOM = 3;

export function addHarbour(site) {
  addHarbourWater(site);
  const batch = new Batch();
  const harbour = { ...site, batch, wet: THEME.id === 'dark' ? createWetCopies() : material => material };
  addQuay(harbour);
  addPier(harbour);
  const boats = addBoats(harbour);
  const ships = addShips(harbour);
  addHarbourRocks(harbour, (x, z, radius) => isClear({ boats, ships }, x, z, radius));
  site.world.town.add(batch.build());
  addShore(site);
}

function isClear({ boats, ships }, x, z, radius) {
  const isAtPier =
    z > PIER.minZ - PIER_ROOM - radius && z < PIER.maxZ + PIER_ROOM + radius && x > PIER.minX - PIER_ROOM - radius;
  if (isAtPier) return false;
  const isAtBoat = boats.some(boat => Math.hypot(x - boat.x, z - boat.z) <= BOAT_ROOM + radius);
  const isAtShip = ships.some(
    ship => Math.abs(z - ship.z) <= ship.halfLength + radius && Math.abs(x - ship.x) <= ship.halfBeam + radius,
  );
  return !isAtBoat && !isAtShip;
}
