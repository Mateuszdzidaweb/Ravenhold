// Trees, bushes, logs and rocks for the town's picture. Each is drawn standing at x, y on the picture; with the brushes
// (`painter.ink`) most are painted stamps, else flat shapes.
import { fillCircle, fillCircles, fillEllipse, fillShape, strokeLines } from '../painter.js';

const LEAF_COLOURS = {
  plain: { dark: '#2a4a1c', middle: '#3f6a26', light: '#6a9038' },
  olive: { dark: '#3c4a1a', middle: '#62702a', light: '#8a9640' },
  ancient: { dark: '#163418', middle: '#24502a', light: '#3c7a3e' },
};
const SHADOW = 'rgba(0,0,0,0.3)';
const TRUNK = '#3a2614';

const BERRIES = [
  [-0.3, -0.5],
  [0.35, -0.3],
  [0.05, -0.9],
];

export function stampRock({ context, metre, ink }, x, y, scale) {
  const radius = metre * 0.9 * scale;
  if (ink) {
    ink.stamp('rock', x, y, radius * 3.3, radius * 2.9);
    return;
  }
  fillEllipse(context, '#5e5a50', [x, y], [radius * 1.2, radius * 0.8]);
  fillEllipse(context, '#8e8a7e', [x - radius * 0.3, y - radius * 0.25], [radius * 0.7, radius * 0.45]);
}

// Three tiers of branches, lit from the left.
export function stampConifer({ context, metre, ink }, x, y, scale) {
  const width = metre * 1.25 * scale;
  const height = metre * 3.3 * scale;
  if (ink) {
    ink.stamp('pine', x, y, width * 3.6, height * 1.65, 0.85);
    return;
  }
  fillEllipse(context, SHADOW, [x + width * 0.35, y], [width * 0.95, width * 0.35]);
  context.fillStyle = TRUNK;
  context.fillRect(x - width * 0.1, y - height * 0.18, width * 0.2, height * 0.2);
  for (let tier = 0; tier < 3; tier++) {
    const foot = y - height * (0.15 + tier * 0.27);
    const tip = foot - height * 0.42;
    const reach = width * (1 - tier * 0.24);
    fillShape(context, '#1c3a20', [
      [x - reach, foot],
      [x, tip],
      [x + reach, foot],
    ]);
    fillShape(context, '#2b5228', [
      [x - reach, foot],
      [x, tip],
      [x - reach * 0.1, foot],
    ]);
  }
}

export function stampLeafyTree({ context, metre, ink }, x, y, scale, colours = 'plain') {
  const radius = metre * 1.35 * scale;
  if (ink) {
    ink.stamp('oak', x, y, radius * 3.9, radius * 3.8, 0.83);
    return;
  }
  const { dark, middle, light } = LEAF_COLOURS[colours];
  fillEllipse(context, SHADOW, [x + radius * 0.3, y], [radius * 1.05, radius * 0.4]);
  context.fillStyle = TRUNK;
  context.fillRect(x - radius * 0.12, y - radius * 0.8, radius * 0.24, radius * 0.8);
  fillCircles(context, dark, [
    [x, y - radius * 1.2, radius],
    [x - radius * 0.6, y - radius * 0.9, radius * 0.7],
    [x + radius * 0.65, y - radius * 0.95, radius * 0.7],
  ]);
  fillCircles(context, middle, [
    [x - radius * 0.15, y - radius * 1.35, radius * 0.72],
    [x - radius * 0.6, y - radius * 1.05, radius * 0.45],
  ]);
  fillCircle(context, light, x - radius * 0.35, y - radius * 1.6, radius * 0.32);
}

export function stampDeadTree({ context, metre }, x, y, scale) {
  const height = metre * 2.6 * scale;
  context.lineCap = 'round';
  strokeLines(context, { colour: '#2a1e16', width: metre * 0.32 * scale }, [
    [
      [x, y],
      [x, y - height],
    ],
    [
      [x, y - height * 0.55],
      [x - height * 0.35, y - height * 0.9],
    ],
    [
      [x, y - height * 0.7],
      [x + height * 0.3, y - height * 1.05],
    ],
    [
      [x - height * 0.2, y - height * 0.78],
      [x - height * 0.3, y - height * 1.1],
    ],
  ]);
}

export function stampBush({ context, metre, ink }, x, y, scale, hasBerries = false) {
  const radius = metre * 0.75 * Math.max(0.6, Math.min(1.4, scale));
  if (ink) {
    ink.stamp('shrub', x, y, radius * 3.6);
    return;
  }
  fillEllipse(context, 'rgba(0,0,0,0.25)', [x + radius * 0.3, y + radius * 0.2], [radius, radius * 0.45]);
  fillCircle(context, '#24401c', x, y - radius * 0.4, radius);
  fillCircle(context, '#3a5e2a', x - radius * 0.25, y - radius * 0.6, radius * 0.55);
  if (!hasBerries) return;
  for (const [offsetX, offsetY] of BERRIES) {
    fillCircle(context, '#b02a2a', x + offsetX * radius, y + offsetY * radius, metre * 0.16);
  }
}

export function stampStump({ context, metre }, x, y) {
  const radius = metre * 0.45;
  fillEllipse(context, '#4a3220', [x, y], [radius * 1.1, radius * 0.8]);
  fillEllipse(context, '#a07a4a', [x, y - radius * 0.2], [radius * 0.75, radius * 0.5]);
}

export function stampLog({ context, metre }, x, y, turn) {
  const reachX = Math.cos(turn) * metre * 1.6;
  const reachY = Math.sin(turn) * metre * 1.6;
  const lit = y - metre * 0.1;
  context.lineCap = 'round';
  strokeLines(context, { colour: '#3a2818', width: metre * 0.7 }, [
    [
      [x - reachX, y - reachY],
      [x + reachX, y + reachY],
    ],
  ]);
  strokeLines(context, { colour: '#6a4a2a', width: metre * 0.3 }, [
    [
      [x - reachX, lit - reachY],
      [x + reachX, lit + reachY],
    ],
  ]);
}
