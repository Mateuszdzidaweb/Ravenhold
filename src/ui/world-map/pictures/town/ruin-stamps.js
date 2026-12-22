// The ruins for the town's picture: the shrine, the graveyard, the burned hamlet and the battlefield, to their size and
// turn. All but the painted pillar are drawn round 0, 0.
import { fillCircle, strokeLines } from '../painter.js';

const STONE = '#a8a294';
const STONE_SIDE = '#5e5a50';

// [x, y, radius] in metres
const CAIRN = [
  [0, 0, 0.55],
  [-0.35, 0.3, 0.4],
  [0.4, 0.25, 0.35],
];

const DRAWINGS = {
  grave: drawGrave,
  tomb: drawTomb,
  wall: drawWall,
  fallen: drawWall,
  altar: drawWall,
  tower: drawRound,
  well: drawRound,
  millstone: drawRound,
  wheel: drawRound,
  charred: drawCottage,
  spears: drawPole,
  banner: drawBanner,
};

export function stampRuin(painter, x, y, ruin) {
  const { context, metre, ink } = painter;
  if (ink && ruin.kind === 'pillar') {
    ink.stamp('pillar', x, y, metre * 3, metre * 3.4, 0.76);
    return;
  }
  const draw = DRAWINGS[ruin.kind] ?? drawCairn;
  context.save();
  context.translate(x, y);
  context.rotate(ruin.rot || 0);
  draw(painter, ruin);
  context.restore();
}

function drawSlab({ context, metre }, width, depth, top, side) {
  const [left, back] = [(-width / 2) * metre, (-depth / 2) * metre];
  context.fillStyle = side;
  context.fillRect(left, back + metre * 0.15, width * metre, depth * metre);
  context.fillStyle = top;
  context.fillRect(left, back, width * metre, depth * metre);
}

function drawWall(painter, { w: width = 1, d: depth = 1 }) {
  drawSlab(painter, Math.max(width, 0.6), Math.max(depth, 0.6), STONE, STONE_SIDE);
}

// A headstone with a cross, larger than life so that it shows on the map, and its mound.
function drawGrave({ context, metre }) {
  context.fillStyle = 'rgba(0,0,0,0.35)';
  context.fillRect(-metre * 0.5, metre * 0.1, metre * 1.2, metre * 1.6);
  context.fillStyle = '#4a3a26';
  context.fillRect(-metre * 0.4, metre * 0.1, metre * 0.8, metre * 1.5);
  context.fillStyle = '#b4ae9e';
  context.beginPath();
  context.moveTo(-metre * 0.55, metre * 0.2);
  context.lineTo(-metre * 0.55, -metre * 0.5);
  context.arc(0, -metre * 0.5, metre * 0.55, Math.PI, 0);
  context.lineTo(metre * 0.55, metre * 0.2);
  context.closePath();
  context.fill();
  strokeLines(context, { colour: STONE_SIDE, width: metre * 0.12 }, [
    [
      [0, -metre * 0.75],
      [0, -metre * 0.05],
    ],
    [
      [-metre * 0.25, -metre * 0.5],
      [metre * 0.25, -metre * 0.5],
    ],
  ]);
}

// With a cross along its roof.
function drawTomb(painter, { w: width, d: depth }) {
  const { context, metre } = painter;
  const side = '#4e4a40';
  drawSlab(painter, width, depth, '#9a9484', side);
  strokeLines(context, { colour: side, width: metre * 0.25 }, [
    [
      [0, -depth * metre * 0.35],
      [0, depth * metre * 0.35],
    ],
    [
      [-width * metre * 0.22, -depth * metre * 0.1],
      [width * metre * 0.22, -depth * metre * 0.1],
    ],
  ]);
}

// The tower, a well, the mill's wheel and its stone.
function drawRound({ context, metre }, { kind, r, w: width = 2 }) {
  const radius = Math.max(r || width / 2, 0.8) * metre;
  fillCircle(context, STONE_SIDE, 0, metre * 0.15, radius);
  fillCircle(context, STONE, 0, 0, radius);
  fillCircle(context, kind === 'well' ? '#1f4a50' : '#3a342a', 0, 0, radius * 0.55);
}

function drawCottage({ context, metre, ink }, { w: width, d: depth }) {
  if (ink) {
    ink.stamp('charred', 0, 0, width * metre * 1.2, depth * metre * 1.2);
    return;
  }
  context.fillStyle = '#1c1610';
  context.fillRect((-width / 2) * metre, (-depth / 2) * metre, width * metre, depth * metre);
}

function drawPole({ context, metre }) {
  strokeLines(context, { colour: '#3a2818', width: metre * 0.18 }, [
    [
      [0, metre * 0.4],
      [0, -metre * 1.8],
    ],
  ]);
}

function drawBanner(painter) {
  const { context, metre } = painter;
  drawPole(painter);
  context.fillStyle = '#8a1e18';
  context.fillRect(metre * 0.05, -metre * 1.8, metre * 0.8, metre * 0.9);
}

// Also for a broken pillar.
function drawCairn({ context, metre }) {
  for (const [x, y, radius] of CAIRN) {
    fillCircle(context, '#8e8a7e', x * metre, y * metre, radius * metre);
  }
}
