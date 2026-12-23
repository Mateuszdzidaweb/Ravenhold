// What a dungeon is made of (shared/maps/dungeons.json), and how the editor names and colours it.
export const LAYERS = {
  shape: { name: 'Walkable shape' },
  shapes: { name: 'Rooms & tunnels' },
  packs: { name: 'Creatures' },
  things: { name: 'Chests & markers' },
  objectives: { name: 'Objectives' },
  reach: { name: 'Unreachable ground' },
};

// The one of each that every dungeon has.
export const MARKERS = {
  start: { name: 'The start (where you arrive)', letter: 'S', colour: '#7ad07a' },
  exit: { name: 'The way out', letter: 'E', colour: '#5ab0ff' },
  boss: { name: 'The boss', letter: 'B', colour: '#ff5a4a' },
};

// The shapes that can be drawn. Those with `corners` are drawn with that many clicks, or more if they have no `width`:
// lines have one, in metres.
export const SHAPES = {
  room: { name: 'Room', colour: '#b49e80' },
  tunnel: { name: 'Tunnel', colour: '#b49e80', list: 'tunnels', corners: 2, width: 4.5 },
  area: { name: 'Area (polygon)', colour: '#9ab4e0', list: 'polys', corners: 3 },
  hole: { name: 'Hole', colour: '#e05a4a' },
  chasm: { name: 'Chasm (polygon hole)', colour: '#e05a4a', list: 'holes', corners: 3 },
  bridge: { name: 'Bridge', colour: '#bfe6ff', list: 'bridges', corners: 2, width: 2.6 },
};

// What one thing of each list is called. 'markers' and 'gateWalls' are not lists in the file: see parts.js.
export const NAMES = {
  rooms: 'Room',
  tunnels: 'Tunnel',
  bridges: 'Bridge',
  polys: 'Area',
  holes: 'Hole',
  packs: 'Pack',
  chests: 'Chest spot',
  braziers: 'Brazier',
  hallBraziers: 'Hall brazier',
  minis: 'Guardian',
  gateWalls: 'Gate',
};

export const OBJECTIVES = ['braziers', 'hallBraziers', 'minis'];

// These can be moved, not added or removed: how they work is code.
const FIXED = ['markers', 'gateWalls', ...OBJECTIVES];
export const isFixed = ({ list }) => FIXED.includes(list);

// The game's own dungeons: code knows them by their key.
const OWN_DUNGEONS = ['cave', 'glacier'];
export const isOwnDungeon = ({ key }) => OWN_DUNGEONS.includes(key);

export const countCreatures = ({ packs }) => packs.reduce((sum, { pts }) => sum + pts.length, 0);

// The first of 'room_4', 'room_5'... that isn't taken, counting from how many there are.
export function getFreeName(taken, base) {
  let number = taken.length + 1;
  while (taken.includes(`${base}_${number}`)) number++;
  return `${base}_${number}`;
}

export const getFreePackName = ({ packs }) =>
  getFreeName(
    packs.map(({ pack }) => pack),
    'pack',
  );

export const getFreeId = (items, base) =>
  getFreeName(
    items.map(({ id }) => id),
    base,
  );
