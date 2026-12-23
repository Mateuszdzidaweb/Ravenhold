// Clusters of leaves and needles for the trees' cards, near white-green (the tree gives them their hue), and the soft
// round dot of the particles. Drawn in code.
import { createSequence } from '../../random.js';
import { drawPicture } from '../painting.js';

const TWIG = '#3a2a1a';

export function drawNeedles() {
  const random = createSequence(1744971505);
  return drawPicture(256, context => {
    for (let twig = 0; twig < 7; twig++) {
      drawNeedleTwig(context, random, 30 + twig * 32, 110 - Math.abs(twig - 3) * 12);
    }
  });
}

function drawNeedleTwig(context, random, y, halfLength) {
  context.strokeStyle = TWIG;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(128 - halfLength, y + 10);
  context.lineTo(128 + halfLength, y - 6);
  context.stroke();
  context.lineWidth = 1.6;
  for (let index = 0; index < 90; index++) {
    const along = random() * 2 - 1;
    const x = 128 + along * halfLength;
    const top = y + 2 - along * 8;
    const angle = (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6);
    const length = 10 + random() * 12;
    const light = 120 + random() * 100;
    context.strokeStyle = `rgb(${light * 0.55},${light},${light * 0.6})`;
    context.beginPath();
    context.moveTo(x, top);
    context.lineTo(x + Math.cos(angle) * length * 0.4, top + Math.sin(angle) * length);
    context.stroke();
  }
}

export function drawBroadLeaves() {
  const random = createSequence(569987674);
  return drawPicture(512, context => {
    context.strokeStyle = TWIG;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(256, 500);
    context.quadraticCurveTo(250, 300, 270, 120);
    context.stroke();
    for (let index = 0; index < 95; index++) {
      const distance = Math.pow(random(), 0.7) * 210;
      const angle = random() * 6.28;
      context.save();
      context.translate(256 + Math.cos(angle) * distance, 250 + Math.sin(angle) * distance * 0.95);
      context.rotate(random() * 6.28);
      const size = 0.9 + random() * 0.9;
      context.scale(size, size);
      drawLeaf(context, 140 + random() * 115 - distance * 0.2);
      context.restore();
    }
  });
}

// Standing on its tip, 44 pixels long, with its veins.
function drawLeaf(context, light) {
  const shading = context.createLinearGradient(-10, 0, 10, 0);
  shading.addColorStop(0, `rgb(${light * 0.75},${light * 0.85},${light * 0.55})`);
  shading.addColorStop(1, `rgb(${light},${light},${light * 0.8})`);
  context.fillStyle = shading;
  context.beginPath();
  context.moveTo(0, -22);
  context.bezierCurveTo(13, -14, 12, 10, 0, 22);
  context.bezierCurveTo(-12, 10, -13, -14, 0, -22);
  context.fill();
  context.strokeStyle = 'rgba(0,0,0,0.3)';
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(0, -20);
  context.lineTo(0, 24);
  context.stroke();
  for (let vein = -2; vein <= 2; vein++) {
    context.beginPath();
    context.moveTo(0, vein * 7);
    context.lineTo(8, vein * 7 - 6);
    context.moveTo(0, vein * 7);
    context.lineTo(-8, vein * 7 - 6);
    context.stroke();
  }
}

export function drawSoftDot() {
  return drawPicture(64, context => {
    const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
  });
}
