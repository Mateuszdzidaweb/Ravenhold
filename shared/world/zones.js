// The zones: the town map, the rooms behind its doors and the dungeons, each in a place of its own on the same plane,
// and the doors between them.
import { DUNGEONS } from '../dungeon.js';

// `bounds`: all of it, `room`: inside its walls.
export const ZONES = {
  // the town, and the wilds outside its east gate
  town: {
    name: 'Ravenhold — Lower Town',
    bounds: { minX: -46, maxX: 152, minZ: -96, maxZ: 96 },
    spawn: { x: 2, z: 4 },
    outdoor: true,
  },
  tavern: {
    name: 'The Drowned Raven — Tavern',
    bounds: { minX: 189, maxX: 207, minZ: -7, maxZ: 7 },
    spawn: { x: 202, z: 4.2 },
    outdoor: false,
    room: { minX: 190, maxX: 206, minZ: -6, maxZ: 6 },
  },
  // everyone gets a copy of their own, 'home~<n>' (Sim.homeZone)
  home: {
    name: 'Your House',
    bounds: { minX: 219, maxX: 233, minZ: -6, maxZ: 6 },
    spawn: { x: 226, z: 2.4 },
    outdoor: false,
    room: { minX: 221, maxX: 231, minZ: -4, maxZ: 4 },
  },
  farm: {
    name: 'Haldane Farmhouse',
    bounds: { minX: 239, maxX: 255, minZ: -7, maxZ: 7 },
    spawn: { x: 247, z: 2.4 },
    outdoor: false,
    room: { minX: 242, maxX: 252, minZ: -4, maxZ: 4 },
  },
  // the hall of the market board (server/market.js)
  market: {
    name: 'The Exchange',
    bounds: { minX: 259, maxX: 277, minZ: -7, maxZ: 7 },
    spawn: { x: 268, z: 3.0 },
    outdoor: false,
    room: { minX: 262, maxX: 274, minZ: -4.5, maxZ: 4.5 },
  },
  // and every dungeon by its key; each player who enters one gets a copy of their own
};

// The doors: a click walks you to (x, z) in `zone`, and on to (tx, tz) in the zone `to`.
export const PORTALS = [
  { id: 'tavern-in', zone: 'town', x: -17, z: -4.6, to: 'tavern', tx: 202, tz: 4.2 },
  { id: 'tavern-out', zone: 'tavern', x: 202, z: 5.8, to: 'town', tx: -17, tz: -3.4 },
  { id: 'home-in', zone: 'town', x: 19, z: -5.1, to: 'home', tx: 226, tz: 2.4 },
  { id: 'home-out', zone: 'home', x: 226, z: 3.8, to: 'town', tx: 19, tz: -4.1 },
  { id: 'farm-in', zone: 'town', x: 74, z: 61.0, to: 'farm', tx: 247, tz: 2.4 },
  { id: 'farm-out', zone: 'farm', x: 247, z: 3.8, to: 'town', tx: 74, tz: 62.0 },
  { id: 'market-in', zone: 'town', x: -4, z: -17.6, to: 'market', tx: 268, tz: 3.0 },
  { id: 'market-out', zone: 'market', x: 268, z: 4.3, to: 'town', tx: -4, tz: -16.6 },
  // and the way into and out of every dungeon
];

applyDungeonZones();

// The dungeons' zones and doors, now and again after the map editor has saved them.
export function applyDungeonZones() {
  for (const key of Object.keys(ZONES)) {
    if (ZONES[key].cave && !DUNGEONS[key]) delete ZONES[key];
  }
  const dungeons = Object.values(DUNGEONS);
  for (const dungeon of dungeons) {
    ZONES[dungeon.key] = createDungeonZone(dungeon);
  }
  const others = PORTALS.filter(portal => !portal.dungeon && !portal.leave);
  PORTALS.splice(0, PORTALS.length, ...others, ...dungeons.flatMap(createDungeonDoors));
}

function createDungeonZone({ name, bounds, start, inside }) {
  return { name, bounds, spawn: start, outdoor: false, cave: true, inside };
}

// Its `mouth` is its door on the town map; going out leads to `outside`, a few steps from it.
function createDungeonDoors({ key, mouth, start, exit, outside }) {
  return [
    { id: `${key}-in`, zone: 'town', x: mouth.x, z: mouth.z, to: key, tx: start.x, tz: start.z, dungeon: key },
    { id: `${key}-out`, zone: key, x: exit.x, z: exit.z, to: 'town', tx: outside.x, tz: outside.z, leave: key },
  ];
}
