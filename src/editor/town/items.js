// The items on the town map: where they are, how big, what they are called, and which one is at a spot.
import { REGION_KINDS } from '../../../shared/maps/region-kinds.js';
import { onRoad } from '../../../shared/roads.js';
import { roundPlace } from '../values.js';
import { isInTown, isRoad, ROADS } from './lists.js';

// Rough sizes of decoration on the ground: its radius in metres, before its own size `s`.
const DECOR_RADIUS = {
  tent: 2.2,
  campfire: 0.9,
  barrel: 0.45,
  crate: 0.5,
  cart: 1.4,
  wolf_den: 2.2,
  deer_carcass: 1.1,
  claw_tree: 1.6,
  fallen_log: 1.8,
  anvil: 0.5,
  bench: 0.8,
  berry_bush: 1,
};

const TOP_FIRST = ['enemySpawns', 'chestSpots', 'props', 'decor', 'buildings', 'regions', 'streets', 'dirtPaths'];

export function getPlace(list, item) {
  if (list === 'buildings') return { x: item.cx, z: item.cz };
  if (!isRoad(list)) return { x: item.x, z: item.z };
  const [x, z] = item.pts[item.pts.length >> 1];
  return { x, z };
}

export function setPlace(list, item, x, z) {
  const place = { x: roundPlace(x), z: roundPlace(z) };
  if (list === 'buildings') Object.assign(item, { cx: place.x, cz: place.z });
  else Object.assign(item, place);
}

export function getRadius(list, item) {
  if (list === 'decor') return (DECOR_RADIUS[item.type] || 1) * (item.s || 1);
  if (list === 'chestSpots') return 0.6;
  if (list === 'enemySpawns') return 0.55;
  return list === 'props' && item.shape === 'c' ? item.r : 0;
}

// Moves a selected thing, a whole road or one of its points by (dx, dz) from where `before`, a copy of it, was.
export function moveFrom(before, { list, item, point }, dx, dz) {
  const move = ([x, z]) => [roundPlace(x + dx), roundPlace(z + dz)];
  if (point != null) {
    item.pts[point] = move(before.pts[point]);
  } else if (isRoad(list)) {
    item.pts = before.pts.map(move);
  } else {
    const { x, z } = getPlace(list, before);
    setPlace(list, item, x + dx, z + dz);
  }
}

// `scale`: pixels per metre. Thin things get a few pixels more to click on.
function isAt(list, item, x, z, scale) {
  if (isRoad(list)) return onRoad(item, x, z, Math.max(0.3, 4 / scale));
  if (list === 'buildings') return isInBox(x - item.cx, z - item.cz, item, 0);
  if (list === 'props' && item.shape === 'r') return isInBox(x - item.x, z - item.z, item, 0.1);
  const distance = Math.hypot(x - item.x, z - item.z);
  if (list !== 'regions') return distance <= Math.max(0.45, getRadius(list, item));
  const isMiddle = distance < Math.max(1.5, 9 / scale);
  const isRim = Math.abs(distance - item.r) < 6 / scale;
  return isMiddle || isRim;
}

const isInBox = (dx, dz, { w, d }, margin) => Math.abs(dx) <= w / 2 + margin && Math.abs(dz) <= d / 2 + margin;

// The topmost item at a spot, as { list, item }, or null.
export function findItemAt({ map, layers }, x, z, scale) {
  for (const list of TOP_FIRST) {
    if (!layers[isRoad(list) ? 'paths' : list]) continue;
    const item = map[list].findLast(
      candidate => (list !== 'props' || isInTown(candidate)) && isAt(list, candidate, x, z, scale),
    );
    if (item) return { list, item };
  }
  return null;
}

// `creatures`: what each kind of creature is (`name`, `hp`, ...).
export function getLabel(list, item, creatures) {
  if (isRoad(list)) {
    return `${ROADS[list].name}${item.id ? ` ${item.id}` : ''} (${item.w} m, ${item.pts.length} points)`;
  }
  switch (list) {
    case 'regions':
      return `Region: ${item.name} · ${REGION_KINDS[item.kind] || item.kind} ${item.lvl[0]}–${item.lvl[1]}`;
    case 'buildings':
      return `Building: ${item.name || item.id}`;
    case 'props':
      return `Prop: ${item.type}`;
    case 'decor':
      return `Decoration: ${item.type}`;
    case 'chestSpots':
      return `Chest spot (${item.kind})`;
    default:
      return `${creatures[item.kind]?.name || item.kind} (pack ${item.pack || '–'})`;
  }
}

export function matchesSearch(list, item, search) {
  const words = [item.type, item.kind, item.pack, item.id, item.name, ROADS[list]?.name];
  return words.some(word => word && String(word).toLowerCase().includes(search));
}

export const isInRegion = (region, { x, z }) => Math.hypot(x - region.x, z - region.z) < region.r;
