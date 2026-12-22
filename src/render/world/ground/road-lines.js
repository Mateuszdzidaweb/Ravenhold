// The lines the dirt roads are drawn along. In Dark fantasy they wander in long, gentle curves, while the roads' data
// stays straight; the wheel ruts, the grass between them and the loose stones all follow the same line.
import { roadSegs } from '../../../../shared/roads.js';
import { toMaskX, toMaskZ } from './ground-area.js';

const OVERLAP = 3; // metres a line runs past both ends of its road, so that roads join
const STRAIGHT_END = 10; // metres over which a road straightens out towards its ends, to meet the next one

const widthOf = segment => segment.h * 2;

// Wide enough for carts: the others are footpaths.
export const isCartRoad = segment => widthOf(segment) >= 3;

// The narrower cart roads have grass down the middle.
export const isGrassyTrack = segment => isCartRoad(segment) && widthOf(segment) < 4;

// Metres to the side of the straight line, `along` metres from the segment's start.
function wander(segment, along) {
  const { L: length, phase } = segment;
  const taper = Math.min(1, Math.max(0, along / STRAIGHT_END), Math.max(0, (length - along) / STRAIGHT_END));
  const curve =
    Math.sin(along * 0.075 + phase * 0.37) +
    Math.sin(along * 0.19 + phase) * 0.45 +
    Math.sin(along * 0.61 + phase * 1.7) * 0.12;
  return curve * findSway(segment) * taper;
}

function findSway(segment) {
  if (!isCartRoad(segment)) return 0.8;
  return isGrassyTrack(segment) ? 1.35 : 0.9;
}

function placeOnRoad(segment, along, aside = 0) {
  const offset = wander(segment, along) + aside;
  const x = segment.ax + segment.dx * along + segment.nx * offset;
  const z = segment.az + segment.dz * along + segment.nz * offset;
  return [x, z];
}

// Calls `visit(x, z, segment)` every `step` metres down the middle of a road.
export function walkRoad(road, step, visit) {
  for (const segment of roadSegs(road)) {
    for (let along = -OVERLAP; along <= segment.L + OVERLAP; along += step) {
      const [x, z] = placeOnRoad(segment, along);
      visit(x, z, segment);
    }
  }
}

// A line on a mask, `aside` metres from the road's middle.
export function strokeRoadLine(context, segment, aside) {
  context.beginPath();
  for (let along = -OVERLAP; along <= segment.L + OVERLAP; along += 0.5) {
    const [x, z] = placeOnRoad(segment, along, aside);
    if (along > -OVERLAP) context.lineTo(toMaskX(x), toMaskZ(z));
    else context.moveTo(toMaskX(x), toMaskZ(z));
  }
  context.stroke();
}
