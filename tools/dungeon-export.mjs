// One-off (map editor phase 3): writes shared/maps/dungeons.json from the dungeons as shared/dungeon.js and
// shared/glacier.js used to define them in code. The creature spots they used to draw with a seeded random, and the
// Frozen Lake's wobbly shore, are written out as plain entries. Kept for the record; the JSON is the source now.
console.error(
  'tools/dungeon-export.mjs was a one-off: shared/maps/dungeons.json is the source now (edit it in /editor).',
);
process.exit(1);
import fs from 'node:fs';
import { CAVE } from '../shared/dungeon.js';
import { GLACIER } from '../shared/glacier.js';
import { formatDungeons } from '../shared/maps/format.js';

const ORDER = [
  'key',
  'zone',
  'name',
  'theme',
  'minLevel',
  'outdoor',
  'rule',
  'checkpoint',
  'bounds',
  'start',
  'exit',
  'mouth',
  'outside',
  'boss',
  'minion',
];

const plain = (D, theme) => {
  const o = {};
  for (const k of ORDER) {
    if (k === 'theme') {
      o.theme = theme;
    } else if (D[k] !== undefined) o[k] = D[k];
  }
  for (const key of Object.keys(D)) {
    if (!(key in o) && key !== 'inside' && key !== 'total') o[key] = D[key];
  }
  return JSON.parse(JSON.stringify(o));
};

const file = {
  version: 1,
  note: "The dungeons. Edited with /editor (dev server); see docs/design/map-editor.md. Mechanics (gates, braziers, guardians, the bosses' fights) are in code; this holds where things are.",
  dungeons: [plain(CAVE, 'cave'), plain(GLACIER, 'ice')],
};

fs.writeFileSync(new URL('../shared/maps/dungeons.json', import.meta.url), formatDungeons(file));

console.log(
  'wrote shared/maps/dungeons.json:',
  file.dungeons
    .map(dungeon => `${dungeon.key} (${dungeon.rooms.length} rooms, ${dungeon.packs.length} packs)`)
    .join(', '),
);
