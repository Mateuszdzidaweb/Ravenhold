// Draws the outlines of a dungeon's shapes: rooms, tunnels, bridges, areas and holes, and the glacier's gates.
import { strokeRing, traceCircle, write } from '../brush.js';
import { getGateWalls } from './parts.js';

const SELECTED = '#ffe7a0';
const SELECTED_WIDTH = 2.5;
const NAMES_FROM = 2.5; // pixels per metre: closer than this, rooms show their name

export function drawShapes(painter, { rooms, tunnels, bridges = [], polys = [], holes = [] }) {
  rooms.forEach(room => drawRoom(painter, room));
  tunnels.forEach(tunnel => drawLine(painter, tunnel, { colour: '#b49e8066', dash: [] }));
  bridges.forEach(bridge => drawLine(painter, bridge, { colour: '#bfe6ff', dash: [5, 4] }));
  polys.forEach(area => drawOutline(painter, area, '#9ab4e099'));
  holes.forEach(hole => drawOutline(painter, hole, '#e05a4a99'));
}

function drawRoom({ context, toScreen, scale, isSelected }, room) {
  const [left, top] = toScreen(room.x, room.z);
  const radius = room.r * scale;
  const isOn = isSelected(room);
  const colour = room.arena ? '#d8806a' : '#b49e80aa';
  context.lineWidth = isOn ? SELECTED_WIDTH : 1.2;
  strokeRing(context, [left, top], radius, isOn ? SELECTED : colour);
  if (scale <= NAMES_FROM) return;
  const font = `600 ${Math.min(14, 5 + scale)}px Cinzel`;
  write(context, room.name || room.id, [left, top - radius + 14], { colour: isOn ? SELECTED : '#d8c09acc', font });
}

function drawLine({ context, toScreen, isSelected }, line, { colour, dash }) {
  const isOn = isSelected(line);
  context.strokeStyle = isOn ? SELECTED : colour;
  context.lineWidth = isOn ? SELECTED_WIDTH : 1;
  context.setLineDash(dash);
  strokeLine(context, toScreen, line);
  context.setLineDash([]);
}

function strokeLine(context, toScreen, { x1, z1, x2, z2 }) {
  context.beginPath();
  context.moveTo(...toScreen(x1, z1));
  context.lineTo(...toScreen(x2, z2));
  context.stroke();
}

function drawOutline({ context, toScreen, scale, isSelected }, shape, colour) {
  const isOn = isSelected(shape);
  context.strokeStyle = isOn ? SELECTED : colour;
  context.lineWidth = isOn ? SELECTED_WIDTH : 1.2;
  if (shape.pts) tracePolygon(context, shape.pts, toScreen);
  else traceCircle(context, toScreen(shape.x, shape.z), shape.r * scale);
  context.stroke();
}

function tracePolygon(context, points, toScreen) {
  context.beginPath();
  for (const point of points) {
    context.lineTo(...toScreen(...point));
  }
  context.closePath();
}

export function drawGates({ context, toScreen, scale, isSelected }, dungeon) {
  context.lineCap = 'round';
  for (const { item: wall, gate } of getGateWalls(dungeon)) {
    const colour = gate.opens === 'runes' ? '#8cb8ff' : '#bfe6ff';
    context.strokeStyle = isSelected(wall) ? SELECTED : colour;
    context.lineWidth = Math.max(3, gate.w * scale);
    strokeLine(context, toScreen, wall);
  }
  context.lineCap = 'butt';
}
