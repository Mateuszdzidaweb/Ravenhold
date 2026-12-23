// The furniture of the rooms the town map doesn't furnish (the tavern's is in shared/maps/town.json). It is drawn in
// src/render/world/rooms/ and on the maps, and blocks the way. Each [type, x, z, metres wide, metres deep].

export const HOME_PROPS = [
  ['bed', 229.4, -2.6, 1.6, 2.3],
  ['table', 223.6, -0.2, 1.6, 1.0],
  ['hearth', 221.6, -2.4, 0.9, 2.0],
  ['shelf', 223.2, -3.6, 2.0, 0.5],
  ['chair', 223.6, 0.75, 0.5, 0.5],
];

// Your stash, against the back wall of your house.
export const STASH = { id: 'stash', name: 'Stash', kind: 'stash', zone: 'home', x: 226, z: -3.1, r: 0, w: 1.3, d: 0.8 };

export const FARM_PROPS = [
  ['hearth', 242.6, -1.6, 0.9, 2.0],
  ['table', 247.0, -1.0, 2.4, 1.1],
  ['chair', 246.3, 0.05, 0.5, 0.5],
  ['chair', 247.7, 0.05, 0.5, 0.5],
  ['chair', 245.4, -2.4, 0.5, 0.5],
  ['shelf', 249.6, -3.6, 1.4, 0.6],
  ['barrels', 251.2, -3.2, 1.2, 1.2],
  ['sacks', 251.3, 0.6, 1.0, 1.6],
];

export const MARKET_PROPS = [
  ['counter', 268, -1.7, 3.6, 0.7],
  ['hearth', 262.6, -0.8, 0.9, 2.0],
  ['shelf', 265.2, -4.1, 1.4, 0.6],
  ['shelf', 270.8, -4.1, 1.4, 0.6],
  ['barrels', 273.0, -3.4, 1.2, 1.2],
  ['sacks', 273.1, 1.2, 1.0, 1.6],
  ['crates', 263.6, 3.0, 1.3, 1.3],
  ['table', 265.6, 1.4, 1.8, 0.9],
];
