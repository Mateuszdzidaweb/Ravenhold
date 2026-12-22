// The picture of cracked ground: dark jagged cracks running out from the middle, with branches. Painted once.
import * as THREE from 'three';

const SIZE = 256; // pixels
const CRACKS = 9;
const BENDS = 6; // in each crack
const BRANCH_BEND = 3; // where a crack may branch
const BRANCH_CHANCE = 0.7;
const BRANCH_TURN = 0.8; // radians

let crackTexture = null;

export function getCrackTexture() {
  crackTexture ??= paintCracks();
  return crackTexture;
}

function paintCracks() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  context.translate(SIZE / 2, SIZE / 2);
  paintShade(context);
  context.strokeStyle = 'rgba(22,14,9,0.82)';
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const waiting = firstCracks();
  while (waiting.length) {
    const branch = paintCrack(context, waiting.pop());
    if (branch) waiting.push(branch);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paintShade(context) {
  const shade = context.createRadialGradient(0, 0, 4, 0, 0, SIZE / 2);
  shade.addColorStop(0, 'rgba(30,21,14,0.6)');
  shade.addColorStop(0.3, 'rgba(30,21,14,0.22)');
  shade.addColorStop(1, 'rgba(30,21,14,0)');
  context.fillStyle = shade;
  context.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
}

// `branches`: how many times over it may still branch
function firstCracks() {
  return Array.from({ length: CRACKS }, (_, index) => ({
    x: 0,
    y: 0,
    angle: (index / CRACKS) * 6.28 + Math.random() * 0.5,
    length: SIZE * (0.22 + Math.random() * 0.2),
    width: 3,
    branches: 2,
  }));
}

// Thinner with every bend. Returns the crack that branches off it, if any.
function paintCrack(context, { x, y, angle, length, width, branches }) {
  let branch = null;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x, y);
  for (let bend = 1; bend <= BENDS; bend++) {
    angle += (Math.random() - 0.5) * 0.8;
    x += (Math.cos(angle) * length) / BENDS;
    y += (Math.sin(angle) * length) / BENDS;
    context.lineWidth = width * (1 - bend / 8);
    context.lineTo(x, y);
    context.stroke();
    context.beginPath();
    context.moveTo(x, y);
    if (branches > 0 && bend === BRANCH_BEND && Math.random() < BRANCH_CHANCE) {
      const turn = Math.random() < 0.5 ? BRANCH_TURN : -BRANCH_TURN;
      branch = {
        x,
        y,
        angle: angle + turn,
        length: length * 0.45,
        width: width * 0.6,
        branches: branches - 1,
      };
    }
  }
  return branch;
}
