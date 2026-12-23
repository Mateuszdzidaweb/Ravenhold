// The places on the minimap: your house and stash, doors, waystones, town portals and treasure chests.
import { hasHome } from '../../../shared/quests.js';
import { litWays, WAYSTONES } from '../../../shared/waystones.js';
import { PORTALS, STASH } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { findPlaceAtHouse } from '../world-map/house.js';
import { drawDisc, drawDot, PIXELS_PER_METRE } from './shapes.js';

// Drawings on a square of 24
const HOUSE = new Path2D('M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z');
const CHEST = new Path2D('M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z');

const BADGE = { radius: 17, fill: 'rgba(40,24,6,0.85)', edge: '#c9a24a', edgeWidth: 2 };
const DOOR = { radius: 7, fill: '#c9a24a', edge: '#000' };
const LIT_WAYSTONE = { radius: 6, fill: '#6ab0ff', edge: '#0a1420' };
const UNLIT_WAYSTONE = { ...LIT_WAYSTONE, fill: '#5a5f66' };
const YOUR_PORTAL = { radius: 8, fill: '#3a8cff', edge: '#d8ecff' };
const SOMEONES_PORTAL = { radius: 6, fill: '#6a5ac8', edge: '#d8ecff' };

const placeAtHouse = findPlaceAtHouse(1.2);

// Only once it is yours.
export function drawHouse(context, zone, player) {
  if (zone === 'town' && hasHome(player)) drawBadge(context, placeAtHouse, HOUSE);
}

export function drawStash(context, zone) {
  if (zone === STASH.zone) drawBadge(context, STASH, CHEST);
}

// Upright, whichever way the map turns.
function drawBadge(context, { x, z }, drawing) {
  context.save();
  context.translate(x * PIXELS_PER_METRE, z * PIXELS_PER_METRE);
  context.rotate(-THEME.camera.yaw);
  drawDisc(context, 0, 0, BADGE);
  context.scale(1.05, 1.05);
  context.translate(-12, -12.5);
  context.lineJoin = 'round';
  context.lineWidth = 3.5;
  context.strokeStyle = '#1a0e02';
  context.stroke(drawing);
  context.fillStyle = '#f0c060';
  context.fill(drawing);
  context.restore();
}

export function drawDoors(context, zone) {
  for (const door of PORTALS) {
    if (door.zone === zone && door.id !== 'home-in') drawDot(context, door, DOOR);
  }
}

export function drawWaystones(context, player) {
  const litOnes = litWays(player);
  for (const waystone of WAYSTONES) {
    drawDot(context, waystone, litOnes.includes(waystone) ? LIT_WAYSTONE : UNLIT_WAYSTONE);
  }
}

// `portals`: as the server sends them (describeTownPortal, shared/sim/snapshots.js).
export function drawTownPortals(context, zone, portals, myId) {
  for (const [ownerId, , itsZone, x, z] of portals) {
    if (itsZone === zone) drawDot(context, { x, z }, ownerId === myId ? YOUR_PORTAL : SOMEONES_PORTAL);
  }
}

export function drawChests(context, zone, chests) {
  for (const chest of chests) {
    if (chest.zn === zone && !chest.open) drawChest(context, chest);
  }
}

function drawChest(context, { x, z }) {
  const left = x * PIXELS_PER_METRE - 5;
  const top = z * PIXELS_PER_METRE - 4;
  context.fillStyle = '#e8b84a';
  context.strokeStyle = '#2a1600';
  context.lineWidth = 2;
  context.strokeRect(left, top, 10, 8);
  context.fillRect(left, top, 10, 8);
  context.fillStyle = '#5a3a10';
  context.fillRect(left, top + 3, 10, 1.5);
}
