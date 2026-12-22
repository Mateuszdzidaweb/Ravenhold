// The rug in the player's house, the farmhouse and the Exchange: a worn red field, a gold border and a dark medallion.
import { createSequence } from '../../random.js';
import { createSheet, fillBlot, sheetTexture, traceLine } from './painted-sheet.js';

const WIDTH = 512;
const HEIGHT = 320;

const RED = '#7a2a20';
const GOLD = '#b48a44';
const PLUM = '#2e1a2a';

export function createRugTexture() {
  const context = createSheet(WIDTH, HEIGHT);
  const random = createSequence(31);
  paintBorder(context);
  paintMedallion(context);
  paintCorners(context);
  paintWear(context, random);
  paintPile(context, random);
  return sheetTexture(context);
}

function paintBorder(context) {
  fillFrame(context, 0, '#5c1d18');
  fillFrame(context, 14, GOLD);
  fillFrame(context, 30, '#4a1612');
  fillFrame(context, 44, RED);
  context.strokeStyle = GOLD;
  context.lineWidth = 3;
  for (let x = 22; x < 490; x += 16) {
    strokeZigzag(context, x, 18, 26);
    strokeZigzag(context, x, 302, 294);
  }
}

// Everything `inset` pixels in from the rug's edge.
function fillFrame(context, inset, colour) {
  context.fillStyle = colour;
  context.fillRect(inset, inset, WIDTH - inset * 2, HEIGHT - inset * 2);
}

function strokeZigzag(context, x, outerY, innerY) {
  traceLine(context, [
    [x, outerY],
    [x + 8, innerY],
    [x + 16, outerY],
  ]);
  context.stroke();
}

function paintMedallion(context) {
  fillDiamond(context, 256, 160, 120, 92, GOLD);
  fillDiamond(context, 256, 160, 104, 78, PLUM);
  fillDiamond(context, 256, 160, 70, 52, RED);
  fillDiamond(context, 256, 160, 30, 22, GOLD);
}

function paintCorners(context) {
  for (const [x, y] of [
    [90, 80],
    [422, 80],
    [90, 240],
    [422, 240],
  ]) {
    fillDiamond(context, x, y, 22, 18, PLUM);
    fillDiamond(context, x, y, 9, 7, GOLD);
  }
}

function fillDiamond(context, x, y, halfWidth, halfHeight, colour) {
  context.fillStyle = colour;
  traceLine(context, [
    [x, y - halfHeight],
    [x + halfWidth, y],
    [x, y + halfHeight],
    [x - halfWidth, y],
  ]);
  context.closePath();
  context.fill();
}

// Pale and dark patches, none of them near the edge.
function paintWear(context, random) {
  for (let count = 0; count < 260; count++) {
    const colour = random() < 0.5 ? '210,180,140' : '20,10,8';
    context.fillStyle = `rgba(${colour},${0.03 + random() * 0.06})`;
    fillBlot(context, 80 + random() * 352, 60 + random() * 200, 4 + random() * 18);
  }
}

function paintPile(context, random) {
  for (let count = 0; count < 4000; count++) {
    context.fillStyle = `rgba(0,0,0,${random() * 0.12})`;
    context.fillRect(random() * WIDTH, random() * HEIGHT, 1, 1 + random() * 2);
  }
}
