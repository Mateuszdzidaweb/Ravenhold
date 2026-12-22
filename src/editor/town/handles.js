// The handles of what is selected: a road's points, a + between each two to add one, and a region's rim.
import { isRoad } from './lists.js';

const REACH = 7; // pixels

// Each is { kind: 'rim' | 'point' | 'add', list, item, index, at: [left, top] }.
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

export function findHandle({ selection, toScreen }, left, top) {
  return getHandles(selection, toScreen).find(({ at }) => Math.hypot(at[0] - left, at[1] - top) <= REACH);
}
