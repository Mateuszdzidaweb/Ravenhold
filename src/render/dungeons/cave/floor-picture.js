// The cave's floor from above: darker towards the walls, as if the light can't reach there, and lighter in the middle
// of each chamber, with grit, cracks, damp and moss.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { blurPicture, createGroundCanvas, drawCrack, paintSpot, strokeTunnel } from '../ground-canvas.js';
import { paintHistory } from './floor-history.js';

const PIXELS_PER_METRE = 6;
const BLUR = 3; // pixels
const NARROWEST = 0.5; // metres

const DAMP = 'rgba(8,6,5,0.38)';
const MOSS = 'rgba(52,70,40,0.32)';
const PUDDLE = 'rgba(30,40,52,0.35)';
const CLEAR = 'rgba(0,0,0,0)';

export function createFloorPicture(dungeon) {
  const ground = createGroundCanvas(dungeon, PIXELS_PER_METRE);
  const { canvas, context } = ground;
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  paintOpenGround(ground, dungeon, 1.0, '#2a241e');
  paintOpenGround(ground, dungeon, -0.6, '#4a4036');
  paintOpenGround(ground, dungeon, -2.4, '#655748');
  context.globalCompositeOperation = 'source-atop';
  paintGrit(ground);
  paintDamp(ground);
  paintCracks(ground);
  paintHistory(ground, dungeon);
  const texture = new THREE.CanvasTexture(blurPicture(canvas, BLUR));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The chambers and tunnels, with their edges moved out by `growth` metres.
function paintOpenGround(ground, { rooms, tunnels }, growth, colour) {
  const { context, toPixels, pixelsPerMetre } = ground;
  context.fillStyle = colour;
  context.strokeStyle = colour;
  context.lineCap = 'round';
  for (const { x, z, r } of rooms) {
    context.beginPath();
    context.arc(...toPixels(x, z), Math.max(NARROWEST, r + growth) * pixelsPerMetre, 0, FULL_TURN);
    context.fill();
  }
  for (const tunnel of tunnels) {
    strokeTunnel(ground, tunnel, Math.max(NARROWEST, tunnel.w + 2 * growth));
  }
}

function paintGrit({ canvas, context }) {
  for (let count = 0; count < 14000; count++) {
    context.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,220,0.07)' : 'rgba(0,0,0,0.14)';
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    context.fillRect(x, y, randomBetween(1, 3.5), randomBetween(1, 3.5));
  }
}

function paintDamp({ canvas, context }) {
  for (let count = 0; count < 380; count++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const radius = randomBetween(6, 34);
    paintSpot(context, { x, y, radius }, pickDamp(), CLEAR);
  }
}

function pickDamp() {
  const chance = Math.random();
  if (chance < 0.55) return DAMP;
  return chance < 0.8 ? MOSS : PUDDLE;
}

function paintCracks({ canvas, context }) {
  context.strokeStyle = 'rgba(10,8,6,0.55)';
  context.lineWidth = 1.2;
  for (let count = 0; count < 520; count++) {
    const from = [Math.random() * canvas.width, Math.random() * canvas.height];
    drawCrack(context, from, { turns: 4, sharpest: 0.7, getLength: () => randomBetween(4, 10) });
  }
}
