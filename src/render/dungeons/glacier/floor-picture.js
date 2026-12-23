// The glacier's floor from above: packed snow where you can walk, trodden trails, floors of ice, open water and the
// crevasse. Beyond the paths the land's own colours do the work.
import * as THREE from 'three';
import { drawDungeon } from '../../../../shared/dshape.js';
import { R } from '../../glacier.js';
import { paintIceHalls, paintLake } from './floor-ice.js';
import { blurPicture, createGroundCanvas, strokeTunnel, traceArea } from './ground-canvas.js';
import { getCrevasse, getOpenWater } from './places.js';

const PIXELS_PER_METRE = 4;
const BLUR = 1.2; // pixels
const RUTS = [
  { width: 1.6, opacity: 0.1 }, // metres
  { width: 0.7, opacity: 0.14 },
];

// `hasTrailScan`: the trodden-snow scan lies on the trails, so they are painted fainter.
export function createFloorPicture(dungeon, hasTrailScan) {
  const ground = createGroundCanvas(dungeon, PIXELS_PER_METRE);
  const { canvas, context } = ground;
  paintSnow(ground, dungeon);
  // what follows stays on the snow
  context.globalCompositeOperation = 'source-atop';
  paintWindStreaks(ground);
  paintSoftSpots(ground, { count: 260, sizes: [10, 40], from: 'rgba(240,248,255,0.3)', to: 'rgba(255,255,255,0)' });
  paintSoftSpots(ground, { count: 160, sizes: [14, 50], from: 'rgba(60,90,120,0.22)', to: 'rgba(60,90,120,0)' });
  paintTrails(ground, dungeon, hasTrailScan ? 0.4 : 1);
  context.globalCompositeOperation = 'source-over';
  paintLake(ground, dungeon);
  paintIceHalls(ground, dungeon);
  paintCrevasse(ground, dungeon);
  paintOpenWater(ground, dungeon);
  const texture = new THREE.CanvasTexture(blurPicture(canvas, BLUR));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paintSnow({ canvas, context, toPixels, pixelsPerMetre }, dungeon) {
  context.fillStyle = '#e4ebf0';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const wholeGround = { ...dungeon, holes: [] };
  drawDungeon(context, wholeGround, toPixels, pixelsPerMetre, '#7d92a2', null, 1.2);
  drawDungeon(context, wholeGround, toPixels, pixelsPerMetre, '#a6b6c2', null, -0.4);
}

function paintWindStreaks({ canvas, context }) {
  for (let count = 0; count < 900; count++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const length = R(20, 70);
    context.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,175,195,0.16)';
    context.lineWidth = R(1, 3);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + length, y + length * 0.18);
    context.stroke();
  }
}

// Pale drifts and blue hollows.
function paintSoftSpots({ canvas, context }, { count, sizes, from, to }) {
  for (let index = 0; index < count; index++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const radius = R(...sizes);
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, from);
    gradient.addColorStop(1, to);
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
}

// A faint bluish rut down the middle of the ways between places, and footmarks along it.
function paintTrails(ground, { tunnels }, strength) {
  const { context } = ground;
  context.lineCap = 'round';
  for (const tunnel of tunnels) {
    for (const { width, opacity } of RUTS) {
      context.strokeStyle = `rgba(90,115,140,${opacity * strength})`;
      strokeTunnel(ground, tunnel, width);
    }
    context.fillStyle = `rgba(70,95,120,${0.3 * strength})`;
    paintFootmarks(ground, tunnel);
  }
}

function paintFootmarks({ context, toPixels }, { x1, z1, x2, z2 }) {
  const [startX, startY] = toPixels(x1, z1);
  const [endX, endY] = toPixels(x2, z2);
  const count = Math.hypot(endX - startX, endY - startY) / 3;
  for (let index = 0; index < count; index++) {
    const along = index / count;
    const x = startX + (endX - startX) * along + R(-2, 2);
    const y = startY + (endY - startY) * along + R(-2, 2);
    context.fillRect(x, y, 1.5, 2);
  }
}

// Falling away to deep blue.
function paintCrevasse(ground, dungeon) {
  const crevasse = getCrevasse(dungeon);
  if (!crevasse) return;
  const { canvas, context, toPixels } = ground;
  const across = crevasse.pts.map(([x]) => x);
  const [west] = toPixels(Math.min(...across), 0);
  const [east] = toPixels(Math.max(...across), 0);
  const gradient = context.createLinearGradient(west, 0, east, 0);
  gradient.addColorStop(0, '#2a5a78');
  gradient.addColorStop(0.25, '#0a1e2c');
  gradient.addColorStop(0.5, '#02070c');
  gradient.addColorStop(0.75, '#0a1e2c');
  gradient.addColorStop(1, '#2a5a78');
  context.save();
  traceArea(ground, crevasse.pts);
  context.clip();
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();
}

// Black-blue, with a rim of slush.
function paintOpenWater({ context, toPixels, pixelsPerMetre }, dungeon) {
  for (const hole of getOpenWater(dungeon)) {
    const [x, y] = toPixels(hole.x, hole.z);
    const radius = hole.r * pixelsPerMetre * 1.15;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, '#061822');
    gradient.addColorStop(0.8, '#0c2a3a');
    gradient.addColorStop(0.92, '#d8eef8');
    gradient.addColorStop(1, 'rgba(216,238,248,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}
