// What stands in an ice dungeon: the frozen lake, open water, the crevasse with its bridges, and frosted pines beyond
// the paths. The landmarks of its rooms are in glacier-landmarks.js.
import { inPoly, insideDungeon } from '../../../../../shared/dshape.js';
import { createGlow, fillCircle, fillEllipse, fillShape, strokeLines, traceShape } from '../painter.js';
import { paintLandmarks } from './glacier-landmarks.js';

const MOST_PINES = 420;

export function paintGlacier(painter, dungeon) {
  const { polys = [], holes = [], bridges = [] } = dungeon;
  const lake = polys.find(({ id }) => id === 'lake');
  if (lake) paintFrozenLake(painter, lake);
  for (const hole of holes) {
    if (hole.pts) paintCrevasse(painter, hole);
    else paintOpenWater(painter, hole);
  }
  paintBridges(painter, bridges);
  paintPines(painter, dungeon, holes);
  paintLandmarks(painter, dungeon.rooms);
}

// Paints only inside a shape given by its corners in metres.
function paintInside({ context, toMap }, corners, paint) {
  context.save();
  traceShape(
    context,
    corners.map(([x, z]) => toMap(x, z)),
  );
  context.clip();
  paint();
  context.restore();
}

// Blue ice, darker in the middle, with white cracks.
function paintFrozenLake(painter, lake) {
  const { context, width, height, metre, toMap } = painter;
  paintInside(painter, lake.pts, () => {
    context.fillStyle = createGlow(context, toMap(lake.x, lake.z), lake.r * 1.4 * metre, [
      [0, '#3a6c86'],
      [0.7, '#5e92ac'],
      [1, '#a8cadb'],
    ]);
    context.fillRect(0, 0, width, height);
    for (let index = 0; index < 40; index++) {
      strokeLines(context, { colour: 'rgba(235,248,255,0.55)', width: 1.6 }, [pickCrack(painter, lake)]);
    }
  });
}

function pickCrack({ metre, toMap, randomBetween }, lake) {
  const startX = lake.x + randomBetween(-30, 30);
  let [x, y] = toMap(startX, lake.z + randomBetween(-18, 18));
  let heading = randomBetween(0, 6.28);
  const points = [[x, y]];
  for (let step = 0; step < 5; step++) {
    heading += randomBetween(-0.6, 0.6);
    x += Math.cos(heading) * randomBetween(metre * 1.5, metre * 4);
    y += Math.sin(heading) * randomBetween(metre * 1.5, metre * 4);
    points.push([x, y]);
  }
  return points;
}

function paintCrevasse(painter, { pts: corners }) {
  const { context, width, height, metre, toMap } = painter;
  paintInside(painter, corners, () => {
    context.fillStyle = '#04090e';
    context.fillRect(0, 0, width, height);
  });
  context.strokeStyle = '#5c7488';
  context.lineWidth = metre * 0.5;
  traceShape(
    context,
    corners.map(([x, z]) => toMap(x, z)),
  );
  context.stroke();
}

function paintOpenWater({ context, metre, toMap }, { x, z, r: radius }) {
  const middle = toMap(x, z);
  const water = createGlow(context, middle, radius * metre, [
    [0, '#0c2a38'],
    [0.85, '#1e5468'],
    [1, '#e8f4fa'],
  ]);
  fillCircle(context, water, ...middle, radius * metre);
}

// Spans of rock with snow down the middle.
function paintBridges({ context, metre, toMap }, bridges) {
  context.lineCap = 'butt';
  for (const { x1, z1, x2, z2, w: width } of bridges) {
    const span = [toMap(x1, z1), toMap(x2, z2)];
    strokeLines(context, { colour: '#3e4652', width: (width + 0.6) * metre }, [span]);
    strokeLines(context, { colour: '#dfe8ef', width: width * 0.7 * metre }, [span]);
  }
}

function paintPines(painter, dungeon, holes) {
  const { bounds, toMap, randomBetween } = painter;
  const pines = [];
  for (let tries = 0; tries < 2600 && pines.length <= MOST_PINES; tries++) {
    const x = randomBetween(bounds.minX, bounds.maxX);
    const z = randomBetween(bounds.minZ, bounds.maxZ);
    const isByPath = insideDungeon(dungeon, x, z, -2.2);
    const isTooFar = !insideDungeon(dungeon, x, z, -14);
    if (isByPath || isTooFar || holes.some(hole => hole.pts && inPoly(hole.pts, x, z))) continue;
    pines.push({ x, z, scale: randomBetween(1.1, 1.9) });
  }
  pines.sort((first, second) => first.z - second.z);
  for (const { x, z, scale } of pines) {
    paintFrostedPine(painter, ...toMap(x, z), scale);
  }
}

// A dark spire with white rime on it.
function paintFrostedPine({ context, metre }, x, y, scale) {
  const height = metre * 2.6 * scale;
  const width = metre * 0.9 * scale;
  fillEllipse(context, 'rgba(0,0,0,0.35)', [x + width * 0.5, y + width * 0.15], [width * 0.9, width * 0.35]);
  fillShape(context, '#1c2a34', [
    [x, y - height],
    [x + width, y],
    [x - width, y],
  ]);
  for (let tier = 1; tier <= 3; tier++) {
    const tierY = y - height + (height * tier) / 3.6;
    const reach = (width * tier) / 3.6;
    strokeLines(context, { colour: 'rgba(220,236,246,0.85)', width: 2 }, [
      [
        [x - reach, tierY],
        [x, tierY - height * 0.08],
        [x + reach, tierY],
      ],
    ]);
  }
}
