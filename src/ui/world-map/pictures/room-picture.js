// The picture of a room (the tavern, your house, the farmhouse, the Exchange): its floorboards, walls and furniture.
import { FARM_PROPS, HOME_PROPS, MARKET_PROPS, PROPS, STASH, ZONES } from '../../../../shared/world.js';
import { createPainter, fillCircle, traceLine } from './painter.js';

const DARK_WOOD = '#3a2614';
const HEARTH_STONE = '#5a5650';
const BED_BLUE = '#4a5a7a';

// Each piece is [type, x, z, width, depth].
const FURNITURE = { market: MARKET_PROPS, farm: FARM_PROPS, home: HOME_PROPS };

export function paintRoom(canvas, bounds, zone) {
  const painter = createPainter(canvas, bounds);
  const { context, metre } = painter;
  context.fillStyle = '#0d0a07';
  context.fillRect(0, 0, (bounds.maxX - bounds.minX) * metre, (bounds.maxZ - bounds.minZ) * metre);
  paintFloorAndWalls(painter, ZONES[zone].room);
  for (const prop of PROPS.filter(({ zone: propZone }) => propZone === zone)) {
    if (prop.shape === 'r') fillPiece(painter, DARK_WOOD, prop);
    else fillCircle(context, DARK_WOOD, ...painter.toMap(prop.x, prop.z), prop.r * metre);
  }
  if (zone === 'home') fillPiece(painter, '#6a2420', { x: STASH.x, z: STASH.z + 1.5, w: 2.6, d: 1.6 }); // the rug
  for (const [type, x, z, width, depth] of FURNITURE[zone] ?? []) {
    fillPiece(painter, pickColour(type, zone), { x, z, w: width, d: depth });
  }
}

function pickColour(type, zone) {
  if (type === 'hearth') return HEARTH_STONE;
  if (type === 'bed' && zone === 'home') return BED_BLUE;
  return DARK_WOOD;
}

function fillPiece({ context, metre, toMap }, colour, { x, z, w: width, d: depth }) {
  const [left, top] = toMap(x - width / 2, z - depth / 2);
  context.fillStyle = colour;
  context.fillRect(left, top, width * metre, depth * metre);
}

function paintFloorAndWalls({ context, metre, toMap }, room) {
  const [left, top] = toMap(room.minX, room.minZ);
  const width = (room.maxX - room.minX) * metre;
  const height = (room.maxZ - room.minZ) * metre;
  context.fillStyle = '#6a4a2c';
  context.fillRect(left, top, width, height);
  context.strokeStyle = 'rgba(30,18,8,0.5)';
  context.lineWidth = metre * 0.08;
  for (let y = 0; y < height; y += metre * 0.45) {
    traceLine(context, [
      [left, top + y],
      [left + width, top + y],
    ]);
    context.stroke();
  }
  context.strokeStyle = '#d8c8a0';
  context.lineWidth = metre * 0.4;
  context.strokeRect(left, top, width, height);
}
