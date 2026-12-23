// The panel about the dungeon itself, shown while nothing in it is selected.
import { clamp } from '../values.js';
import { createInput, createNumber, createRow, createSelect, createTypeSelect } from '../panels/fields.js';
import { countCreatures, isOwnDungeon } from './lists.js';

const THEMES = ['cave', 'ice'];
const HIGHEST_LEVEL = 60;

export function createDungeonFields(dungeon, { known, creatures }) {
  const { name, key, theme, minLevel, boss, mouth } = dungeon;
  const bosses = known.bosses.map(kind => [kind, creatures[kind]?.name || kind]);
  const up = createNumber('bossUp', boss.up || 0, 'step="1" min="0" max="5"');
  const door = `x ${mouth.x}, z ${mouth.z} <button data-a="door">Pick on the main map</button>`;
  return [
    `<div class="ttl">${name}</div>`,
    createRow('name', createInput('name', name)),
    createRow('key', isOwnDungeon(dungeon) ? `<span>${key}</span>` : createInput('key', key)),
    createRow('theme', createTypeSelect('theme', THEMES, theme)),
    createRow('min level', createNumber('minLevel', minLevel, `step="1" min="1" max="${HIGHEST_LEVEL}"`)),
    createRow('boss', createSelect('bossKind', bosses, boss.kind)),
    createRow('boss levels', `<span>${up} above the player</span>`),
    createRow('door', `<span>${door}</span>`),
    createSummary(dungeon),
    isOwnDungeon(dungeon) ? '' : '<div class="btns"><button data-a="deldg">Delete this dungeon</button></div>',
  ].join('');
}

function createSummary(dungeon) {
  const { rooms, tunnels, polys, holes, bridges, packs, chests, rule } = dungeon;
  const count = (list, name) => list?.length && `${list.length} ${name}`;
  const shapes = [
    `${rooms.length} rooms`,
    `${tunnels.length} tunnels`,
    count(polys, 'areas'),
    count(holes, 'holes'),
    count(bridges, 'bridges'),
  ];
  const howWon =
    rule === 'gates'
      ? "Won by its objectives (code): the braziers melt the Ice Wall, the guardians' runes open the Seal."
      : 'Kill every creature and the boss rises in his room.';
  return `<div class="inside">${shapes.filter(Boolean).join(', ')} · <b>${countCreatures(dungeon)}</b> creatures
    in ${packs.length} packs · ${count(chests, 'chest spots') || 'chests: a few rooms at random each run'}
    <div class="note">${howWon} Its look follows the theme; the Hollow Deep's and the glacier's named places (shrine,
      mine, lake, falls...) are furnished where a room has that id.</div></div>`;
}

// Puts a value typed there into the dungeon.
export const DUNGEON_SETTERS = {
  name(dungeon, value) {
    dungeon.name = value;
  },
  // One that another dungeon has is not taken.
  key(dungeon, value, dungeons) {
    const key = value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (key) dungeons.renameCurrent(key);
  },
  theme(dungeon, value) {
    dungeon.theme = value;
    if (value === 'ice') dungeon.outdoor = true;
    else delete dungeon.outdoor;
  },
  minLevel(dungeon, value) {
    dungeon.minLevel = clamp(Math.round(Number(value)), 1, HIGHEST_LEVEL);
  },
  bossKind(dungeon, value) {
    dungeon.boss.kind = value;
  },
  bossUp(dungeon, value) {
    dungeon.boss.up = Math.max(0, Math.round(Number(value)));
  },
};
