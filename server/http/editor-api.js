// The map editor's endpoints (/editor/api/...), only on a dev server. Saving writes only in shared/maps: the file, and
// a copy of the one before in backups/. The running game takes what was saved at once.
import fs from 'node:fs';
import path from 'node:path';
import { CHEST } from '../../shared/chests.js';
import { insideDungeon } from '../../shared/dshape.js';
import { applyDungeons } from '../../shared/dungeon.js';
import { AFFIXES, AFFIX_TYPES, applyAffixPools } from '../../shared/items.js';
import { formatAffixes, formatDungeons, formatMap } from '../../shared/maps/format.js';
import { validateAffixes, validateDungeons, validateMap } from '../../shared/maps/validate.js';
import { ENEMY } from '../../shared/sim.js';
import { applyDungeonZones, applyTownMap, ZONES } from '../../shared/world.js';
import { MAPS_FOLDER } from '../config.js';
import { getEditorKnown } from '../editor-known.js';
import { readBody, sendJson } from './json.js';

const BACKUPS_FOLDER = path.join(MAPS_FOLDER, 'backups');
const MAX_ERRORS = 50; // sent back to the editor

const FILES_TO_READ = {
  '/editor/api/map': 'town.json',
  '/editor/api/dungeons': 'dungeons.json',
  '/editor/api/affixes': 'affixes.json',
};

// For each: the file's name, its longest text, what is wrong with it, what is kept of it (all, unless said), how it is
// written, how the running game takes it, and what the log says of it.
const FILES_TO_SAVE = {
  '/editor/api/save': {
    name: 'town',
    maxLength: 4e6,
    findErrors: map =>
      validateMap(map, getEditorKnown(), Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.bounds]))),
    format: formatMap,
    apply(map, channels) {
      applyTownMap(map);
      for (const { sim } of channels.list) {
        sim.reloadTown();
      }
    },
    describe: map => ` (${map.props.length} props, ${map.decor.length} decor, ${map.enemySpawns.length} spawns)`,
  },
  '/editor/api/save-dungeons': {
    name: 'dungeons',
    maxLength: 4e6,
    findErrors: file =>
      validateDungeons(
        file,
        getEditorKnown(),
        ZONES.town.bounds,
        { tavern: ZONES.tavern.bounds },
        insideDungeon,
      ),
    format: formatDungeons,
    // new runs use the new shapes
    apply(file, channels) {
      applyDungeons(file);
      applyDungeonZones();
      for (const { sim } of channels.list) {
        sim.reloadDungeons();
      }
    },
    describe: file => ` (${file.dungeons.map(dungeon => dungeon.key).join(', ')})`,
  },
  // which affixes each item type rolls (/editor/affixes)
  '/editor/api/save-affixes': {
    name: 'affixes',
    maxLength: 2e5,
    findErrors: file => validateAffixes(file, AFFIX_TYPES, Object.keys(AFFIXES)),
    tidy: tidyAffixes,
    format: formatAffixes,
    apply: applyAffixPools, // for items dropped from now on: items already found keep their affixes
    describe: () => '',
  },
};

export function createEditorApi({ channels }) {
  // `address`: the path asked for, as normaliseAddress gives it
  return async function handleEditorApi(req, res, address) {
    if (address === '/editor/api/meta') return sendJson(res, 200, describeTypes());
    if (Object.hasOwn(FILES_TO_READ, address)) {
      const file = path.join(MAPS_FOLDER, FILES_TO_READ[address]);
      return sendJson(res, 200, JSON.parse(fs.readFileSync(file, 'utf8')));
    }
    if (req.method === 'POST' && Object.hasOwn(FILES_TO_SAVE, address)) {
      return save(req, res, FILES_TO_SAVE[address], channels);
    }
    sendJson(res, 404, { error: 'Not found.' });
  };
}

function describeTypes() {
  const enemy = {};
  for (const [kind, { name, hp, elite, boss, mini, still, ranged }] of Object.entries(ENEMY)) {
    enemy[kind] = {
      name,
      hp,
      elite: !!elite,
      boss: !!boss,
      mini: !!mini,
      still: !!still,
      ranged: !!ranged,
    };
  }
  return { known: getEditorKnown(), enemy, chest: CHEST };
}

async function save(req, res, kind, channels) {
  const refuse = (status, errors) => sendJson(res, status, { errors });
  const text = await readBody(req, kind.maxLength, () => refuse(413, ['too big']));
  if (text === null) return;
  let content;
  try {
    content = JSON.parse(text);
  } catch {
    return refuse(400, ['not JSON']);
  }
  const errors = kind.findErrors(content);
  if (errors.length) return refuse(400, errors.slice(0, MAX_ERRORS));
  if (kind.tidy) content = kind.tidy(content);
  const backup = writeWithBackup(kind.name, kind.format(content));
  kind.apply(content, channels);
  console.log(`editor: saved shared/maps/${kind.name}.json${kind.describe(content)}; backup ${backup}`);
  sendJson(res, 200, { ok: true, backup });
}

function writeWithBackup(name, text) {
  const file = path.join(MAPS_FOLDER, `${name}.json`);
  // to the millisecond: two quick saves keep both copies
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
  const backup = `${name}-${stamp}.json`;
  fs.mkdirSync(BACKUPS_FOLDER, { recursive: true });
  fs.copyFileSync(file, path.join(BACKUPS_FOLDER, backup));
  fs.writeFileSync(file, text);
  return backup;
}

// Only the note and the pools, with each pool's affixes in the game's own order.
function tidyAffixes({ note, pools }) {
  const inOrder = type => Object.keys(AFFIXES).filter(key => pools[type].includes(key));
  return {
    ...(typeof note === 'string' && { note }),
    pools: Object.fromEntries(AFFIX_TYPES.map(type => [type, inOrder(type)])),
  };
}
