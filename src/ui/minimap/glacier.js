// What changes in Frostfang Glacier on the minimap: the ice walls while they stand, and the braziers.
import { GLACIER } from '../../../shared/dungeon.js';
import { drawDot, PIXELS_PER_METRE } from './shapes.js';

const LIT = { radius: 8, fill: '#ff8a2a', edge: '#ffe0a0' };
const UNLIT = { radius: 7, fill: '#3a3634', edge: '#c8a25a' };
const HALL_BRAZIER = { ...LIT, radius: 7 }; // these always burn

export function drawIceWalls(context, { walls }) {
  context.lineCap = 'round';
  for (const { open, gate } of walls) {
    if (open) continue;
    for (const segment of gate.segs) {
      strokeSegment(context, segment, '#0c2230', 9);
      strokeSegment(context, segment, '#bfe6ff', 6);
    }
  }
}

function strokeSegment(context, { x1, z1, x2, z2 }, colour, width) {
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x1 * PIXELS_PER_METRE, z1 * PIXELS_PER_METRE);
  context.lineTo(x2 * PIXELS_PER_METRE, z2 * PIXELS_PER_METRE);
  context.stroke();
}

export function drawBraziers(context, { braziers }) {
  braziers.forEach(({ lit }, index) => drawDot(context, GLACIER.braziers[index], lit ? LIT : UNLIT));
  for (const place of GLACIER.hallBraziers) drawDot(context, place, HALL_BRAZIER);
}
