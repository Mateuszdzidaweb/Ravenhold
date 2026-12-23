// The handles of what is selected: a room's or hole's rim, the ends of a line, and an area's corners with a + between
// each two to add one. See ../handles.js for what a handle is.

export function getHandles(selection, toScreen) {
  const shapes = new Map(selection.map(({ list, item }) => [item, list]));
  return [...shapes].flatMap(([item, list]) => {
    if (list === 'rooms' || (list === 'holes' && !item.pts)) return [getRim(list, item, toScreen)];
    if ('x1' in item) return getEnds(list, item, toScreen);
    return list === 'polys' || list === 'holes' ? getCorners(list, item, toScreen) : [];
  });
}

const getRim = (list, item, toScreen) => ({ kind: 'rim', list, item, at: toScreen(item.x + item.r, item.z) });

// `index`: which of the line's places it is, 1 or 2.
const getEnds = (list, item, toScreen) =>
  [1, 2].map(index => ({ kind: 'end', list, item, index, at: toScreen(item[`x${index}`], item[`z${index}`]) }));

function getCorners(list, item, toScreen) {
  const corners = item.pts.map((corner, index) => ({ kind: 'point', list, item, index, at: toScreen(...corner) }));
  const middles = item.pts.map(([x, z], index) => {
    const [nextX, nextZ] = item.pts[(index + 1) % item.pts.length];
    return { kind: 'add', list, item, index: index + 1, at: toScreen((x + nextX) / 2, (z + nextZ) / 2) };
  });
  return [...corners, ...middles];
}
