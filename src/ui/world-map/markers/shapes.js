// The shapes the markers share. Sizes are in CSS pixels, places in the canvas's own.
import { drawIcon } from '../icons.js';

const ALL_ROUND = 7; // radians: a little more than a full turn, so no seam shows

export function traceCircle(context, [x, y], radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, ALL_ROUND);
}

export function fillCircle(context, colour, place, radius) {
  context.fillStyle = colour;
  traceCircle(context, place, radius);
  context.fill();
}

export function strokeCircle(context, colour, place, radius, width) {
  context.strokeStyle = colour;
  context.lineWidth = width;
  traceCircle(context, place, radius);
  context.stroke();
}

// An icon on a dark disc.
export function drawBadge({ context, ratio }, place, { kind, size, radius, back, ...colours }) {
  fillCircle(context, back, place, radius * ratio);
  drawIcon(context, kind, place, { ...colours, size: size * ratio });
}

// A player's name by their marker.
export function drawPersonName({ context, ratio }, name, [x, y], { size, baseline, edge, colour }) {
  context.font = `600 ${size * ratio}px 'Alegreya Sans', sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = baseline;
  context.lineJoin = 'round';
  context.lineWidth = 3.5 * ratio;
  context.strokeStyle = edge;
  context.strokeText(name, x, y);
  context.fillStyle = colour;
  context.fillText(name, x, y);
}
