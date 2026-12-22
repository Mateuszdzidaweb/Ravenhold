// The lists a town map is made of (shared/maps/town.json), and how the editor names and colours them.
export const PLACED_LISTS = ['buildings', 'props', 'decor', 'chestSpots', 'enemySpawns']; // things at a spot
export const ALL_LISTS = [...PLACED_LISTS, 'streets', 'dirtPaths', 'regions'];

export const LAYERS = {
  buildings: { name: 'Buildings', colour: '#9a7a52' },
  props: { name: 'Props', colour: '#d8b060' },
  decor: { name: 'Decoration', colour: '#7cae5a' },
  chestSpots: { name: 'Chests', colour: '#f0c040' },
  enemySpawns: { name: 'Creatures', colour: '#e0483a' },
  paths: { name: 'Roads & paths', colour: '#6a5a44' },
  regions: { name: 'Regions', colour: '#6a8ac0' },
  fixed: { name: 'Walls & people', colour: '#a8a8b8' },
  grid: { name: 'Walkable grid', colour: '#c04040' },
};

// Widths are in metres.
export const ROADS = {
  streets: { name: 'Street', width: 6, colour: '#7a6a50' },
  dirtPaths: { name: 'Dirt path', width: 4.4, colour: '#6a5636' },
};

export const CHEST_COLOURS = { iron: '#8a8a96', wood: '#b08040' };

export const isRoad = list => list in ROADS;

export const isInTown = prop => (prop.zone || 'town') === 'town';

export const getChestColour = kind => CHEST_COLOURS[kind] ?? CHEST_COLOURS.wood;
