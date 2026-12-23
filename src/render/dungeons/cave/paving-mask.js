// Where the burial chambers are paved: white on the flagstones, fading out over the outer part of each chamber and
// broken by worn patches where the mud has crept over.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createGroundCanvas, paintSpot } from '../ground-canvas.js';

const PIXELS_PER_METRE = 2;
const PAVED_ROOMS = ['catacomb', 'ossuary', 'shrine', 'throne'];

// Nothing for a dungeon without such chambers.
export function createPavingMask(dungeon) {
  const rooms = dungeon.rooms.filter(({ id }) => PAVED_ROOMS.includes(id));
  if (rooms.length === 0) return null;
  const ground = createGroundCanvas(dungeon, PIXELS_PER_METRE);
  const { canvas, context } = ground;
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (const room of rooms) {
    markRoom(ground, room);
    wearRoom(ground, room);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function markRoom({ context, toPixels, pixelsPerMetre }, room) {
  const [x, y] = toPixels(room.x, room.z);
  const radius = room.r * pixelsPerMetre;
  const gradient = context.createRadialGradient(x, y, radius * 0.55, x, y, radius * 0.95);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function wearRoom({ context, toPixels, pixelsPerMetre }, room) {
  const count = Math.round(room.r * 1.2);
  for (let index = 0; index < count; index++) {
    const angle = randomBetween(0, FULL_TURN);
    const distance = room.r * randomBetween(0.35, 0.9);
    const [x, y] = toPixels(room.x + Math.cos(angle) * distance, room.z + Math.sin(angle) * distance);
    paintSpot(context, { x, y, radius: randomBetween(0.8, 2.2) * pixelsPerMetre }, 'rgba(0,0,0,0.85)', 'rgba(0,0,0,0)');
  }
}
