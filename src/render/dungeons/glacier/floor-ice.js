// The floors of ice in the floor's picture: the frozen lake, and the halls with old blue ice and frost runes.
import { R, TAU } from '../../glacier.js';
import { traceArea } from './ground-canvas.js';
import { getIceHalls, getLake } from './places.js';

const RUNES = 16;

// Clear blue ice, darker in the middle, white frost at the shore, cracks.
export function paintLake(ground, dungeon) {
  const lake = getLake(dungeon);
  if (!lake) return;
  const { canvas, context, toPixels, pixelsPerMetre } = ground;
  const [x, y] = toPixels(lake.x, lake.z);
  const gradient = context.createRadialGradient(x, y, 0, x, y, lake.r * 1.5 * pixelsPerMetre);
  gradient.addColorStop(0, '#2e5a70');
  gradient.addColorStop(0.65, '#4c7c92');
  gradient.addColorStop(1, '#9ab8c6');
  context.save();
  traceArea(ground, lake.pts);
  context.clip();
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(235,248,255,0.55)';
  context.lineWidth = 1.4;
  for (let count = 0; count < 70; count++) {
    const from = toPixels(lake.x + R(-30, 30), lake.z + R(-18, 18));
    drawCrack(context, from, { turns: 6, sharpest: 0.6, getLength: () => R(8, 22) });
  }
  context.restore();
}

export function paintIceHalls(ground, dungeon) {
  for (const { room, strength } of getIceHalls(dungeon)) {
    paintHall(ground, room, strength);
  }
}

// Rings of frost runes, and cracks running out from the middle.
function paintHall({ context, toPixels, pixelsPerMetre }, room, strength) {
  const middle = toPixels(room.x, room.z);
  const radius = room.r * pixelsPerMetre;
  paintHallFloor(context, middle, radius * 0.9, strength);
  context.strokeStyle = 'rgba(200,236,255,0.7)';
  context.lineWidth = 2.5;
  for (const share of [0.38, 0.62]) {
    context.beginPath();
    context.arc(...middle, radius * share, 0, TAU);
    context.stroke();
  }
  paintRunes(context, middle, radius * 0.5);
  context.strokeStyle = 'rgba(225,245,255,0.5)';
  context.lineWidth = 1.3;
  for (let count = 0; count < 14; count++) {
    drawCrack(context, middle, { turns: 5, sharpest: 0.5, getLength: () => radius * 0.17 });
  }
}

function paintHallFloor(context, [x, y], radius, strength) {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, '#24506a');
  gradient.addColorStop(0.7, '#3e7290');
  gradient.addColorStop(1, 'rgba(120,160,185,0)');
  context.globalAlpha = strength;
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
  context.globalAlpha = 1;
}

function paintRunes(context, [x, y], radius) {
  context.fillStyle = 'rgba(200,236,255,0.75)';
  for (let index = 0; index < RUNES; index++) {
    const angle = (index / RUNES) * TAU;
    context.save();
    context.translate(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    context.rotate(angle);
    context.fillRect(-1.5, -6, 3, 12);
    context.fillRect(-5, -1.5, 10, 3);
    context.restore();
  }
}

// A line that starts any way and turns a little at each step: at most `sharpest` radians.
function drawCrack(context, [startX, startY], { turns, sharpest, getLength }) {
  let x = startX;
  let y = startY;
  let angle = R(0, TAU);
  context.beginPath();
  context.moveTo(x, y);
  for (let turn = 0; turn < turns; turn++) {
    angle += R(-sharpest, sharpest);
    x += Math.cos(angle) * getLength();
    y += Math.sin(angle) * getLength();
    context.lineTo(x, y);
  }
  context.stroke();
}
