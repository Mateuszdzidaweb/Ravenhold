// The places on the map: traders, waystones, your house and its stash, the dungeons and the doors.
import { CAVE, DUNGEONS } from '../../../../shared/dungeon.js';
import { PORTALS, STASH, VENDORS } from '../../../../shared/world.js';
import { litWays, WAYSTONES } from '../../../../shared/waystones.js';
import { findPlaceAtHouse } from '../house.js';
import { splitTitle } from '../region-notes.js';
import { drawBadge } from './shapes.js';

const TRADES = {
  gear: 'Trader · weapons and armour',
  potions: 'Trader · potions',
  gems: 'Trader · swaps three skill gems for a new one',
  books: 'Trader · skill books',
  market: 'The Exchange · buy and sell with other players',
};

const TRADER_BADGE = {
  kind: 'bag',
  size: 15,
  radius: 10,
  back: 'rgba(8,24,22,0.75)',
  fill: '#4ec8b0',
  edge: '#06201c',
  detail: '#063a32',
};
const GOLD_BADGE = { radius: 12, back: 'rgba(40,24,6,0.8)', fill: '#f0c060', edge: '#2a1600', detail: '#5a3a10' };
const HOUSE_BADGE = { ...GOLD_BADGE, kind: 'house', size: 17 };
const STASH_BADGE = { ...GOLD_BADGE, kind: 'chest', size: 16 };
const WAYSTONE_BADGE = { kind: 'waystone', size: 15, radius: 11, edge: '#06101c' };
const LIT_BADGE = { ...WAYSTONE_BADGE, back: 'rgba(8,20,40,0.82)', fill: '#6ab0ff' };
const UNLIT_BADGE = { ...WAYSTONE_BADGE, back: 'rgba(20,20,22,0.7)', fill: '#7a7f86' };

export function drawTraders(frame) {
  for (const trader of VENDORS) {
    if (trader.kind === 'board') continue;
    const isInExchange = trader.kind === 'market';
    if (!isInExchange && trader.zone && trader.zone !== 'town') continue;
    // the broker stands inside: marked at the Exchange's door
    const place = isInExchange ? PORTALS.find(({ id }) => id === 'market-in') : trader;
    drawBadge(frame, frame.toScreen(place.x, place.z), TRADER_BADGE);
    frame.addSpot(place, 12, trader.name, TRADES[trader.kind] || 'Trader');
  }
}

// Blue once lit: you can travel to it then.
export function drawWaystones(frame, player) {
  const litOnes = litWays(player);
  for (const waystone of WAYSTONES) {
    const isLit = litOnes.includes(waystone);
    drawBadge(frame, frame.toScreen(waystone.x, waystone.z), isLit ? LIT_BADGE : UNLIT_BADGE);
    const note = isLit ? 'Lit · travel here from any lit waystone' : 'Not lit yet · touch it to light it';
    frame.addSpot(waystone, 12, `${waystone.name} waystone`, note);
  }
}

export function drawHouse(frame) {
  const place = findPlaceAtHouse(1.2);
  drawBadge(frame, frame.toScreen(place.x, place.z), HOUSE_BADGE);
  frame.addSpot(place, 13, 'Your house', 'Your stash is inside');
}

export function drawStash(frame) {
  drawBadge(frame, frame.toScreen(STASH.x, STASH.z), STASH_BADGE);
  frame.addSpot(STASH, 13, 'Your stash', 'Items kept here are safe');
}

// The dungeons are on the picture already; this only names them under the pointer.
export function addDungeonSpots({ addSpot }) {
  for (const dungeon of Object.values(DUNGEONS)) {
    const hasOwnLevel = dungeon !== CAVE && dungeon.minLevel > 1;
    const note = hasOwnLevel ? `Dungeon · level ${dungeon.minLevel}+` : 'Dungeon · scales to your level';
    addSpot(dungeon.mouth, 14, dungeon.name, note);
  }
}

export function drawDoors(frame, getZoneTitle) {
  const { context, zone, ratio, toScreen, addSpot } = frame;
  for (const door of PORTALS) {
    if (door.zone !== zone || door.id === 'home-in') continue;
    const [x, y] = toScreen(door.x, door.z);
    context.fillStyle = '#c9a24a';
    context.strokeStyle = '#1a1206';
    context.lineWidth = 2 * ratio;
    context.beginPath();
    context.roundRect(x - 4 * ratio, y - 6 * ratio, 8 * ratio, 11 * ratio, [4 * ratio, 4 * ratio, 0, 0]);
    context.fill();
    context.stroke();
    if (door.to === 'town') addSpot(door, 9, 'Way out', 'Back to Ravenhold');
    else if (!DUNGEONS[door.to]) addSpot(door, 9, splitTitle(getZoneTitle(door.to))[0], 'Door · click to walk there');
  }
}
