// The signposts' boards: every place's name burnt into weathered wood, all on one picture.
import * as THREE from 'three';
import { createSequence } from '../../random.js';

const SHEET = 1024; // pixels
const COLUMNS = 2;
const ROWS = 16;
const WIDTH = SHEET / COLUMNS;
const HEIGHT = SHEET / ROWS;

export function createNameBoards() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET;
  canvas.height = SHEET;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const slots = new Map(); // name -> its number on the sheet

  // Paints the name the first time it is asked for.
  function findSlot(name) {
    if (!slots.has(name)) {
      paintBoard(canvas.getContext('2d'), name, slots.size);
      slots.set(name, slots.size);
    }
    return slots.get(name);
  }

  return {
    material: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 }),
    // Moves a plane's UVs, 0 to 1 across it, onto the name's board.
    layOnBoard(plane, name, isMirrored) {
      const slot = findSlot(name);
      const column = slot % COLUMNS;
      const row = Math.floor(slot / COLUMNS);
      const uv = plane.attributes.uv;
      for (let index = 0; index < uv.count; index++) {
        const u = isMirrored ? 1 - uv.getX(index) : uv.getX(index);
        uv.setXY(index, (column + u) / COLUMNS, 1 - (row + 1 - uv.getY(index)) / ROWS);
      }
    },
  };
}

function paintBoard(context, name, slot) {
  const random = createSequence(17 + slot * 31);
  const left = (slot % COLUMNS) * WIDTH;
  const top = Math.floor(slot / COLUMNS) * HEIGHT;
  context.fillStyle = '#6a5440';
  context.fillRect(left, top, WIDTH, HEIGHT);
  // the grain
  for (let line = 0; line < 26; line++) {
    const tone = random() < 0.5 ? '30,20,12' : '150,128,100';
    context.fillStyle = `rgba(${tone},${0.08 + random() * 0.12})`;
    context.fillRect(left, top + random() * HEIGHT, WIDTH, 1 + random() * 2);
  }
  context.fillStyle = 'rgba(20,12,6,0.9)';
  context.font = 'bold 38px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(name, left + WIDTH / 2, top + 34, 480);
}
