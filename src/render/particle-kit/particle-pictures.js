// The particles' pictures, painted at load. No canvas filters: they can crash the graphics card.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const FULL_TURN = Math.PI * 2;
const SHEET_FRAMES = 16;
const SHEET_SIDE = 4; // frames
const FRAME_SIZE = 128; // pixels
const SMOKE_BLOBS = 18;

// A puff that swells and thins: every frame draws the same soft circles, further apart, bigger and fainter.
export function paintSmokeSheet() {
  const { canvas, context } = createCanvas(FRAME_SIZE * SHEET_SIDE);
  const blobs = Array.from({ length: SMOKE_BLOBS }, createBlob);
  for (let frame = 0; frame < SHEET_FRAMES; frame++) {
    const centerX = (frame % SHEET_SIDE) * FRAME_SIZE + FRAME_SIZE / 2;
    const centerY = Math.floor(frame / SHEET_SIDE) * FRAME_SIZE + FRAME_SIZE / 2;
    const age = frame / (SHEET_FRAMES - 1);
    for (const blob of blobs) {
      paintBlob(context, blob, age, centerX, centerY);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Places and sizes in parts of a frame.
function createBlob() {
  const angle = Math.random() * FULL_TURN;
  const distance = Math.sqrt(Math.random()) * 0.28;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    radius: randomBetween(0.14, 0.3),
    opacity: randomBetween(0.5, 1),
    driftX: randomBetween(-0.4, 0.4),
    driftY: randomBetween(-0.4, 0.4),
  };
}

function paintBlob(context, { x, y, radius, opacity, driftX, driftY }, age, centerX, centerY) {
  const spread = 0.7 + 0.6 * age;
  const drift = 0.12 * age;
  const blobX = centerX + (x * spread + driftX * drift) * FRAME_SIZE;
  const blobY = centerY + (y * spread + driftY * drift) * FRAME_SIZE;
  const blobRadius = radius * FRAME_SIZE * (0.8 + 0.5 * age);
  const alpha = 0.42 * opacity * (1 - 0.55 * age);
  const gradient = context.createRadialGradient(blobX, blobY, 0, blobX, blobY, blobRadius);
  gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
  gradient.addColorStop(0.55, `rgba(235,235,235,${alpha * 0.55})`);
  gradient.addColorStop(1, 'rgba(220,220,220,0)');
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(blobX, blobY, blobRadius, 0, FULL_TURN);
  context.fill();
}

// Sparks, embers and grit.
export const paintGlowDot = () =>
  paintRound(64, 0, [
    [0, 1],
    [0.25, 0.75],
    [1, 0],
  ]);

// A shockwave, soft on both sides.
export const paintRing = () =>
  paintRound(256, 60, [
    [0, 0],
    [0.7, 0.15],
    [0.9, 1],
    [1, 0],
  ]);

// White, with the opacity of `stops` from `innerRadius` out to the edge.
function paintRound(size, innerRadius, stops) {
  const { canvas, context } = createCanvas(size);
  const middle = size / 2;
  const gradient = context.createRadialGradient(middle, middle, innerRadius, middle, middle, middle);
  for (const [offset, opacity] of stops) {
    gradient.addColorStop(offset, `rgba(255,255,255,${opacity})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, context: canvas.getContext('2d') };
}
