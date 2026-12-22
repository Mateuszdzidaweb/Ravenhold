// The map on the tavern's wall: a stained parchment chart of the coast, with a river, hills, woods, roads, the town and
// a compass rose.
import { createSequence } from '../../random.js';
import { createSheet, fillBlot, sheetTexture, traceLine } from './painted-sheet.js';

const WIDTH = 512;
const HEIGHT = 330;

const INK = 'rgba(52,34,20,0.85)';
const TOWN = [215, 165]; // where the roads start

export function createMapTexture() {
  const context = createSheet(WIDTH, HEIGHT);
  const random = createSequence(53);
  paintParchment(context);
  paintSea(context, createCoast(random));
  paintRiver(context, random);
  paintHills(context, random);
  paintWoods(context, random);
  paintRoads(context);
  paintTown(context);
  paintCompass(context, 70, 70);
  paintStains(context, random);
  paintFrame(context);
  return sheetTexture(context);
}

function paintParchment(context) {
  const parchment = context.createRadialGradient(256, 165, 40, 256, 165, 300);
  parchment.addColorStop(0, '#d9c79c');
  parchment.addColorStop(0.75, '#c2a774');
  parchment.addColorStop(1, '#7e6440');
  context.fillStyle = parchment;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function createCoast(random) {
  const coast = [];
  for (let y = -10; y <= 340; y += 10) {
    coast.push([150 + Math.sin(y * 0.03) * 40 + Math.sin(y * 0.11) * 14 + (random() - 0.5) * 10, y]);
  }
  return coast;
}

function paintSea(context, coast) {
  context.fillStyle = 'rgba(70,90,96,0.35)';
  traceLine(context, [[0, -10], ...coast, [0, 340]]);
  context.closePath();
  context.fill();
  context.strokeStyle = INK;
  context.lineWidth = 2.4;
  traceLine(context, coast);
  context.stroke();
  // the lines that follow the shore, as old charts have
  context.lineWidth = 1;
  context.strokeStyle = 'rgba(52,34,20,0.4)';
  for (const distance of [10, 20]) {
    traceLine(
      context,
      coast.map(([x, y]) => [x - distance, y]),
    );
    context.stroke();
  }
}

function paintRiver(context, random) {
  let x = 480;
  let y = 40;
  const course = [[x, y]];
  while (x > 200) {
    x -= 14 + random() * 10;
    y += (random() - 0.35) * 24;
    course.push([x, y + 120]);
  }
  context.strokeStyle = 'rgba(50,70,90,0.8)';
  context.lineWidth = 2;
  traceLine(context, course);
  context.stroke();
}

function paintHills(context, random) {
  context.strokeStyle = INK;
  context.lineWidth = 1.6;
  for (let count = 0; count < 14; count++) {
    const x = 330 + random() * 150;
    const y = 30 + random() * 80;
    traceLine(context, [
      [x - 10, y + 8],
      [x, y - 8],
      [x + 10, y + 8],
    ]);
    context.stroke();
  }
}

function paintWoods(context, random) {
  context.fillStyle = 'rgba(52,60,30,0.7)';
  for (let count = 0; count < 40; count++) {
    fillBlot(context, 300 + random() * 180, 210 + random() * 90, 3 + random() * 2.5);
  }
}

function paintRoads(context) {
  context.setLineDash([5, 4]);
  context.lineWidth = 1.4;
  context.strokeStyle = INK;
  context.beginPath();
  context.moveTo(...TOWN);
  context.quadraticCurveTo(320, 140, 470, 70);
  context.moveTo(...TOWN);
  context.quadraticCurveTo(300, 230, 440, 300);
  context.stroke();
  context.setLineDash([]);
}

function paintTown(context) {
  context.fillStyle = INK;
  context.fillRect(200, 152, 22, 22);
  context.fillStyle = '#7a1c16';
  fillBlot(context, 211, 163, 5);
  context.fillStyle = INK;
  context.font = 'italic bold 18px Georgia, serif';
  context.fillText('Ravenhold', 228, 150);
  context.font = 'italic 13px Georgia, serif';
  context.fillText('the Grey Sea', 30, 290);
}

function paintCompass(context, x, y) {
  context.strokeStyle = INK;
  context.lineWidth = 1.3;
  context.beginPath();
  context.arc(x, y, 26, 0, 7);
  context.stroke();
  for (let point = 0; point < 8; point++) {
    const isMain = point % 2 === 0;
    const angle = (point * Math.PI) / 4;
    const length = isMain ? 36 : 22;
    traceLine(context, [
      [x + Math.cos(angle + 0.25) * 6, y + Math.sin(angle + 0.25) * 6],
      [x + Math.cos(angle) * length, y + Math.sin(angle) * length],
      [x + Math.cos(angle - 0.25) * 6, y + Math.sin(angle - 0.25) * 6],
    ]);
    context.closePath();
    context.fillStyle = isMain ? INK : 'rgba(52,34,20,0.5)';
    context.fill();
  }
  context.font = 'bold 12px Georgia, serif';
  context.fillStyle = INK;
  context.fillText('N', x - 4, y - 40);
}

function paintStains(context, random) {
  for (let count = 0; count < 50; count++) {
    const colour = random() < 0.5 ? '90,64,30' : '60,44,24';
    context.fillStyle = `rgba(${colour},${0.03 + random() * 0.07})`;
    fillBlot(context, random() * WIDTH, random() * HEIGHT, 4 + random() * 20);
  }
}

function paintFrame(context) {
  context.strokeStyle = INK;
  context.lineWidth = 3;
  context.strokeRect(8, 8, 496, 314);
  context.lineWidth = 1;
  context.strokeRect(14, 14, 484, 302);
}
