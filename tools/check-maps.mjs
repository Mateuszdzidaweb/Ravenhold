// npm run check:maps — the town and dungeon maps can be saved in the map editor: they hold nothing that its save check
// (shared/maps/validate.js) turns down. New kinds of creature or region have to be known there too.
import { readFile } from 'node:fs/promises';
import { getEditorKnown } from '../server/editor-known.js';
import { insideDungeon } from '../shared/dshape.js';
import { validateDungeons, validateMap } from '../shared/maps/validate.js';
import { ZONES } from '../shared/world.js';

const readMap = async name => JSON.parse(await readFile(new URL(`../shared/maps/${name}`, import.meta.url), 'utf8'));

let failedCount = 0;

function check(what, errors) {
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${what}`);
  for (const error of errors) {
    console.log(`       ${error}`);
  }
  if (errors.length) failedCount++;
}

const known = getEditorKnown();
const zoneBounds = Object.fromEntries(Object.entries(ZONES).map(([id, zone]) => [id, zone.bounds]));
const town = await readMap('town.json');
const dungeons = await readMap('dungeons.json');

check('the town map can be saved', validateMap(town, known, zoneBounds));
check(
  'the dungeons can be saved',
  validateDungeons(dungeons, known, zoneBounds.town, { tavern: zoneBounds.tavern }, insideDungeon),
);

const strange = { ...town, regions: [{ ...town.regions[0], kind: 'dragon' }] };
const isRefused = validateMap(strange, known, zoneBounds).some(error => error.includes('kind must be'));
check('a region of an unknown kind is turned down', isRefused ? [] : ['it was accepted']);

if (failedCount > 0) process.exitCode = 1;
