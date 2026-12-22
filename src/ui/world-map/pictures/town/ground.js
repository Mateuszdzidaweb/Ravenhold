// The ground of the town's picture: the meadow with its trodden earth and patches, and the harbour's water.
import { PROPS, QUAY_X } from '../../../../../shared/world.js';
import { TRODDEN } from '../../../../render/world/map-marks.js';
import { fillEllipse, fillShape, paintSoftly } from '../painter.js';

const MOTTLES = ['rgba(120,130,60,0.35)', 'rgba(40,52,22,0.35)', 'rgba(150,140,70,0.22)'];
const MOTTLE_CORNERS = 9;

// The ground of the camp outside the east gate, like those in TRODDEN: [x, z, radius x, radius z, strength]
const GATE_CAMP = [52, 13, 9, 8, 0.9];

// red, green and blue
const PATCH_COLOURS = {
  burnt: '24,18,12',
  leaves: '128,84,34',
  rocky: '120,116,100',
  heather: '112,72,110',
  foxglove: '150,80,130',
  mushrooms: '150,130,96',
};

// One of the brushes' textures over what is already there.
export function layTexture(context, texture, opacity, width, height) {
  context.save();
  context.globalAlpha = opacity;
  context.fillStyle = texture;
  context.fillRect(0, 0, width, height);
  context.restore();
}

export function paintMeadow(painter) {
  const { context, width, height, metre, ink } = painter;
  context.fillStyle = '#4f5a2a';
  context.fillRect(0, 0, width, height);
  if (ink) layTexture(context, ink.grass, 0.74, width, height);
  paintSoftly(painter, metre * 2.2, layer => {
    paintMottles(painter, layer);
    paintTroddenEarth(painter, layer);
  });
  paintSoftly(painter, metre * 0.9, layer => paintPatches(painter, layer));
}

function paintMottles(painter, layer) {
  const { bounds, randomBetween } = painter;
  for (let index = 0; index < 520; index++) {
    const x = randomBetween(bounds.minX, bounds.maxX);
    const z = randomBetween(bounds.minZ, bounds.maxZ);
    fillShape(layer, MOTTLES[index % MOTTLES.length], createRaggedRing(painter, x, z, randomBetween(3, 9)));
  }
}

function createRaggedRing({ metre, toMap, random }, x, z, radius) {
  const [middleX, middleY] = toMap(x, z);
  const corners = [];
  for (let index = 0; index <= MOTTLE_CORNERS; index++) {
    const angle = (index / MOTTLE_CORNERS) * Math.PI * 2;
    const reach = radius * metre * (0.825 + random() * 0.35);
    corners.push([middleX + Math.cos(angle) * reach, middleY + Math.sin(angle) * reach]);
  }
  return corners;
}

function paintTroddenEarth({ metre, toMap }, layer) {
  for (const [x, z, radiusX, radiusZ, strength] of [...TRODDEN, GATE_CAMP]) {
    const colour = `rgba(122,96,58,${strength * 0.8})`;
    fillEllipse(layer, colour, toMap(x, z), [radiusX * metre, radiusZ * metre]);
  }
}

// Burnt earth, fallen leaves, stony ground, heather, ...
function paintPatches({ metre, toMap }, layer) {
  for (const patch of PROPS.filter(prop => prop.zone === 'town' && prop.type === 'patch')) {
    const { x, z, w: width, d: depth, a: strength = 0.7 } = patch;
    const colour = `rgba(${PATCH_COLOURS[patch.kind] ?? '90,90,60'},${0.55 * strength})`;
    layer.save();
    layer.translate(...toMap(x, z));
    layer.rotate(patch.rot || 0);
    if (patch.shape === 'r') {
      layer.fillStyle = colour;
      layer.beginPath();
      layer.rect((-width / 2) * metre, (-depth / 2) * metre, width * metre, depth * metre);
      layer.fill();
    } else {
      fillEllipse(layer, colour, [0, 0], [(patch.r || width / 2) * metre, (patch.r || depth / 2) * metre]);
    }
    layer.restore();
  }
}

// The water, small waves on it, and foam along the quay.
export function paintHarbour(painter) {
  const { context, height, metre, ink, toMap, randomBetween } = painter;
  const [quayX] = toMap(QUAY_X, 0);
  const water = context.createLinearGradient(0, 0, quayX, 0);
  water.addColorStop(0, '#0d3a44');
  water.addColorStop(1, '#1f5a62');
  context.fillStyle = water;
  context.fillRect(0, 0, quayX, height);
  if (ink) layTexture(context, ink.sea, 0.74, quayX, height);
  paintWaves(painter, quayX);
  context.fillStyle = 'rgba(220,240,240,0.35)';
  for (let y = 0; y < height; y += metre * 0.6) {
    const left = quayX - metre * randomBetween(0.2, 0.8);
    context.fillRect(left, y, metre * randomBetween(0.3, 0.9), metre * 0.5);
  }
}

function paintWaves({ context, height, metre, randomBetween }, quayX) {
  context.strokeStyle = 'rgba(190,230,230,0.18)';
  context.lineWidth = metre * 0.18;
  for (let index = 0; index < 260; index++) {
    const x = randomBetween(0, quayX - metre);
    const y = randomBetween(0, height);
    const length = randomBetween(1.2, 3) * metre;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + length / 2, y - metre * 0.35, x + length, y);
    context.stroke();
  }
}
