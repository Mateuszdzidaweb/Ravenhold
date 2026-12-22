// What the world's build shares with the world map (src/ui/world-map/pictures/town/), so the map shows the ground as it was built.

// Bare trodden earth round the farm's buildings, the woodcutter's camp and the watch post:
// [x, z, radius x, radius z, strength]
export const TRODDEN = [
  [82, 60.5, 13, 5, 0.85],
  [97, 56, 5, 4.5, 0.8],
  [58.5, -39.5, 6.5, 5, 0.85],
  [82, -4.5, 4, 3, 0.7],
  [102, 66, 4, 3, 0.7],
  [2.5, -69, 5, 3.5, 0.75],
  [116.5, -87.5, 7.5, 5, 0.8],
  [123, -84, 4, 4, 0.5],
];

// Filled as the world is built.
export const MAP_MARKS = {
  trees: [], // [x, z, species, scale]
  bushes: [], // [x, z, scale]
  groves: [], // the ancient trees: [x, z, scale]
  stones: [], // [x, z, kind, scale]
  coast: [], // the harbour's rocks: [x, z, radius]
};

// The map editor builds the world more than once.
export function clearMapMarks() {
  for (const marks of Object.values(MAP_MARKS)) {
    marks.length = 0;
  }
}
