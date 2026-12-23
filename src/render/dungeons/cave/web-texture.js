// A ragged orb web, white on nothing.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';

const SIZE = 256; // pixels
const MIDDLE = { x: SIZE * 0.46, y: SIZE * 0.42 };
const SPOKES = 13;
const TURNS = 15; // of the spiral
const SAG = 0.86;
const TORN = 0.13; // the share of the spiral that is missing
const LOOSE_STRANDS = 6;

export function createWebTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  context.strokeStyle = '#fff';
  context.lineCap = 'round';
  const spokes = drawSpokes(context);
  context.lineWidth = 1;
  for (let turn = 0; turn < TURNS; turn++) {
    drawTurn(context, spokes, 0.08 + turn * 0.062);
  }
  drawLooseStrands(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function drawSpokes(context) {
  const spokes = [];
  context.lineWidth = 1.4;
  for (let index = 0; index < SPOKES; index++) {
    const angle = (index / SPOKES) * FULL_TURN + randomBetween(-0.12, 0.12);
    const length = SIZE * randomBetween(0.38, 0.52);
    context.globalAlpha = randomBetween(0.6, 0.9);
    context.beginPath();
    context.moveTo(MIDDLE.x, MIDDLE.y);
    context.lineTo(...getPoint(angle, length));
    context.stroke();
    spokes.push({ angle, length });
  }
  return spokes;
}

// Once round the web, sagging between the spokes. `share`: how far out along them.
function drawTurn(context, spokes, share) {
  let isDrawing = false;
  context.beginPath();
  for (let index = 0; index <= SPOKES; index++) {
    const from = spokes[index % SPOKES];
    const to = spokes[(index + 1) % SPOKES];
    if (Math.random() < TORN) {
      isDrawing = false;
      continue;
    }
    if (!isDrawing) context.moveTo(...getPoint(from.angle, from.length * share));
    isDrawing = true;
    const toAngle = to.angle < from.angle ? to.angle + FULL_TURN : to.angle;
    const between = ((from.length + to.length) / 2) * share * SAG;
    const sagging = getPoint((from.angle + toAngle) / 2, between);
    context.quadraticCurveTo(...sagging, ...getPoint(toAngle, to.length * share));
  }
  context.globalAlpha = randomBetween(0.45, 0.8);
  context.stroke();
}

function drawLooseStrands(context) {
  context.globalAlpha = 0.35;
  for (let count = 0; count < LOOSE_STRANDS; count++) {
    context.beginPath();
    context.moveTo(randomBetween(0, SIZE), randomBetween(0, SIZE * 0.3));
    context.quadraticCurveTo(
      randomBetween(0, SIZE),
      randomBetween(SIZE * 0.3, SIZE * 0.8),
      randomBetween(0, SIZE),
      randomBetween(SIZE * 0.6, SIZE),
    );
    context.stroke();
  }
}

function getPoint(angle, distance) {
  return [MIDDLE.x + Math.cos(angle) * distance, MIDDLE.y + Math.sin(angle) * distance];
}
