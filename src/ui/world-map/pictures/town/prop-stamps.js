// The camps', the farm's and the roads' things for the town's picture. Each is drawn at x, y on the picture; those with
// a size or a turn of their own get their prop from the map's list too.
import { createGlow, fillCircle, fillEllipse, fillShape, strokeLines } from '../painter.js';

const DARK_WOOD = '#3a2818';
const WOOD = '#8a6a40';
const PLANK_SEAM = '#5a4026';

// [turn, length in metres]
const BONES = [
  [0.3, 0.9],
  [-0.5, 0.7],
  [1.6, 0.6],
];

export function stampTent({ context, metre, ink }, x, y) {
  if (ink) {
    ink.stamp('tent', x, y, metre * 5, metre * 4.3, 0.68);
    return;
  }
  const foot = y + metre * 0.6;
  const ridge = y - metre * 1.3;
  fillEllipse(context, 'rgba(0,0,0,0.3)', [x + metre * 0.4, foot], [metre * 1.5, metre * 0.6]);
  fillShape(context, '#d8c8a0', [
    [x - metre * 1.4, foot],
    [x, ridge],
    [x + metre * 1.4, foot],
  ]);
  fillShape(context, '#a8946c', [
    [x, ridge],
    [x + metre * 1.4, foot],
    [x + metre * 0.2, foot],
  ]);
}

export function stampFire({ context, metre, ink }, x, y) {
  const radius = metre * 2.4;
  const glow = createGlow(context, [x, y], radius, [
    [0, 'rgba(255,190,80,0.95)'],
    [0.35, 'rgba(240,100,30,0.6)'],
    [1, 'rgba(240,100,30,0)'],
  ]);
  fillCircle(context, glow, x, y, radius);
  if (ink) ink.stamp('fire', x, y, metre * 4.5, metre * 4.5, 0.72);
}

// A cart, a barrel, a stack of logs: a small box.
export function stampGoods({ context, metre }, x, y, scale) {
  const half = metre * 0.55 * scale;
  const edge = metre * 0.1;
  context.fillStyle = DARK_WOOD;
  context.fillRect(x - half - edge, y - half - edge, half * 2 + metre * 0.2, half * 2 + metre * 0.2);
  context.fillStyle = WOOD;
  context.fillRect(x - half, y - half, half * 2, half * 2);
}

// Something small that stands: a statue, a signpost, a milestone. `size` is its radius in metres.
export function stampPillar({ context, metre }, x, y, size, colour) {
  const radius = metre * size;
  fillEllipse(context, 'rgba(0,0,0,0.35)', [x + radius * 0.4, y + radius * 0.3], [radius * 1.1, radius * 0.6]);
  fillCircle(context, colour, x, y - radius * 0.3, radius);
}

export function stampDen({ context, metre }, x, y) {
  context.fillStyle = '#5a5246';
  context.beginPath();
  context.ellipse(x, y, metre * 2.2, metre * 1.4, 0, Math.PI, 0);
  context.lineTo(x + metre * 2.2, y + metre * 0.3);
  context.lineTo(x - metre * 2.2, y + metre * 0.3);
  context.fill();
  context.fillStyle = '#14100c';
  context.beginPath();
  context.ellipse(x, y + metre * 0.1, metre * 0.9, metre * 0.75, 0, Math.PI, 0);
  context.fill();
}

export function stampBones({ context, metre }, x, y) {
  context.lineCap = 'round';
  strokeLines(
    context,
    { colour: '#d8d0bc', width: metre * 0.18 },
    BONES.map(([turn, length]) => [
      [x, y],
      [x + Math.cos(turn) * length * metre, y + Math.sin(turn) * length * metre],
    ]),
  );
}

