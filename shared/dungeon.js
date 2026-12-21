// The Hollow Deep: the first dungeon, a cave reached through a cave mouth on the northern edge of the map.
// Shared by the server (walkable grid, monsters, the boss) and the client (the rock you see is what you collide with).
//   - Each player who enters gets a private copy (zone 'cave~<n>' on the server; the client only ever sees 'cave').
//   - Its monsters never respawn. Kill them all and the boss rises in the last chamber.
//   - Monsters are the entering player's level, the boss two above; dying puts you outside the cave mouth, and
//     going in again starts it afresh.
// Units are metres; the cave sits far east of everything else so its coordinates never meet the town's.
// The dungeons: DUNGEONS lists every one by its zone, so the sim, the server and the client ask "is this a dungeon, and
// which?" instead of checking for 'cave'. The second, Frostfang Glacier, is in shared/glacier.js. A dungeon has:
// key/zone, name, minLevel, bounds, rooms, tunnels, start, exit, mouth (its door on the main map), packs, boss, and an
// `inside(x, z, margin)` test for its walkable space. The second is Frostfang Glacier (shared/glacier.js).
// Every dungeon's shape, creatures, doors and boss are in shared/maps/dungeons.json,
// edited in /editor; this module turns them into DUNGEONS. A dungeon's `theme` ('cave' or 'ice') sets how it looks and
// sounds; `rule` how it's won ('clear': kill everything and the boss rises, the default; 'gates': the glacier's
// objectives, in code). The walkable space: rooms (circles) + tunnels (capsules) + areas (polygons) - holes + bridges
// (shared/dshape.js insideDungeon). The Hollow Deep's creature spots used to be drawn with a seeded random; they're
// plain entries now (tools/dungeon-export.mjs wrote them).
import { insideDungeon } from './dshape.js';
import DATA from './maps/dungeons.json' with { type: 'json' };
import { GLACIER, inGlacier } from './glacier.js';

export const DUNGEONS = {};

for (const dungeon of DATA.dungeons) {
  dungeon.inside = (x, z, margin = 0) => insideDungeon(dungeon, x, z, margin);
  dungeon.total = dungeon.packs.reduce((n, p) => n + p.pts.length, 0);
  DUNGEONS[dungeon.key] = dungeon;
}

export const CAVE = DUNGEONS.cave;
// is (x, z) inside the cave's open space, with `margin` metres to spare?
export const inCave = (x, z, margin = 0) => insideDungeon(CAVE, x, z, margin);
export const CAVE_MONSTERS = CAVE.total;
// the map editor saved shared/maps/dungeons.json (dev servers only): take the new contents in place, so everything that
// holds a dungeon (or its lists: GLACIER.braziers is BRAZIERS) sees them; new dungeons are added, removed ones dropped
const KEEP = ['inside', 'total'];

function refill(T, S) {
  for (const key of Object.keys(T)) {
    if (!(key in S) && !KEEP.includes(key)) delete T[key];
  }
  for (const [key, value] of Object.entries(S)) {
    if (Array.isArray(T[key]) && Array.isArray(value)) {
      T[key].splice(0, T[key].length, ...value);
    } else if (
      T[key] &&
      value &&
      typeof T[key] === 'object' &&
      typeof value === 'object' &&
      !Array.isArray(T[key]) &&
      !Array.isArray(value)
    ) {
      for (const q of Object.keys(T[key])) {
        delete T[key][q];
      }
      Object.assign(T[key], value);
    } else {
      T[key] = value;
    }
  }
}

export function applyDungeons(file) {
  const want = new Set(file.dungeons.map(dungeon => dungeon.key));
  for (const key of Object.keys(DUNGEONS)) {
    if (!want.has(key)) delete DUNGEONS[key];
  }
  for (const dungeon of file.dungeons) {
    const S = JSON.parse(JSON.stringify(dungeon));
    let D = DUNGEONS[S.key];
    if (D) {
      refill(D, S);
    } else {
      D = DUNGEONS[S.key] = S;
      D.inside = (x, z, margin = 0) => insideDungeon(D, x, z, margin);
    }
    D.total = D.packs.reduce((n, p) => n + p.pts.length, 0);
  }
}

GLACIER.inside = inGlacier;
// a private copy's zone name on the server, and the plain zone it is a copy of
export const baseZone = z => (typeof z === 'string' && z.includes('~') ? z.slice(0, z.indexOf('~')) : z);
// the dungeon a zone belongs to ('cave', 'cave~3', 'glacier~7' ...), or null
export const dungeonOf = zone => DUNGEONS[baseZone(zone)] || null;
export { GLACIER, inGlacier };
