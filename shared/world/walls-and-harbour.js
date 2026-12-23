// The town's walls and towers, and the harbour's edge.
export const WALLS = [
  { x1: -34, z1: -34, x2: 34, z2: -34 }, // north
  { x1: -34, z1: 34, x2: 34, z2: 34 }, // south
  { x1: 34, z1: -34, x2: 34, z2: -4 }, // east, north of the gate
  { x1: 34, z1: 4, x2: 34, z2: 34 }, // east, south of the gate
];

export const WALL_THICK = 1.4;
export const WALL_HEIGHT = 4.2;

export const TOWERS = [
  { x: 34, z: -34, r: 2.6 },
  { x: 34, z: 34, r: 2.6 },
  // beside the gate
  { x: 34, z: -5.2, r: 2.2 },
  { x: 34, z: 5.2, r: 2.2 },
  // at the quay's ends, where they close the shore past the walls
  { x: -35, z: -34, r: 2.2 },
  { x: -35, z: 34, r: 2.2 },
];

export const QUAY_X = -36; // the sea is west of it
export const PIER = { minX: -46, maxX: -36, minZ: 6, maxZ: 9 };
