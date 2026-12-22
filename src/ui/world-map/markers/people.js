// The people on the map: other players, those being escorted, and you. Creatures are left off: the regions' names say
// what lives where.
import { drawPersonName, fillCircle, strokeCircle } from './shapes.js';

const PARTY = { radius: 7.5, fill: '#5ee07a', edge: '#f4fff0' };
const ESCORTED = { radius: 5.5, fill: '#7ad07a', edge: '#00141e' };
const PLAYER = { radius: 5.5, fill: '#4ab8ff', edge: '#00141e' };
const PARTY_NAME = { size: 13, baseline: 'bottom', edge: 'rgba(6,14,4,0.9)', colour: '#b8f5a8' };

// Pointing up, in CSS pixels from the middle of your marker
const ARROW = [
  [0, -9],
  [7, 7],
  [0, 3],
  [-7, 7],
];
const ARROW_SHADED_HALF = ARROW.slice(0, 3);

// `everyone` is each creature and player around: { id, k: kind, n: name, hp, zone, x, z }.
export function drawPeople(frame, everyone, playerId, partyIds) {
  const { context, zone, ratio, toScreen, drawOnTop } = frame;
  for (const { id, k: kind, n: name, hp, zone: theirZone, x, z } of everyone) {
    const isPerson = kind === 'player' || kind === 'escort';
    if (!isPerson || theirZone !== zone || hp <= 0 || id === playerId) continue;
    const place = toScreen(x, z);
    const isInParty = partyIds.has(id);
    const look = pickLook(kind, isInParty);
    fillCircle(context, look.fill, place, look.radius * ratio);
    strokeCircle(context, look.edge, place, look.radius * ratio, 2 * ratio);
    if (isInParty && name) {
      drawOnTop(() => drawPersonName(frame, name, [place[0], place[1] - 10 * ratio], PARTY_NAME));
    }
  }
}

function pickLook(kind, isInParty) {
  if (isInParty) return PARTY;
  return kind === 'escort' ? ESCORTED : PLAYER;
}

// A gold-rimmed medallion with an arrow that points the way you face.
export function drawYou({ context, ratio, pulse, toScreen }, { x, z, rot: turn = 0 }) {
  const place = toScreen(x, z);
  const radius = 13 * ratio;
  strokeCircle(context, `rgba(255,230,160,${0.55 - pulse * 0.45})`, place, radius + (5 + pulse * 6) * ratio, 2 * ratio);
  fillCircle(context, '#1c140a', place, radius);
  strokeCircle(context, '#e8c060', place, radius, 2.6 * ratio);
  context.save();
  context.translate(...place);
  context.rotate(Math.PI - turn);
  context.scale(ratio, ratio);
  fillShape(context, '#fbf6ea', ARROW);
  fillShape(context, '#c8bca4', ARROW_SHADED_HALF);
  context.restore();
}

function fillShape(context, colour, corners) {
  context.fillStyle = colour;
  context.beginPath();
  for (const [x, y] of corners) {
    context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
}
