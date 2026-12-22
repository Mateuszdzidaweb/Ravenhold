// The places where players are safe from each other, and each player's own house.
import { baseZone } from '../dungeon.js';

const INDOORS = new Set(['tavern', 'farm', 'market', 'home']);
const TOWN_EDGE = 33.5; // metres east of the middle: the gate

export const isSafeSpot = (zone, x) => INDOORS.has(baseZone(zone)) || (zone === 'town' && x < TOWN_EDGE);

// Everyone walks into their own copy of the house.
export const homeZone = player => 'home~' + (String(player.id).replace(/\D/g, '') || '0');
