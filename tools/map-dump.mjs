// node tools/map-dump.mjs [out.json]: every map list shared/world.js exports, and the walkable grids (town, tavern), as
// one
// stable JSON file. Used to prove that moving the map data into shared/maps/*.json changed nothing.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as W from '../shared/world.js';

const out = {};

for (const k of [
  'ZONES',
  'BUILDINGS',
  'PORTALS',
  'WALLS',
  'TOWERS',
  'STREETS',
  'DIRT_PATHS',
  'PIER',
  'QUAY_X',
  'PROPS',
  'NPCS',
  'REGIONS',
  'ENEMY_SPAWNS',
  'DECOR',
  'VENDORS',
  'CELL',
  'AGENT_RADIUS',
]) {
  out[k] = JSON.parse(JSON.stringify(W[k], (key, v) => (typeof v === 'function' ? '[fn]' : v)));
}

// the dungeons (phase 3): every dungeon's data, the glacier's objective positions, and their walkable grids
{
  const D = await import('../shared/dungeon.js');
  const G = await import('../shared/glacier.js');
  const fn = (k, v) => (typeof v === 'function' ? '[fn]' : v);
  out.DUNGEONS = JSON.parse(JSON.stringify(D.DUNGEONS, fn));
  out.CAVE_MONSTERS = D.CAVE_MONSTERS;
  for (const k of ['BRAZIERS', 'GATES', 'MINIS', 'HALL_BRAZIERS', 'GATE_HINT']) {
    out['glacier_' + k] = JSON.parse(JSON.stringify(G[k], fn));
  }
  for (const z of Object.keys(D.DUNGEONS)) {
    const grid = W.buildGrid(z);
    out['grid_' + z] = {
      cols: grid.cols,
      rows: grid.rows,
      minX: grid.minX,
      minZ: grid.minZ,
      blocked: grid.blocked.reduce((a, v) => a + v, 0),
      sha: createHash('sha256').update(Buffer.from(grid.blocked)).digest('hex'),
    };
  }
}

for (const z of ['town', 'tavern']) {
  const grid = W.buildGrid(z);
  out['grid_' + z] = {
    cols: grid.cols,
    rows: grid.rows,
    minX: grid.minX,
    minZ: grid.minZ,
    blocked: grid.blocked.reduce((a, v) => a + v, 0),
    sha: createHash('sha256').update(Buffer.from(grid.blocked)).digest('hex'),
  };
}

const f = process.argv[2] || 'map-dump.json';
fs.writeFileSync(f, JSON.stringify(out, null, 1));

console.log(
  `wrote ${f}: ${Object.entries(out)
    .map(([k, v]) => k + (Array.isArray(v) ? ` ${v.length}` : ''))
    .join(', ')}`,
);
