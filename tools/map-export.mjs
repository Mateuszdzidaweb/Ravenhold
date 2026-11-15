// One-off (15 Nov 2026): writes shared/maps/town.json from the lists that used to be written out in shared/world.js.
// Kept for the record; the JSON is now the source of truth. Chest spots used to be picked at random on every server
// start (one beside each pack of four or more); here one draw of the same rule is fixed, with a seeded random.
console.error('tools/map-export.mjs was a one-off: shared/maps/town.json is the source now (edit it in /editor). Running it again would redraw the chest spots.');
process.exit(1);
import fs from 'node:fs';
import { BUILDINGS, PROPS, DECOR, STREETS, DIRT_PATHS, REGIONS, ENEMY_SPAWNS, buildGrid } from '../shared/world.js';
import { walkable } from '../shared/path.js';
import { formatMap } from '../shared/maps/format.js';
let seed = 20261115; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const g = buildGrid('town'), packs = new Map();
for (const s of ENEMY_SPAWNS) if (s.pack && s.pack !== 'road') (packs.get(s.pack) || packs.set(s.pack, []).get(s.pack)).push(s);
const chestSpots = [];
for (const [pack, list] of packs) {
  if (list.length < 4) continue;
  const cx = list.reduce((a, s) => a + s.x, 0) / list.length, cz = list.reduce((a, s) => a + s.z, 0) / list.length;
  const kind = list.some(s => s.kind === 'bandit' || s.kind === 'captain') ? 'iron' : 'wood';
  for (let k = 0; k < 40; k++) { const a = rnd() * Math.PI * 2, d = 0.8 + rnd() * 1.8, x = +(cx + Math.cos(a) * d).toFixed(1), z = +(cz + Math.sin(a) * d).toFixed(1);
    if (walkable(g, x, z) && DECOR.every(o => Math.hypot(o.x - x, o.z - z) > 1.8)) { chestSpots.push({ kind, x, z, pack }); break; } }
}
const map = { version: 1, zone: 'town', note: 'Ravenhold and the wilds east of it. Edited with /editor (dev server); see docs in DESIGN.md "Map files".',
  buildings: BUILDINGS, props: PROPS, decor: DECOR, streets: STREETS, dirtPaths: DIRT_PATHS, regions: REGIONS, chestSpots, enemySpawns: ENEMY_SPAWNS };
fs.writeFileSync('shared/maps/town.json', formatMap(JSON.parse(JSON.stringify(map))));
console.log('wrote shared/maps/town.json:', Object.entries(map).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '));
