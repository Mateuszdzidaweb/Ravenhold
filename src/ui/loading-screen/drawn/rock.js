// A cave: four layers of rock with a hole in each, from far (small and lit) to near (big and black).
import { HEIGHT, MIDDLE, WIDTH } from './size.js';

const LAYER_COUNT = 4;
const TORCH_LAYER = 1;
const STALACTITE_CHANCE = 0.3; // at each point of a hole's top

export function drawRock(look, random) {
  const layers = [];
  for (let layer = 0; layer < LAYER_COUNT; layer++) {
    const hole = measureHole(layer);
    layers.push(drawLayer(look, layer, hole, random));
    if (look.hasTorches && layer === TORCH_LAYER) layers.push(drawTorch(look, hole, -1), drawTorch(look, hole, 1));
  }
  return layers.join('');
}

function measureHole(layer) {
  const height = 105 + layer * 125;
  const y = MIDDLE.y - layer * 10;
  return { x: MIDDLE.x, y, width: 150 + layer * 190, height, floor: y + height * (0.62 - layer * 0.05) };
}

function drawLayer({ rock, rim }, layer, hole, random) {
  const outline = traceHole(hole, layer, random)
    .map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`)
    .join('L');
  const path = `M0 0H${WIDTH}V${HEIGHT}H0Z M${outline}Z`;
  // Lit from the opening: brighter at the edge of the hole, its own dark colour further out.
  const lit = mix(rock[layer], rim, 0.32 - layer * 0.07);
  const shaded = mix(rock[layer], '#000000', 0.45);
  const reach = hole.width * 1.9;
  const edge = ((hole.width * 1.05) / reach).toFixed(3);
  const flatness = (hole.height / hole.width).toFixed(3);
  const squash = `translate(${hole.x} ${hole.y}) scale(1 ${flatness}) translate(${-hole.x} ${-hole.y})`;
  return `<radialGradient id="lsk${layer}" gradientUnits="userSpaceOnUse" cx="${hole.x}" cy="${hole.y}"
      r="${reach.toFixed(0)}" gradientTransform="${squash}">
      <stop offset="${edge}" stop-color="${lit}"/>
      <stop offset="1" stop-color="${shaded}"/>
    </radialGradient>
    <path d="${path}" fill="url(#lsk${layer})" fill-rule="evenodd" stroke="${rim}"
      stroke-opacity="${(0.22 - layer * 0.05).toFixed(2)}" stroke-width="2" stroke-linejoin="round"/>`;
}

// Ragged, with a flatter floor, and stalactites hanging into it from the top of all but the furthest.
function traceHole(hole, layer, random) {
  const points = [];
  const count = 40 + layer * 8;
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * Math.PI * 2;
    const raggedness = 1 + (random() - 0.5) * (0.18 + layer * 0.05);
    const [x, y] = placeOnEdge(hole, angle, raggedness);
    points.push([x, y > hole.floor ? hole.floor + (random() - 0.5) * 10 : y]);
    const isAtTop = layer > 0 && Math.sin(angle) < -0.35;
    if (!isAtTop || random() >= STALACTITE_CHANCE) continue;
    const length = (0.1 + random() * 0.16) * hole.height;
    const [rootX, rootY] = placeOnEdge(hole, angle + (0.5 / count) * Math.PI * 2, raggedness);
    points.push([rootX + (random() - 0.5) * 6, rootY + length]);
  }
  return points;
}

const placeOnEdge = ({ x, y, width, height }, angle, stretch) => [
  x + Math.cos(angle) * width * stretch,
  y + Math.sin(angle) * height * stretch,
];

// On the wall to one `side` of the passage, -1 or 1.
function drawTorch({ ember }, hole, side) {
  const x = hole.x + side * hole.width * 0.78;
  const y = hole.y - hole.height * 0.12;
  const delay = (side * 0.37).toFixed(2);
  return `<circle class="ls-flick" style="animation-delay:${delay}s" cx="${x}" cy="${y}" r="150" fill="url(#lst)"/>
    <rect x="${x - 4}" y="${y}" width="8" height="46" fill="#1a110a"/>
    <ellipse class="ls-flick" cx="${x}" cy="${y - 8}" rx="9" ry="18" fill="${ember}"/>`;
}

// `share` of the way from one '#rrggbb' colour to another.
function mix(from, to, share) {
  const target = toChannels(to);
  const channels = toChannels(from).map((value, index) => Math.round(value + (target[index] - value) * share));
  return `#${channels.map(value => value.toString(16).padStart(2, '0')).join('')}`;
}

const toChannels = colour => [1, 3, 5].map(start => parseInt(colour.slice(start, start + 2), 16));
