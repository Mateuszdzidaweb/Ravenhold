// Draws what stands in a dungeon: creatures, objectives, chests, the start, the way out and the boss.
import { drawChest, fillDot, write } from '../brush.js';
import { getChestColour } from '../town/lists.js';
import { getHue } from '../values.js';
import { MARKERS } from './lists.js';

const GUARDIAN = '#b890ff';
const NAMES_FROM = 3; // pixels per metre: closer than this, guardians show their name

// Those of a selected pack are joined to its middle. Those nobody can reach have an orange rim.
export function drawCreatures(painter, { current, selection, reach }) {
  const { context, toScreen, scale, isSelected } = painter;
  const radius = Math.max(2.5, 0.5 * scale);
  for (const pack of current.packs) {
    const colour = `hsl(${getHue(pack.kind)} 65% 50%)`;
    if (isSelected(pack) && pack.pts.length > 1) joinPack(painter, pack);
    pack.pts.forEach(([x, z], index) => {
      const isOn = selection.some(({ item, point }) => item === pack && (point == null || point === index));
      const rim = !reach || reach.isReached(x, z) ? '#000' : '#ff8a2a';
      fillDot(context, toScreen(x, z), radius, colour);
      context.strokeStyle = isOn ? '#fff' : rim;
      context.lineWidth = isOn ? 2.5 : 1;
      context.stroke();
    });
  }
}

function joinPack({ context, toScreen }, { pts }) {
  const average = index => pts.reduce((sum, point) => sum + point[index], 0) / pts.length;
  const middle = toScreen(average(0), average(1));
  context.strokeStyle = '#ffffff55';
  context.lineWidth = 1;
  for (const point of pts) {
    context.beginPath();
    context.moveTo(...middle);
    context.lineTo(...toScreen(...point));
    context.stroke();
  }
}

export function drawPillars({ context, toScreen }, { minis = [] }) {
  for (const { x, z } of minis.flatMap(({ pillars = [] }) => pillars)) {
    fillDot(context, toScreen(x, z), 3, GUARDIAN);
  }
}

export function drawObjectives(painter, { braziers = [], hallBraziers = [], minis = [] }, creatures) {
  const { context, toScreen, scale } = painter;
  braziers.forEach(brazier => drawSpot(painter, brazier, { colour: '#ff8a2a', radius: 6 }));
  hallBraziers.forEach(brazier => drawSpot(painter, brazier, { colour: '#ff5a14', radius: 5 }));
  for (const guardian of minis) {
    drawSpot(painter, guardian, { colour: GUARDIAN, radius: 8, letter: 'G' });
    if (scale <= NAMES_FROM) continue;
    const [left, top] = toScreen(guardian.x, guardian.z);
    const name = creatures[guardian.kind]?.name || guardian.kind;
    write(context, name, [left, top - 12], { colour: '#e2c8ff', font: '12px Alegreya Sans' });
  }
}

export function drawMarkers(painter, dungeon) {
  for (const [marker, { colour, letter }] of Object.entries(MARKERS)) {
    drawSpot(painter, dungeon[marker], { colour, letter, radius: 8 });
  }
}

function drawSpot({ context, toScreen, isSelected }, item, { colour, radius, letter }) {
  const [left, top] = toScreen(item.x, item.z);
  const isOn = isSelected(item);
  fillDot(context, [left, top], radius, colour);
  context.strokeStyle = isOn ? '#fff' : '#000';
  context.lineWidth = isOn ? 2.5 : 1.2;
  context.stroke();
  if (letter) write(context, letter, [left, top + 3.5], { colour: '#000', font: '700 10px Alegreya Sans' });
}

export function drawChests({ context, toScreen, scale, isSelected }, { chests = [] }) {
  const size = Math.max(6, 0.9 * scale);
  for (const chest of chests) {
    const colour = getChestColour(chest.kind || 'iron');
    drawChest(context, toScreen(chest.x, chest.z), { size, colour, isOn: isSelected(chest) });
  }
}
