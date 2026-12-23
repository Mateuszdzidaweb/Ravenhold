// What the minimap's parts share: its looks by theme, its scale, and simple shapes. Sizes are in the canvas's pixels.
import { THEME } from '../../theme.js';

export const IS_PAINTED = THEME.id === 'dark'; // it shows the world map's pictures; the other themes, a plain map
export const IS_ROUND = THEME.id === 'classic';
export const PIXELS_PER_METRE = 6;
export const ALL_ROUND = 7; // radians: a little more than a full turn, so no seam shows

// `x` and `z` in the world, in metres.
export function drawDot(context, { x, z }, { radius, fill, edge }) {
  drawDisc(context, x * PIXELS_PER_METRE, z * PIXELS_PER_METRE, { radius, fill, edge, edgeWidth: 2 });
}

export function drawDisc(context, left, top, { radius, fill, edge, edgeWidth }) {
  context.beginPath();
  context.arc(left, top, radius, 0, ALL_ROUND);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (edge) {
    context.strokeStyle = edge;
    context.lineWidth = edgeWidth;
    context.stroke();
  }
}

// A square standing on its corner, round the context's origin.
export function drawDiamond(context, { half, fill, edge, edgeWidth, isFilledFirst = false }) {
  const size = half * 2;
  context.rotate(Math.PI / 4);
  context.fillStyle = fill;
  context.strokeStyle = edge;
  context.lineWidth = edgeWidth;
  if (isFilledFirst) context.fillRect(-half, -half, size, size);
  context.strokeRect(-half, -half, size, size);
  if (!isFilledFirst) context.fillRect(-half, -half, size, size);
}

// `corners`: [x, y] each.
export function drawPolygon(context, corners, { fill, edge, edgeWidth }) {
  context.beginPath();
  for (const [x, y] of corners) context.lineTo(x, y);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = edgeWidth;
  context.stroke();
}
