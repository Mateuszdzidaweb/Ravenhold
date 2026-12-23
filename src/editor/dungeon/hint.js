// The line over the map while something is being placed in a dungeon.
import { MARKERS, SHAPES } from './lists.js';

export function getDungeonHint({ dungeons: { placing, placer }, creatures }) {
  if (!placing) return '';
  const { group, type, points } = placing;
  if (points) return getDrawingHint(SHAPES[type], points);
  switch (group) {
    case 'pack':
      return `Placing a pack of ${placer.newPack.size} ${creatures[type].name}: click the map.`;
    case 'marker':
      return `Click where ${MARKERS[type].name.toLowerCase()} goes.`;
    default: {
      const what = group === 'chest' ? `${type} chest spot` : SHAPES[type].name.toLowerCase();
      return `Placing a ${what}: click the map. Esc to stop.`;
    }
  }
}

function getDrawingHint({ name, width }, points) {
  if (width) return `${name}: click where it starts, then where it ends.`;
  return `${name}: click its points (${points.length} so far), then Enter or double-click. Esc stops.`;
}
