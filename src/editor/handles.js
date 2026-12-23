// The handles on what is selected, for both maps. Each is { kind, list, item, index, at }: `at` is [left, top] on the
// canvas, and `kind` is 'rim', 'point', 'add' (a + that adds a point at `index`) or 'end' (of a line).
import { fillDot } from './brush.js';

const REACH = 7; // pixels
const LIGHT = '#ffe7a0';
const DARK = '#2a1f12';

export const findHandle = (handles, left, top) =>
  handles.find(({ at }) => Math.hypot(at[0] - left, at[1] - top) <= REACH);

export function drawHandles(context, handles, selection, rimColour) {
  for (const { kind, item, index, at } of handles) {
    context.lineWidth = 1.5;
    if (kind === 'rim') {
      context.strokeStyle = '#000';
      fillDot(context, at, 5, rimColour);
      context.stroke();
    } else if (kind === 'add') {
      drawPlus(context, at);
    } else {
      const isPicked =
        kind === 'point' && selection.some(selected => selected.item === item && selected.point === index);
      drawSquare(context, at, isPicked);
    }
  }
}

function drawSquare(context, [left, top], isPicked) {
  context.fillStyle = isPicked ? LIGHT : DARK;
  context.strokeStyle = LIGHT;
  context.fillRect(left - 5, top - 5, 10, 10);
  context.strokeRect(left - 5, top - 5, 10, 10);
}

function drawPlus(context, [left, top]) {
  context.strokeStyle = '#ecd49a';
  fillDot(context, [left, top], 5, '#0a0806cc');
  context.stroke();
  context.beginPath();
  context.moveTo(left - 3, top);
  context.lineTo(left + 3, top);
  context.moveTo(left, top - 3);
  context.lineTo(left, top + 3);
  context.stroke();
}
