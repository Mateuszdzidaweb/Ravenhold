// Where the snow and ice scans lie, as a picture the land's shader reads:
//   red: the trails along the ways between places
//   green: the floors of ice, where there is no snow
//   blue: which way a trail runs (its angle over pi), so the boot prints in the scan follow it
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { blurPicture, createGroundCanvas, strokeTunnel, traceArea } from '../ground-canvas.js';
import { getIceHalls, getLake } from './places.js';

const PIXELS_PER_METRE = 2;
const BLUR = 1.5; // pixels
const TRAIL_BANDS = [
  { width: 2.6, red: 120 }, // metres
  { width: 1.5, red: 255 },
];
const SHORE_FROST = [
  { width: 3.2, opacity: 0.12 }, // metres
  { width: 1.8, opacity: 0.14 },
];

export function createTrailMask(dungeon) {
  const ground = createGroundCanvas(dungeon, PIXELS_PER_METRE);
  const { canvas, context } = ground;
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  markTrails(ground, dungeon);
  context.globalCompositeOperation = 'lighter';
  markLake(ground, dungeon);
  markIceHalls(ground, dungeon);
  const texture = new THREE.CanvasTexture(blurPicture(canvas, BLUR));
  // the shader reads it with the north at the top
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function markTrails(ground, { tunnels }) {
  const { context } = ground;
  context.lineCap = 'round';
  for (const { width, red } of TRAIL_BANDS) {
    for (const tunnel of tunnels) {
      const blue = Math.round((getDirection(tunnel) / Math.PI) * 255);
      context.strokeStyle = `rgb(${red},0,${blue})`;
      strokeTunnel(ground, tunnel, width);
    }
  }
}

// From 0 to pi: a trail runs both ways.
function getDirection({ x1, z1, x2, z2 }) {
  const angle = Math.atan2(z2 - z1, x2 - x1);
  if (angle < 0) return angle + Math.PI;
  return angle >= Math.PI ? angle - Math.PI : angle;
}

function markLake(ground, dungeon) {
  const lake = getLake(dungeon);
  if (!lake) return;
  const { context, pixelsPerMetre } = ground;
  context.fillStyle = 'rgb(0,255,0)';
  traceArea(ground, lake.pts);
  context.fill();
  context.lineJoin = 'round';
  for (const { width, opacity } of SHORE_FROST) {
    context.strokeStyle = `rgba(0,255,0,${opacity})`;
    context.lineWidth = width * pixelsPerMetre;
    context.stroke();
  }
}

function markIceHalls({ context, toPixels, pixelsPerMetre }, dungeon) {
  for (const { room, strength } of getIceHalls(dungeon)) {
    const [x, y] = toPixels(room.x, room.z);
    const radius = room.r * pixelsPerMetre * 0.9;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(0,255,0,${strength})`);
    gradient.addColorStop(0.7, `rgba(0,255,0,${strength})`);
    gradient.addColorStop(1, 'rgba(0,255,0,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, FULL_TURN);
    context.fill();
  }
}
