// The houses, the town walls with their towers, and the pier, on the town's picture. The light is from the top left.
import { BUILDINGS, PIER, TOWERS, WALLS } from '../../../../../shared/world.js';
import { fillCircle, strokeLines, traceCircle } from '../painter.js';
import { toCssColour } from './streets.js';

const WALL_HALF_THICKNESS = 0.9; // metres

export function paintBuildings(painter) {
  const { ink, toMap } = painter;
  for (const building of BUILDINGS) {
    if (ink) ink.building(building, ...toMap(building.cx, building.cz));
    else paintHouse(painter, building);
  }
}

// A shadow, then a gabled roof with its ridge along the longer side.
function paintHouse(painter, building) {
  const { context, metre, toMap } = painter;
  const [left, top] = toMap(building.cx - building.w / 2, building.cz - building.d / 2);
  const roof = { left, top, width: building.w * metre, height: building.d * metre };
  const { width, height } = roof;
  context.fillStyle = 'rgba(0,0,0,0.4)';
  context.fillRect(left + metre * 0.7, top + metre * 0.8, width, height);
  context.fillStyle = toCssColour(building.roof);
  context.fillRect(left, top, width, height);
  if (width >= height) paintWideRoof(painter, roof);
  else paintTallRoof(painter, roof);
  if (building.chimneySmoke) paintSmoke(painter, roof);
}

const LIT_SLOPE = 'rgba(255,230,200,0.18)';
const DARK_SLOPE = 'rgba(0,0,0,0.22)';

function paintWideRoof(painter, { left, top, width, height }) {
  const { context, metre } = painter;
  const ridge = top + height / 2;
  context.fillStyle = LIT_SLOPE;
  context.fillRect(left, top, width, height / 2);
  context.fillStyle = DARK_SLOPE;
  context.fillRect(left, ridge, width, height / 2);
  for (let along = metre * 0.8; along < width; along += metre * 0.8) {
    strokeTiles(painter, [left + along, top], [left + along, top + height]);
  }
  strokeEdges(painter, { left, top, width, height }, [left, ridge], [left + width, ridge]);
}

function paintTallRoof(painter, { left, top, width, height }) {
  const { context, metre } = painter;
  const ridge = left + width / 2;
  context.fillStyle = LIT_SLOPE;
  context.fillRect(left, top, width / 2, height);
  context.fillStyle = DARK_SLOPE;
  context.fillRect(ridge, top, width / 2, height);
  for (let along = metre * 0.8; along < height; along += metre * 0.8) {
    strokeTiles(painter, [left, top + along], [left + width, top + along]);
  }
  strokeEdges(painter, { left, top, width, height }, [ridge, top], [ridge, top + height]);
}

function strokeTiles({ context, metre }, from, to) {
  strokeLines(context, { colour: 'rgba(40,16,8,0.55)', width: metre * 0.12 }, [[from, to]]);
}

function strokeEdges({ context, metre }, { left, top, width, height }, ridgeFrom, ridgeTo) {
  context.strokeStyle = '#2a120a';
  context.lineWidth = metre * 0.25;
  context.strokeRect(left, top, width, height);
  strokeLines(context, { colour: 'rgba(255,220,180,0.5)', width: metre * 0.2 }, [[ridgeFrom, ridgeTo]]);
}

function paintSmoke({ context, metre }, { left, top, width }) {
  for (let puff = 0; puff < 4; puff++) {
    const x = left + width * 0.7 + puff * metre * 0.8;
    fillCircle(context, 'rgba(220,220,215,0.35)', x, top - puff * metre * 1.1, metre * (0.7 + puff * 0.3));
  }
}

// Pale stone with a lit side and battlements.
export function paintWalls(painter) {
  const { context, metre, toMap, ink } = painter;
  for (const wall of WALLS) {
    const [left, top] = toMap(
      Math.min(wall.x1, wall.x2) - WALL_HALF_THICKNESS,
      Math.min(wall.z1, wall.z2) - WALL_HALF_THICKNESS,
    );
    const [right, bottom] = toMap(
      Math.max(wall.x1, wall.x2) + WALL_HALF_THICKNESS,
      Math.max(wall.z1, wall.z2) + WALL_HALF_THICKNESS,
    );
    const width = right - left;
    const height = bottom - top;
    const isWide = width > height;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(left + metre * 0.6, top + metre * 0.7, width, height);
    context.fillStyle = ink?.stone ?? '#b8b0a0';
    context.fillRect(left, top, width, height);
    context.fillStyle = ink ? '#ffe4b344' : '#d8d0c0';
    if (isWide) context.fillRect(left, top, width, height * 0.4);
    else context.fillRect(left, top, width * 0.4, height);
    context.fillStyle = '#6a6458';
    for (let along = 0; along < Math.max(width, height); along += metre * 1.2) {
      if (isWide) context.fillRect(left + along, top, metre * 0.6, metre * 0.45);
      else context.fillRect(left, top + along, metre * 0.45, metre * 0.6);
    }
  }
}

export function paintTowers({ context, metre, toMap, ink }) {
  for (const tower of TOWERS) {
    const [x, y] = toMap(tower.x, tower.z);
    const radius = tower.r * metre * 1.1;
    if (ink) {
      ink.stamp('tower', x, y, radius * 2.9, radius * 2.5, 0.58);
      continue;
    }
    fillCircle(context, 'rgba(0,0,0,0.45)', x + metre * 0.6, y + metre * 0.7, radius);
    fillCircle(context, '#a8a090', x, y, radius);
    fillCircle(context, '#d0c8b8', x - radius * 0.15, y - radius * 0.15, radius * 0.7);
    context.strokeStyle = '#5a5448';
    context.lineWidth = metre * 0.3;
    context.setLineDash([metre * 0.5, metre * 0.5]);
    traceCircle(context, x, y, radius * 0.92);
    context.stroke();
    context.setLineDash([]);
  }
}

export function paintPier({ context, metre, toMap }) {
  const [left, top] = toMap(PIER.minX, PIER.minZ);
  const width = (PIER.maxX - PIER.minX) * metre;
  const height = (PIER.maxZ - PIER.minZ) * metre;
  context.fillStyle = 'rgba(0,0,0,0.4)';
  context.fillRect(left + metre * 0.5, top + metre * 0.6, width, height);
  context.fillStyle = '#8a6a42';
  context.fillRect(left, top, width, height);
  for (let along = 0; along < width; along += metre * 0.55) {
    strokeLines(context, { colour: '#4a3420', width: metre * 0.12 }, [
      [
        [left + along, top],
        [left + along, top + height],
      ],
    ]);
  }
}
