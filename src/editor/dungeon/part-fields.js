// The panel's fields about one selected part of a dungeon.
import { createInput, createNumber, createRow, createSelect, createTypeSelect } from '../panels/fields.js';
import { MARKERS, NAMES } from './lists.js';

const createPlace = (key, value) => createNumber(key, value, 'step="0.5"');
const createRadius = (radius, least) => createRow('radius', createNumber('r', radius, `step="0.5" min="${least}"`));
const createNote = text => `<div class="note">${text}</div>`;
const createXZ = ({ x, z }) => createRow('x', createPlace('x', x)) + createRow('z', createPlace('z', z));

const createCornersNote = ({ pts }) =>
  createNote(`${pts.length} points: drag a square to move it, a + to add one.`);

const FIELDS = {
  rooms: ({ item }) =>
    createRow('id', createInput('id', item.id)) + createXZ(item) + createRadius(item.r, 1) + createArenaRow(item),
  tunnels: ({ item }) => createEnds(item) + createWidth(item),
  bridges: ({ item }) => createEnds(item) + createWidth(item),
  gateWalls: ({ item, gate }) => createEnds(item) + createNote(`${gate.name}: opens by ${gate.opens} (code).`),
  polys: part =>
    createCornerFields(part) ??
    createRow('id', createInput('id', part.item.id)) +
      createRow('name', createInput('name', part.item.name || '')) +
      createCornersNote(part.item),
  holes: part => {
    const { item } = part;
    if (!item.pts) return createXZ(item) + createRadius(item.r, 0.5);
    return createCornerFields(part) ?? createCornersNote(item);
  },
  packs: createPackFields,
  chests: ({ item }, { known }) =>
    createRow('kind', createTypeSelect('kind', known.chests, item.kind || 'iron')) + createXZ(item),
  braziers: ({ item }) => createXZ(item),
  hallBraziers: ({ item }) => createXZ(item),
  minis: ({ item }, { creatures }) => {
    const name = creatures[item.kind]?.name || item.kind;
    return createXZ(item) + createNote(`${name}: how the guardian fights is code. Her pillars move with her.`);
  },
  markers: ({ item, marker }) =>
    createXZ(item) +
    (marker === 'boss' ? createNote("Set the boss's kind on the dungeon (click empty ground).") : ''),
};

export const createPartFields = (part, editor) => createTitle(part) + FIELDS[part.list](part, editor);

function createTitle({ list, item, point, marker }) {
  const name = marker ? MARKERS[marker].name : NAMES[list];
  const which = point != null && list !== 'packs' ? `: point ${point + 1}` : '';
  return `<div class="ttl">${name}${which}${item.id ? `: ${item.id}` : ''}</div>`;
}

function createArenaRow({ arena }) {
  const box = `<input type="checkbox" data-k="arena" ${arena ? 'checked' : ''}>`;
  return createRow('boss arena', `<label class="chk">${box} no clutter, no chests or Rift Stones</label>`);
}

const createEnds = ({ x1, z1, x2, z2 }) =>
  createRow('from', `<span>${createPlace('x1', x1)} ${createPlace('z1', z1)}</span>`) +
  createRow('to', `<span>${createPlace('x2', x2)} ${createPlace('z2', z2)}</span>`);

const createWidth = ({ w }) => createRow('width', createNumber('w', w, 'step="0.2" min="1"'));

function createCornerFields({ item, point }) {
  if (point == null) return null;
  const [x, z] = item.pts[point];
  return createRow('x', createPlace('px', x)) + createRow('z', createPlace('pz', z));
}

function createPackFields({ item, point }, { known, creatures }) {
  const { kind, pack, pts, up = 0 } = item;
  const kinds = known.kinds.map(type => [type, creatures[type]?.name || type]);
  const levels = createNumber('up', up, 'step="1" min="0" max="5"');
  const thisOne = point == null ? '' : ` · this one: ${pts[point].join(', ')}`;
  const wholeButton = point == null ? '' : '<button data-a="whole">Whole pack</button>';
  return [
    createRow('creature', createSelect('kind', kinds, kind)),
    createRow('pack', createInput('pack', pack)),
    createRow('levels', `<span>${levels} above the player</span>`),
    `<div class="inside">${pts.length} creature${pts.length === 1 ? '' : 's'}${thisOne}</div>`,
    `<div class="btns"><button data-a="addc">Add one</button>${wholeButton}</div>`,
  ].join('');
}

const setNumber = key => (part, value) => {
  part.item[key] = Number(value);
};

// Puts a value typed there into the part. The rest are text, and taken as they are.
const SETTERS = {
  ...Object.fromEntries(['x', 'z', 'r', 'w', 'x1', 'z1', 'x2', 'z2'].map(key => [key, setNumber(key)])),
  px({ item, point }, value) {
    item.pts[point] = [Number(value), item.pts[point][1]];
  },
  pz({ item, point }, value) {
    item.pts[point] = [item.pts[point][0], Number(value)];
  },
  arena({ item }, isArena) {
    if (isArena) item.arena = true;
    else delete item.arena;
  },
  up({ item }, value) {
    if (Number(value) > 0) item.up = Math.round(Number(value));
    else delete item.up;
  },
};

export function setPartField(part, key, value) {
  if (SETTERS[key]) SETTERS[key](part, value);
  else part.item[key] = value;
}
