// Where a saved character comes back: where they left off, or the nearest open ground if the map has changed under
// them. Otherwise they stay in the town square.
import { cellCenter, nearestFree, toCell, walkable } from '../../../path.js';
import { ZONES } from '../../../world.js';
import { homeZone } from '../../zones.js';
import { isObject } from './read.js';

const SEARCH = 8; // cells

export function restorePlace(sim, player, place) {
  if (!isRealPlace(place)) return;
  const spot = findOpenGround(sim.grids[place.zone], place);
  if (!spot) return;
  player.zone = place.zone === 'home' ? homeZone(player) : place.zone;
  [player.x, player.z] = spot;
  player.rot = Number.isFinite(place.rot) ? place.rot : 0;
}

// Dungeons don't count: their copies end when the player goes.
function isRealPlace(place) {
  if (!isObject(place) || !ZONES[place.zone] || ZONES[place.zone].cave) return false;
  return Number.isFinite(place.x) && Number.isFinite(place.z);
}

function findOpenGround(grid, { x, z }) {
  if (walkable(grid, x, z)) return [x, z];
  const cell = nearestFree(grid, ...toCell(grid, x, z), SEARCH);
  return cell && cellCenter(grid, ...cell);
}
