// Everyone on the minimap: creatures, other players, and you.
import { ENEMY } from '../../../shared/sim.js';
import { getRiftColour } from '../../render/stones/rift-stone/rift-colours.js';
import { drawDiamond, drawDot, drawPolygon, IS_PAINTED, PIXELS_PER_METRE } from './shapes.js';

const PARTY = { radius: 7, fill: '#5ee07a', edge: '#f4fff0' };
const PLAYER = { radius: 6, fill: '#5ad0ff', edge: '#000' };
const ESCORTED = { radius: 6, fill: '#7ad07a', edge: '#000' };
const PLAIN_CREATURE = { radius: 5, fill: '#e0302a', edge: '#000' }; // the other themes'
const CREATURE = { radius: 4.5, fill: '#d8342a', edge: '#1a0505' };
const ELITE = { radius: 7, fill: '#e04a2a', edge: '#f0c050' };
const PILLAR = { radius: 4.5, fill: '#b890ff', edge: '#2a1050' }; // the Matron's crystals
const BOSS = { radius: 10, fill: '#c0281e', edge: '#ffd36a' };
const BOSS_HEART = { radius: 4, fill: '#ffd36a' };

// Pointing up, from the middle
const ARROW = [
  [0, -13],
  [8, 9],
  [0, 4.5],
  [-8, 9],
];
const ARROW_LOOK = { fill: '#f4d68a', edge: '#1a1206', edgeWidth: 2.5 };
const PLAIN_ARROW = [
  [0, -11],
  [7, 8],
  [0, 4],
  [-7, 8],
];
const PLAIN_ARROW_LOOK = { fill: '#fff', edge: '#000', edgeWidth: 2 };

const SIGHT_LENGTH = 70;
const HALF_SIGHT_ANGLE = 0.55; // radians
const UP = -Math.PI / 2;

let sightLight; // made once

export function drawEveryone(context, zone, everyone, { myId, partyIds }) {
  for (const entity of everyone) {
    const { id, hp, k: kind } = entity.d;
    if (entity.zone !== zone || hp <= 0 || id === myId) continue;
    if (IS_PAINTED && kind === 'rift_stone') {
      drawRiftStone(context, entity, getRiftColour(zone));
      continue;
    }
    const look = pickLook(kind, partyIds.has(id));
    drawDot(context, entity, look);
    if (look === BOSS) drawDot(context, entity, BOSS_HEART);
  }
}

function pickLook(kind, isInParty) {
  if (kind === 'player') return isInParty ? PARTY : PLAYER;
  if (kind === 'escort') return ESCORTED;
  if (!IS_PAINTED) return PLAIN_CREATURE;
  const { boss, still, elite } = ENEMY[kind] ?? {};
  if (boss) return BOSS;
  if (still) return PILLAR;
  return elite ? ELITE : CREATURE;
}

function drawRiftStone(context, { x, z }, colour) {
  context.save();
  context.translate(x * PIXELS_PER_METRE, z * PIXELS_PER_METRE);
  const fill = `#${colour.toString(16).padStart(6, '0')}`;
  drawDiamond(context, { half: 5, fill, edge: '#000', edgeWidth: 2 });
  context.restore();
}

// `turn`: which way you face, in radians.
export function drawYou(context, { x, z }, turn = 0) {
  context.translate(x * PIXELS_PER_METRE, z * PIXELS_PER_METRE);
  context.rotate(Math.PI - turn);
  if (!IS_PAINTED) {
    drawPolygon(context, PLAIN_ARROW, PLAIN_ARROW_LOOK);
    return;
  }
  drawSight(context);
  drawPolygon(context, ARROW, ARROW_LOOK);
}

// A soft cone of light ahead of you.
function drawSight(context) {
  if (!sightLight) {
    sightLight = context.createRadialGradient(0, 0, 4, 0, 0, SIGHT_LENGTH);
    sightLight.addColorStop(0, 'rgba(255,236,180,0.32)');
    sightLight.addColorStop(1, 'rgba(255,236,180,0)');
  }
  context.fillStyle = sightLight;
  context.beginPath();
  context.moveTo(0, 0);
  context.arc(0, 0, SIGHT_LENGTH, UP - HALF_SIGHT_ANGLE, UP + HALF_SIGHT_ANGLE);
  context.closePath();
  context.fill();
}