// Posts and rails; a broken one has gaps.
export function stampFence({ context, metre }, x, y, { w: width, d: depth, broken: isBroken }) {
  const isAlongX = width >= depth;
  const half = (Math.max(width, depth) * metre) / 2;
  const [stepX, stepY] = isAlongX ? [1, 0] : [0, 1];
  context.setLineDash(isBroken ? [metre * 0.9, metre * 0.8] : []);
  strokeLines(context, { colour: '#6a4a2a', width: metre * 0.22 }, [
    [
      [x - stepX * half, y - stepY * half],
      [x + stepX * half, y + stepY * half],
    ],
  ]);
  context.setLineDash([]);
  context.fillStyle = DARK_WOOD;
  const post = metre * 0.36;
  for (let along = -half; along <= half + 0.01; along += metre * 2.2) {
    context.fillRect(x + stepX * along - post / 2, y + stepY * along - post / 2, post, post);
  }
}

export function stampScarecrow({ context, metre }, x, y) {
  strokeLines(context, { colour: '#4a3220', width: metre * 0.2 }, [
    [
      [x, y + metre * 0.6],
      [x, y - metre * 1.4],
    ],
    [
      [x - metre * 0.8, y - metre * 0.8],
      [x + metre * 0.8, y - metre * 0.8],
    ],
  ]);
  fillCircle(context, '#c8a860', x, y - metre * 1.4, metre * 0.35);
}

export function stampJetty({ context, metre }, x, y, jetty) {
  const width = jetty.w * metre;
  const height = jetty.d * metre;
  const [left, top] = [x - width / 2, y - height / 2];
  context.fillStyle = DARK_WOOD;
  context.fillRect(left - metre * 0.1, top - metre * 0.1, width + metre * 0.2, height + metre * 0.2);
  context.fillStyle = WOOD;
  context.fillRect(left, top, width, height);
  const isUpright = jetty.d >= jetty.w;
  const seams = [];
  for (let along = 0; along < Math.max(width, height); along += metre * 0.5) {
    const across = [
      [left, top + along],
      [left + width, top + along],
    ];
    const down = [
      [left + along, top],
      [left + along, top + height],
    ];
    seams.push(isUpright ? across : down);
  }
  strokeLines(context, { colour: PLANK_SEAM, width: metre * 0.06 }, seams);
}

export function stampBoat({ context, metre }, x, y, { rot: turn = 0 }) {
  context.save();
  context.translate(x, y);
  context.rotate(-turn);
  fillEllipse(context, DARK_WOOD, [0, 0], [metre * 0.75, metre * 1.8]);
  fillEllipse(context, '#7a5a36', [0, 0], [metre * 0.55, metre * 1.55]);
  context.fillStyle = PLANK_SEAM;
  context.fillRect(-metre * 0.55, -metre * 0.12, metre * 1.1, metre * 0.24);
  context.restore();
}

// Stepping stones.
export function stampFord({ context, metre }, x, y, { d: depth }) {
  for (let index = 0; index < 6; index++) {
    const along = (-depth / 2 + 0.35 + (index * (depth - 0.7)) / 5) * metre;
    const side = index % 2 ? 0.15 : -0.15;
    fillEllipse(context, '#a8a294', [x + side * metre, y + along], [metre * 0.38, metre * 0.28]);
  }
}

// Its deck runs along x, with a parapet on either side.
export function stampBridge({ context, metre }, x, y, bridge) {
  const width = bridge.w * metre;
  const height = (bridge.d - 0.5) * metre;
  const [left, top] = [x - width / 2, y - height / 2];
  context.fillStyle = 'rgba(0,0,0,0.35)';
  context.fillRect(left + metre * 0.2, top + metre * 0.3, width, height + metre * 0.4);
  context.fillStyle = '#9a9484';
  context.fillRect(left, top, width, height);
  context.fillStyle = '#6e6a5e';
  context.fillRect(left, top - metre * 0.3, width, metre * 0.4);
  context.fillRect(left, y + height / 2 - metre * 0.1, width, metre * 0.4);
  const seams = [];
  for (let along = metre * 0.6; along < width; along += metre * 0.6) {
    seams.push([
      [left + along, top],
      [left + along, top + height],
    ]);
  }
  strokeLines(context, { colour: '#7e7a6c', width: metre * 0.05 }, seams);
}
