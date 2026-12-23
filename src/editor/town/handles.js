// The handles of what is selected: a road's points, a + between each two to add one, and a region's rim.
// See ../handles.js for what a handle is.
import { isRoad } from './lists.js';

export function getHandles(selection, toScreen) {
  const handles = [];
  const roads = new Set();
  for (const { list, item } of selection) {
    if (list === 'regions') {
      handles.push({ kind: 'rim', list, item, at: toScreen(item.x + item.r, item.z) });
    } else if (isRoad(list) && !roads.has(item)) {
      roads.add(item);
      handles.push(...getRoadHandles(list, item, toScreen));
    }
  }
  return handles;
}

function getRoadHandles(list, item, toScreen) {
  const points = item.pts.map((point, index) => ({ kind: 'point', list, item, index, at: toScreen(...point) }));
  const middles = item.pts.slice(1).map(([x, z], index) => {
    const [beforeX, beforeZ] = item.pts[index];
    return { kind: 'add', list, item, index: index + 1, at: toScreen((beforeX + x) / 2, (beforeZ + z) / 2) };
  });
  return [...points, ...middles];
}
