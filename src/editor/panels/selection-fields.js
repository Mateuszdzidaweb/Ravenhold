// The fields of what is selected, for each kind of item.
import { REGION_KINDS } from '../../../shared/maps/region-kinds.js';
import { getPlace, isInRegion } from '../town/items.js';
import { isRoad, ROADS } from '../town/lists.js';
import { createInput, createLevels, createNumber, createRow, createSelect, createTypeSelect } from './fields.js';

const LEVELS_APART = 2; // how far the creatures' levels may stray from their region's before it is mentioned

const POINTS_HELP =
  'drag a square to move it, a + to add one; click a square and press Delete to remove it';
const REGION_HELP =
  'The world map shows the name and levels; quests point at the region nearest their creatures. ' +
  "The map's painted ground for the starting regions (fields, hills, ridge, glade, warcamp, den, meadow, hollow, " +
  'wolfwood) goes by id.';
const LIGHT_HELP = 'casts light <small>(a real light: costly, see the counter)</small>';

const ITEM_FIELDS = {
  props: createPropFields,
  decor: createDecorFields,
  chestSpots: (chest, { known }) => createRow('kind', createTypeSelect('kind', known.chests, chest.kind)),
  buildings: ({ w, d }) => createRow('size', `<span>${w} × ${d} m (baked)</span>`),
  enemySpawns: () => '',
};

export function createFields(editor) {
  const { selection } = editor;
  const areCreatures = selection.every(({ list }) => list === 'enemySpawns');
  const creatureFields = areCreatures ? createCreatureFields(editor) : '';
  if (selection.length > 1) return creatureFields;
  const [{ list, item, point }] = selection;
  if (point != null) return createPointFields(item.pts[point]);
  if (isRoad(list)) return createRoadFields(list, item);
  if (list === 'regions') return createRegionFields(item, editor);
  const { x, z } = getPlace(list, item);
  return createPlace(x, z, 0.1) + ITEM_FIELDS[list](item, editor) + creatureFields;
}

const createPlace = (x, z, step) =>
  createRow('x', createNumber('x', x, `step="${step}"`)) + createRow('z', createNumber('z', z, `step="${step}"`));

const createPointFields = ([x, z]) =>
  createRow('x', createNumber('px', x, 'step="0.1"')) + createRow('z', createNumber('pz', z, 'step="0.1"'));

function createRoadFields(list, road) {
  const kinds = Object.entries(ROADS).map(([id, { name }]) => [id, name]);
  return [
    createRow('kind', createSelect('roadkind', kinds, list)),
    createRow('width (m)', createNumber('w', road.w, 'step="0.2" min="0.5" max="30"')),
    list === 'streets' ? createRow('id', createInput('id', road.id)) : '',
    createRow('points', `<span>${road.pts.length} · ${POINTS_HELP}</span>`),
  ].join('');
}

function createRegionFields(region, editor) {
  return [
    createRow('name', createInput('name', region.name)),
    createRow('id', createInput('id', region.id)),
    createRow('creatures', createSelect('kind', Object.entries(REGION_KINDS), region.kind)),
    createLevels(...region.lvl),
    createPlace(region.x, region.z, 0.5),
    createRow('radius', createNumber('r', region.r, 'step="0.5" min="2"')),
    describeInside(region, editor),
  ].join('');
}

// How many creatures live in the region, of which kinds and levels.
function describeInside(region, { map, creatures }) {
  const inside = map.enemySpawns.filter(spawn => isInRegion(region, spawn));
  const counts = new Map();
  for (const { kind } of inside) {
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const kinds = [...counts]
    .sort((first, second) => second[1] - first[1])
    .map(([kind, count]) => `${creatures[kind]?.name || kind} ${count}`);
  const lowest = Math.min(...inside.map(spawn => spawn.lvl[0]));
  const highest = Math.max(...inside.map(spawn => spawn.lvl[1]));
  const summary = inside.length ? `, levels ${lowest}–${highest}: ${kinds.join(', ')}` : '';
  const [from, to] = region.lvl;
  const isOff = inside.length > 0 && (lowest < from - LEVELS_APART || highest > to + LEVELS_APART);
  const levelsNote = isOff
    ? `<div class="note">The region says ${from}–${to}; its creatures are ${lowest}–${highest}.</div>`
    : '';
  const spawns = `<b>${inside.length}</b> creature spawn${inside.length === 1 ? '' : 's'} inside`;
  return `<div class="inside">${spawns}${summary}${levelsNote}<div class="note">${REGION_HELP}</div></div>`;
}

function createPropFields(prop, { known }) {
  const light = `<input type="checkbox" data-k="light" ${prop.light ? 'checked' : ''}>`;
  const size =
    prop.shape === 'c'
      ? createRow('radius', createNumber('r', prop.r, 'step="0.05" min="0.1"'))
      : createRow('width', createNumber('w', prop.w, 'step="0.1" min="0.1"')) +
        createRow('depth', createNumber('d', prop.d, 'step="0.1" min="0.1"'));
  return [
    createRow('type', createTypeSelect('type', known.props, prop.type)),
    prop.type === 'lamp' ? createRow('light', `<label class="chk">${light} ${LIGHT_HELP}</label>`) : '',
    size,
  ].join('');
}

function createDecorFields(decoration, { known }) {
  const degrees = Math.round(((decoration.rot || 0) * 180) / Math.PI);
  return [
    createRow('type', createTypeSelect('type', known.decor, decoration.type)),
    createRow('rotation°', createNumber('rotd', degrees, 'step="15"')),
    createRow('size', createNumber('s', decoration.s ?? 1, 'step="0.1" min="0.3" max="3"')),
  ].join('');
}

// For one creature or many: a field is empty where they differ.
function createCreatureFields({ selection, known, creatures }) {
  const [{ item: first }] = selection;
  const isShared = key => selection.every(({ item }) => JSON.stringify(item[key]) === JSON.stringify(first[key]));
  const kinds = known.kinds.map(kind => [kind, creatures[kind].name]);
  if (!isShared('kind')) kinds.unshift(['(mixed)', '(mixed)']);
  const [lowest, highest] = isShared('lvl') ? first.lvl : ['', ''];
  return [
    createRow('creature', createSelect('kind', kinds, isShared('kind') ? first.kind : '(mixed)')),
    createLevels(lowest, highest),
    createRow('pack', createInput('pack', isShared('pack') ? first.pack : '')),
  ].join('');
}
