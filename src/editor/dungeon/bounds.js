// A dungeon's bounds: how much ground the game builds for it. They grow to hold every shape, and never shrink.
const MARGIN = 14; // metres of rock round the shapes

export function growBounds(dungeon) {
  const { rooms, tunnels, bridges = [], polys = [], bounds = {} } = dungeon;
  const edges = [
    ...rooms.map(({ x, z, r }) => [x, z, r]),
    ...[...tunnels, ...bridges].flatMap(({ x1, z1, x2, z2, w }) => [
      [x1, z1, w / 2],
      [x2, z2, w / 2],
    ]),
    ...polys.flatMap(({ pts }) => pts.map(([x, z]) => [x, z, 0])),
  ];
  if (!edges.length) return;
  const lowest = index => Math.min(...edges.map(edge => edge[index] - edge[2])) - MARGIN;
  const highest = index => Math.max(...edges.map(edge => edge[index] + edge[2])) + MARGIN;
  dungeon.bounds = {
    minX: Math.floor(Math.min(bounds.minX ?? Infinity, lowest(0))),
    maxX: Math.ceil(Math.max(bounds.maxX ?? -Infinity, highest(0))),
    minZ: Math.floor(Math.min(bounds.minZ ?? Infinity, lowest(1))),
    maxZ: Math.ceil(Math.max(bounds.maxZ ?? -Infinity, highest(1))),
  };
}
