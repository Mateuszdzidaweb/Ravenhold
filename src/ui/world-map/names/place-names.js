// Which names are on the map, the most important first: each takes the room it needs from those after it.
import { CAVE, DUNGEONS, GLACIER } from '../../../../shared/dungeon.js';
import { hasHome } from '../../../../shared/quests.js';
import { PORTALS, QUAY_X, REGIONS, ZONES } from '../../../../shared/world.js';
import { findPlaceAtHouse } from '../house.js';
import { describeDwellers } from '../region-notes.js';
import { createNamePlates, writeName } from './name-plates.js';

const GOLD_LOOK = { colour: '#f0d08a', noteColour: '#e2d2a8' };
const REGION_LOOK = { colour: '#f3e6c4', noteColour: '#e2d2a8' };
const ROCK_LOOK = { colour: '#f3c8a4', noteColour: '#e2b890' };
const ICE_LOOK = { colour: '#c8e4f8', noteColour: '#a8cce8' };

const SMALL_ROOM = 8; // metres across: named only when zoomed in

export function drawNames(frame, player, questPlayer, isPreview) {
  const { context, zone, scale, ratio, toScreen } = frame;
  const { minX, maxX, minZ, maxZ } = ZONES[zone].bounds;
  const [left, top] = toScreen(minX, minZ);
  const [right, bottom] = toScreen(maxX, maxZ);
  const [x, y] = toScreen(player.x, player.z);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  const names = {
    ...frame,
    top,
    size: Math.max(12, Math.min(19, (scale / ratio) * 2.75)) * ratio,
    place: createNamePlates(frame, { left, right, top, bottom }, isPreview ? null : { x, y }),
  };
  if (DUNGEONS[zone]) nameRooms(names, DUNGEONS[zone]);
  else nameTown(names, questPlayer);
}

function nameRooms({ place, size, scale, zoomLevel, toScreen }, { polys = [], rooms }) {
  const named = new Set();
  for (const room of [...polys, ...rooms]) {
    if (!room.name && !room.id) continue;
    const name = room.name || createRoomName(room.id);
    const isTooSmall = !zoomLevel && room.r < SMALL_ROOM && room.id !== 'throne';
    if (named.has(name) || isTooSmall) continue;
    const [x, y] = toScreen(room.x, room.z);
    const look = { size: size * 0.85, colour: '#fff0ce' };
    if (place(name, null, x, y - room.r * scale - size, look)) named.add(name);
  }
}

// "frost_hall" -> "Frost Hall"
const createRoomName = id => id.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());

function nameTown(names, questPlayer) {
  const { place, size, zoomLevel, toScreen } = names;
  place('Ravenhold', null, ...toScreen(0, -26.5), { size: size * 1.15, colour: '#f6e8c4' });
  if (hasHome(questPlayer)) {
    const house = findPlaceAtHouse(-4.4);
    const [x, y] = toScreen(house.x, house.z);
    place('Your House', 'STASH', x, y + size * 0.45, { ...GOLD_LOOK, size: size * 0.72 });
  }
  const exchange = PORTALS.find(({ id }) => id === 'market-in');
  if (exchange && zoomLevel) {
    place('The Exchange', null, ...toScreen(exchange.x, exchange.z - 2.7), { ...GOLD_LOOK, size: size * 0.72 });
  }
  nameDungeons(names);
  nameRegions(names);
  nameHarbour(names);
}

function nameDungeons({ place, size, top, toScreen }) {
  const [caveX, caveY] = toScreen(CAVE.mouth.x, CAVE.mouth.z);
  const isAtTop = caveY - top < size * 3;
  const y = caveY + (isAtTop ? size * 2.3 : -size * 2.3);
  place(CAVE.name, 'DUNGEON · YOUR LEVEL', caveX, y, { ...ROCK_LOOK, size });
  // those made in the map editor
  for (const dungeon of Object.values(DUNGEONS)) {
    if (dungeon === CAVE || dungeon === GLACIER) continue;
    const note = dungeon.minLevel > 1 ? `DUNGEON · LEVEL ${dungeon.minLevel}+` : 'DUNGEON · YOUR LEVEL';
    const look = dungeon.theme === 'ice' ? ICE_LOOK : ROCK_LOOK;
    place(dungeon.name, note, ...toScreen(dungeon.mouth.x, dungeon.mouth.z - 5), { ...look, size });
  }
  const glacier = toScreen(GLACIER.mouth.x - 6, GLACIER.mouth.z - 6);
  place(GLACIER.name, `DUNGEON · LEVEL ${GLACIER.minLevel}+`, ...glacier, { ...ICE_LOOK, size });
}

// The smallest first: a small place has fewer spots that still point at it.
function nameRegions({ place, size, toScreen }) {
  const regions = [...REGIONS].sort((first, second) => first.r - second.r);
  for (const region of regions) {
    // lx, lz: how far its name stands from its middle
    const [x, y] = toScreen(region.x + (region.lx || 0), region.z + (region.lz || 0) - 4);
    place(region.name, describeDwellers(region).toUpperCase(), x, y, { ...REGION_LOOK, size });
  }
}

// Written up the water, without a plate.
function nameHarbour({ context, size, toScreen }) {
  context.save();
  context.translate(...toScreen(QUAY_X - 5, -42));
  context.rotate(-Math.PI / 2);
  context.letterSpacing = `${size * 0.25}px`;
  writeName(context, 'The Harbour', 0, 0, { size: size * 0.8, colour: '#d8e6e4', weight: 500 });
  context.letterSpacing = '0px';
  context.restore();
}
