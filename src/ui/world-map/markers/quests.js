// Quests on the town's map: where to go for them, and who gives them.
import { npcQuests, QUEST_NPCS, questState, stepOf } from '../../../../shared/quests.js';
import { questTargets } from '../../../../shared/world.js';
import { fillCircle } from './shapes.js';

const MAIN_COLOUR = '255,214,96'; // gold for the main story
const SIDE_COLOUR = '214,222,232'; // silver for side missions
const DARK_BROWN = '#2a1600';
const DASHES = [7, 5]; // CSS pixels
const DASH_SPEED = 12; // CSS pixels a second

const createPulsing = (colour, pulse) => `rgba(${colour},${0.6 + 0.4 * pulse})`;

export function drawQuests(frame, player) {
  drawEscortRoutes(frame, player);
  drawTargets(frame, player);
  for (const [id, giver] of Object.entries(QUEST_NPCS)) {
    drawGiver(frame, giver, npcQuests(player, id));
  }
}

function strokeDashed({ context, ratio, time }, colour, width) {
  context.strokeStyle = colour;
  context.lineWidth = width * ratio;
  context.setLineDash(DASHES.map(length => length * ratio));
  context.lineDashOffset = -time * DASH_SPEED * ratio;
  context.stroke();
  context.setLineDash([]);
}

function drawEscortRoutes(frame, player) {
  const { context, toScreen, pulse } = frame;
  for (const id of Object.keys(player.qstate || {})) {
    if (questState(player, id) !== 'active') continue;
    const step = stepOf(player, id);
    if (step?.type !== 'escort') continue;
    context.beginPath();
    for (const [x, z] of step.path) {
      context.lineTo(...toScreen(x, z));
    }
    strokeDashed(frame, createPulsing(MAIN_COLOUR, pulse), 3);
  }
}

// A ring round each place, and a pin over it; the first pin of a quest carries its name.
function drawTargets(frame, player) {
  const { toScreen, scale, ratio, pulse, drawOnTop } = frame;
  const named = new Set();
  for (const target of questTargets(player)) {
    const isHunt = target.kind === 'hunt';
    const radius = isHunt ? target.r * scale * 0.95 : Math.max(target.r * scale, 12 * ratio);
    drawRing(frame, target, radius, createPulsing(target.main ? MAIN_COLOUR : SIDE_COLOUR, pulse));
    const [x, y] = toScreen(target.x, target.z);
    const pinY = y - (isHunt ? radius : 12 * ratio);
    const isFirst = !named.has(target.q);
    named.add(target.q);
    drawOnTop(() => {
      drawPin(frame, x, pinY);
      if (isFirst) drawPlate(frame, target.title, isHunt ? '' : target.label, [x, pinY - 30 * ratio]);
    });
  }
}

function drawRing(frame, { x, z }, radius, colour) {
  const { context, toScreen, ratio } = frame;
  const [middleX, middleY] = toScreen(x, z);
  context.beginPath();
  context.arc(middleX, middleY, Math.max(11 * ratio, radius), 0, 7);
  context.strokeStyle = 'rgba(0,0,0,0.6)';
  context.lineWidth = 5 * ratio;
  context.stroke();
  strokeDashed(frame, colour, 2.5);
}

// Its point is at x, y.
function drawPin({ context, ratio }, x, y) {
  context.save();
  context.translate(x, y);
  context.scale(ratio, ratio);
  context.beginPath();
  context.moveTo(0, 0);
  context.bezierCurveTo(-3, -6, -9, -10, -9, -17);
  context.arc(0, -17, 9, Math.PI, 0);
  context.bezierCurveTo(9, -10, 3, -6, 0, 0);
  context.closePath();
  context.shadowColor = 'rgba(0,0,0,0.7)';
  context.shadowBlur = 4;
  context.shadowOffsetY = 2;
  const gold = context.createLinearGradient(-9, -26, 9, 0);
  gold.addColorStop(0, '#fff0b0');
  gold.addColorStop(1, '#d89418');
  context.fillStyle = gold;
  context.fill();
  context.shadowColor = 'transparent';
  context.strokeStyle = DARK_BROWN;
  context.lineWidth = 1.6;
  context.stroke();
  fillCircle(context, DARK_BROWN, [0, -17], 3.6);
  context.restore();
}

// A quest's name, and what to do there under it if there is something to say. Its foot is at `y`.
function drawPlate({ context, ratio }, title, note, [x, y]) {
  const titleFont = `700 ${11 * ratio}px Cinzel, Georgia, serif`;
  const noteFont = `italic ${11 * ratio}px 'IM Fell English', Georgia, serif`;
  context.font = titleFont;
  const titleWidth = context.measureText(title).width;
  context.font = noteFont;
  const noteWidth = note ? context.measureText(note).width : 0;
  const width = Math.max(titleWidth, noteWidth) + 14 * ratio;
  const height = (note ? 30 : 18) * ratio;
  const left = Math.max(4 * ratio, Math.min(context.canvas.width - width - 4 * ratio, x - width / 2));
  const top = y - height;
  context.fillStyle = 'rgba(20,14,6,0.88)';
  context.strokeStyle = 'rgba(232,192,96,0.85)';
  context.lineWidth = 1.2 * ratio;
  context.beginPath();
  context.roundRect(left, top, width, height, 4 * ratio);
  context.fill();
  context.stroke();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffe2a0';
  context.font = titleFont;
  context.fillText(title, left + width / 2, top + 9.5 * ratio);
  if (!note) return;
  context.fillStyle = '#e0d2b0';
  context.font = noteFont;
  context.fillText(note, left + width / 2, top + 22 * ratio);
}

// "!" for a quest to offer, "?" for one to hand in.
function drawGiver({ context, toScreen, ratio, addSpot }, giver, quests) {
  const isReady = quests.some(({ kind }) => kind === 'turnin');
  if (!isReady && !quests.some(({ kind }) => kind === 'offer')) return;
  const [x, y] = toScreen(giver.x, giver.z);
  const radius = 8 * ratio;
  fillCircle(context, '#1a1206', [x, y], radius + 2 * ratio);
  const gold = context.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  gold.addColorStop(0, '#fff2b0');
  gold.addColorStop(1, '#e8a820');
  fillCircle(context, gold, [x, y], radius);
  context.font = `700 ${12 * ratio}px Georgia, serif`;
  context.fillStyle = DARK_BROWN;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(isReady ? '?' : '!', x, y + ratio);
  addSpot(giver, 11, giver.name, isReady ? 'A quest to hand in' : 'Has a quest for you');
}
