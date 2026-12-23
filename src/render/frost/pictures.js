// The pictures the ice effects are drawn with: rime, the frost rune and a storm cloud. Each is painted once, the first
// time it is needed.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const TAU = Math.PI * 2;
const SIZE = 256; // pixels
const MIDDLE = SIZE / 2;

const FEATHERS = 26;
const MOST_BRANCHINGS = 4;
const RIME_SPECKS = 900;
const RUNE_ARMS = 6;
const CLOUD_PUFFS = 260;

export const getRimePicture = paintOnce(context => {
  context.lineCap = 'round';
  for (let count = 0; count < FEATHERS; count++) {
    const [x, y] = pickPlace(Math.random(), Math.random() * SIZE * 0.32);
    const angle = Math.random() * TAU;
    drawFeather(context, { x, y, angle, length: randomBetween(18, 46), width: randomBetween(1, 2.2) });
  }
  for (let count = 0; count < RIME_SPECKS; count++) {
    const [x, y] = pickPlace(Math.random(), Math.sqrt(Math.random()) * SIZE * 0.46);
    context.fillStyle = `rgba(255,255,255,${randomBetween(0.1, 0.5)})`;
    context.fillRect(x, y, randomBetween(1, 2.5), randomBetween(1, 2.5));
  }
  softenEdge(context);
});

// Six arms like a snowflake's, glowing.
export const getRunePicture = paintOnce(context => {
  context.translate(MIDDLE, MIDDLE);
  context.lineJoin = 'round';
  context.strokeStyle = '#d9faff';
  context.shadowColor = '#38bfff';
  context.shadowBlur = 8;
  context.lineWidth = 3;
  context.beginPath();
  for (let arm = 0; arm < RUNE_ARMS; arm++) {
    traceRuneArm(context);
    context.rotate(TAU / RUNE_ARMS);
  }
  context.stroke();
});

export const getCloudPicture = paintOnce(context => {
  for (let count = 0; count < CLOUD_PUFFS; count++) {
    const [x, y] = pickPlace(Math.random(), Math.sqrt(Math.random()) * SIZE * 0.4);
    const puff = context.createRadialGradient(x, y, 0, x, y, randomBetween(14, 46));
    const grey = Math.round(randomBetween(60, 120));
    puff.addColorStop(0, `rgba(${grey},${grey + 8},${grey + 16},0.22)`);
    puff.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = puff;
    context.fillRect(0, 0, SIZE, SIZE);
  }
});

function paintOnce(paint) {
  let texture = null;
  return () => {
    if (texture) return texture;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    paint(canvas.getContext('2d'));
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
}

// `turn`: 0 to 1, round the middle. `distance`: from it, in pixels.
function pickPlace(turn, distance) {
  const angle = turn * TAU;
  return [MIDDLE + Math.cos(angle) * distance, MIDDLE + Math.sin(angle) * distance];
}

// A stroke with smaller ones branching off both its sides, and off those again.
function drawFeather(context, { x, y, angle, length, width, branching = 0 }) {
  if (branching > MOST_BRANCHINGS || length < 3) return;
  const alongX = Math.cos(angle) * length;
  const alongY = Math.sin(angle) * length;
  context.strokeStyle = `rgba(255,255,255,${0.55 - branching * 0.08})`;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + alongX, y + alongY);
  context.stroke();
  for (const share of [0.25, 0.5, 0.75]) {
    const from = { x: x + alongX * share, y: y + alongY * share };
    const branch = { ...from, length: length * 0.38, width: width * 0.6, branching: branching + 1 };
    drawFeather(context, { ...branch, angle: angle + 0.9 });
    drawFeather(context, { ...branch, angle: angle - 0.9 });
  }
}

function softenEdge(context) {
  const fade = context.createRadialGradient(MIDDLE, MIDDLE, SIZE * 0.12, MIDDLE, MIDDLE, SIZE * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.75, 'rgba(0,0,0,0.75)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = fade;
  context.fillRect(0, 0, SIZE, SIZE);
}

function traceRuneArm(context) {
  context.moveTo(0, -14);
  context.lineTo(0, -117);
  for (const side of [-1, 1]) {
    context.moveTo(0, -14);
    context.lineTo(side * 24, -42);
    context.lineTo(0, -63);
    context.moveTo(0, -66);
    context.lineTo(side * 27, -90);
    context.moveTo(0, -89);
    context.lineTo(side * 13, -102);
    context.moveTo(side * 24, -42);
    context.lineTo(side * 34, -59);
  }
}
