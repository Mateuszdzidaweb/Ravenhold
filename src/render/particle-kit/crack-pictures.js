// The cracks' pictures, painted at load. They are not colours but what the shader needs (molten-crack-shader.js):
// red is the crack, green the glow round it and blue the crater's hot heart.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const FULL_TURN = Math.PI * 2;

const FAINT_GLOW = 'rgba(0,255,0,0.3)';
const GLOW = 'rgba(0,255,0,0.55)';
const CRACK_AND_GLOW = 'rgba(255,255,0,1)';

const STAR_SIZE = 512; // pixels
const STAR_ARMS = 9;
const STEPS_PER_ARM = 7;
const BRANCH_STEP = 3; // where an arm may split

const LINE_WIDTH = 64; // pixels
const LINE_LENGTH = 512;

// Cracks running out from the middle, splitting as they go.
export function paintCrackStar() {
  const { canvas, context } = createCanvas(STAR_SIZE, STAR_SIZE);
  context.translate(STAR_SIZE / 2, STAR_SIZE / 2);
  const arms = growArms();
  strokeArms(context, arms, FAINT_GLOW, 3.2);
  strokeArms(context, arms, GLOW, 1.8);
  strokeArms(context, arms, CRACK_AND_GLOW, 0.75);
  paintHotHeart(context);
  return new THREE.CanvasTexture(canvas);
}

// Each is its points and its width in pixels.
function growArms() {
  const arms = [];
  const waiting = [];
  for (let index = 0; index < STAR_ARMS; index++) {
    waiting.push({
      x: randomBetween(-6, 6),
      y: randomBetween(-6, 6),
      angle: (index / STAR_ARMS) * FULL_TURN + randomBetween(-0.25, 0.25),
      length: STAR_SIZE * randomBetween(0.28, 0.45),
      width: 6,
      splitsLeft: 2,
    });
  }
  while (waiting.length) {
    const { points, branch, width } = growArm(waiting.pop());
    arms.push({ points, width });
    if (branch) waiting.push(branch);
  }
  return arms;
}

function growArm({ x, y, angle, length, width, splitsLeft }) {
  const points = [[x, y]];
  let branch = null;
  for (let step = 1; step <= STEPS_PER_ARM; step++) {
    angle += randomBetween(-0.4, 0.4);
    x += (Math.cos(angle) * length) / STEPS_PER_ARM;
    y += (Math.sin(angle) * length) / STEPS_PER_ARM;
    points.push([x, y]);
    if (splitsLeft > 0 && step === BRANCH_STEP && Math.random() < 0.8) {
      const turn = Math.random() < 0.5 ? 0.7 : -0.7;
      branch = { x, y, angle: angle + turn, length: length * 0.5, width: width * 0.6, splitsLeft: splitsLeft - 1 };
    }
  }
  return { points, branch, width };
}

// Thinner towards their ends.
function strokeArms(context, arms, color, widthScale) {
  context.strokeStyle = color;
  for (const { points, width } of arms) {
    for (let index = 1; index < points.length; index++) {
      context.lineWidth = Math.max(1, width * widthScale * (1 - index / 9));
      strokePath(context, [points[index - 1], points[index]]);
    }
  }
}

function paintHotHeart(context) {
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, STAR_SIZE * 0.1);
  gradient.addColorStop(0, 'rgba(0,0,255,1)');
  gradient.addColorStop(1, 'rgba(0,0,255,0)');
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = gradient;
  context.fillRect(-STAR_SIZE / 2, -STAR_SIZE / 2, STAR_SIZE, STAR_SIZE);
}

// Fault Line's: one crack along the picture, with short branches to both sides.
export function paintCrackLine() {
  const { canvas, context } = createCanvas(LINE_WIDTH, LINE_LENGTH);
  const crack = wanderDown();
  const branches = [];
  for (let index = 2; index < crack.length - 2; index += 3) {
    branches.push(growSideBranch(crack[index]));
  }
  const strokeAll = (color, width, branchWidth) => {
    context.strokeStyle = color;
    context.lineWidth = width;
    strokePath(context, crack);
    context.lineWidth = branchWidth;
    for (const branch of branches) {
      strokePath(context, branch);
    }
  };
  strokeAll(FAINT_GLOW, 16, 5);
  strokeAll(GLOW, 8, 3);
  strokeAll(CRACK_AND_GLOW, 3, 1.3);
  return new THREE.CanvasTexture(canvas);
}

function wanderDown() {
  const points = [];
  let x = LINE_WIDTH / 2;
  for (let y = 0; y <= LINE_LENGTH; y += 14) {
    x = Math.max(LINE_WIDTH * 0.3, Math.min(LINE_WIDTH * 0.7, x + randomBetween(-6, 6)));
    points.push([x, y]);
  }
  return points;
}

function growSideBranch([startX, startY]) {
  let x = startX;
  let y = startY;
  const side = Math.random() < 0.5 ? -1 : 1;
  let angle = side * randomBetween(0.5, 1.1);
  const points = [[x, y]];
  for (let step = 0; step < 3; step++) {
    angle += randomBetween(-0.3, 0.3);
    x += Math.sin(angle) * 6;
    y += Math.cos(angle) * 6;
    points.push([Math.max(1, Math.min(LINE_WIDTH - 1, x)), y]);
  }
  return points;
}

function strokePath(context, points) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const [x, y] of points.slice(1)) {
    context.lineTo(x, y);
  }
  context.stroke();
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.lineCap = 'round';
  context.lineJoin = 'round';
  return { canvas, context };
}
