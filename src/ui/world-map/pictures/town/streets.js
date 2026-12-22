// Inside the walls on the town's picture: worn grass, cobbled streets, the fountain, the stalls and the town's trees.
import { roadPath, roadSegs } from '../../../../../shared/roads.js';
import { BUILDINGS, PROPS, QUAY_X, STREETS } from '../../../../../shared/world.js';
import { fillCircle, fillEllipse } from '../painter.js';
import { stampConifer, stampLeafyTree } from './plant-stamps.js';

const TOWN_EDGE = 34; // metres from the middle
const STALL_STRIPES = 6;

export const toCssColour = number => '#' + number.toString(16).padStart(6, '0');

const isAtBuilding = (x, z) =>
  BUILDINGS.some(({ cx, cz, w: width, d: depth }) => {
    return Math.abs(x - cx) < width / 2 + 1 && Math.abs(z - cz) < depth / 2 + 1;
  });

export function paintTownGrass(painter) {
  const { context, metre, toMap, ink, random, randomBetween } = painter;
  const [left, top] = toMap(QUAY_X, -TOWN_EDGE);
  context.fillStyle = ink?.grass ?? '#6b6a4c';
  context.fillRect(left, top, (TOWN_EDGE - QUAY_X) * metre, TOWN_EDGE * 2 * metre);
  for (let index = 0; index < 60; index++) {
    const x = randomBetween(QUAY_X + 2, 32);
    const z = randomBetween(-32, 32);
    if (isAtBuilding(x, z)) continue;
    const colour = random() < 0.5 ? 'rgba(70,96,40,0.55)' : 'rgba(110,120,60,0.45)';
    const size = [metre * randomBetween(1, 2.4), metre * randomBetween(0.8, 1.8)];
    fillEllipse(context, colour, toMap(x, z), size);
  }
}

export function paintStreets(painter) {
  const { context, metre, toMap, ink, random } = painter;
  for (const street of STREETS) {
    context.beginPath();
    roadPath(context, street, toMap, metre);
    context.fillStyle = ink?.stone ?? '#a99c80';
    context.fill();
  }
  // specks for the cobbles
  const streets = STREETS.map(roadSegs);
  for (let index = 0; index < 2600; index++) {
    const stretches = streets[index % streets.length];
    const stretch = stretches.length === 1 ? stretches[0] : stretches[Math.floor(random() * stretches.length)];
    const [x, y] = toMap(...pickSpotOnStreet(painter, stretch));
    context.fillStyle = random() < 0.5 ? 'rgba(80,70,55,0.35)' : 'rgba(210,200,175,0.35)';
    context.fillRect(x, y, metre * 0.35, metre * 0.3);
  }
}

// `h` is half the street's width, `n` points across it and `d` along it.
function pickSpotOnStreet({ randomBetween }, { ax, az, bx, bz, nx, nz, dx, dz, h, L: length }) {
  const isStraight = nx === 0 || nz === 0;
  if (isStraight) {
    const [reachX, reachZ] = [Math.abs(nx) * h, Math.abs(nz) * h];
    const x = randomBetween(Math.min(ax, bx) - reachX, Math.max(ax, bx) + reachX);
    return [x, randomBetween(Math.min(az, bz) - reachZ, Math.max(az, bz) + reachZ)];
  }
  const along = randomBetween(0, length);
  const across = randomBetween(-h, h);
  return [ax + dx * along + nx * across, az + dz * along + nz * across];
}

export function paintSquare(painter) {
  paintFountain(painter);
  for (const stall of PROPS.filter(prop => prop.zone === 'town' && prop.type === 'stall')) {
    paintStall(painter, stall);
  }
}

function paintFountain({ context, metre, toMap, ink }) {
  const [x, y] = toMap(0, 0);
  if (ink) {
    ink.stamp('fountain', x, y, metre * 5.2);
    return;
  }
  fillCircle(context, '#7d8a8c', x, y, metre * 2.1);
  fillCircle(context, '#3a7a90', x, y, metre * 1.5);
  fillCircle(context, '#9ad0dc', x - metre * 0.4, y - metre * 0.4, metre * 0.5);
}

function paintStall({ context, metre, toMap }, { x, z, w: width, d: depth, color: colour }) {
  const [left, top] = toMap(x - width / 2, z - depth / 2);
  for (let stripe = 0; stripe < STALL_STRIPES; stripe++) {
    context.fillStyle = stripe % 2 ? '#e8dcc0' : toCssColour(colour);
    const stripeX = left + (stripe * width * metre) / STALL_STRIPES;
    context.fillRect(stripeX, top, (width * metre) / STALL_STRIPES + 0.5, depth * metre);
  }
}

export function paintTownTrees(painter) {
  for (const { zone, type, x, z } of PROPS) {
    if (zone !== 'town' || x >= TOWN_EDGE) continue;
    if (type === 'cypress') stampConifer(painter, ...painter.toMap(x, z), 0.75);
    if (type === 'tree') stampLeafyTree(painter, ...painter.toMap(x, z), 0.75);
  }
}
