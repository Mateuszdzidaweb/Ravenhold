// Where each kind of creature lives, read from the map and the dungeons: one moved in the map editor moves here too.
import { ENEMY } from '../../../shared/bestiary.js';
import { DUNGEONS } from '../../../shared/dungeon.js';
import { ENEMY_SPAWNS, REGIONS } from '../../../shared/world.js';

// Places on the map that aren't regions (docs/design/world.md). Metres.
const LANDMARKS = [
  { name: 'The old battlefield', x: 118, z: 10, radius: 15 },
  { name: 'The burned hamlet', x: 83, z: 34, radius: 13 },
  { name: 'The old graveyard', x: 137, z: -86, radius: 13 },
  { name: 'The ruined shrine', x: 116, z: -86, radius: 9 },
  { name: 'The ruined watchtower', x: 135, z: -62, radius: 12 },
];
const NEAR_REGION = 2.6; // times its radius: further out is just the wilds

const wildPlaces = countWildPlaces(); // kind → { name of a place: how many }
const dungeonPlaces = findDungeonPlaces(); // kind → [{ dungeon, role }]

// Every kind that can be met, in the bestiary's order.
export const CREATURES = Object.keys(ENEMY).filter(
  kind => (wildPlaces[kind] || dungeonPlaces[kind]) && !ENEMY[kind].stone && !ENEMY[kind].still,
);

// The names of the places in the wilds where it lives, the most crowded first.
export function wildPlacesOf(kind) {
  return Object.entries(wildPlaces[kind] ?? {})
    .sort(([, count], [, otherCount]) => otherCount - count)
    .map(([name]) => name);
}

// The dungeons it lives in, and its `role` there ('' for one of many).
export const dungeonPlacesOf = kind => dungeonPlaces[kind] ?? [];

// What a spot on the map is called: the landmark it is in, else the nearest region.
export function placeName(x, z) {
  const landmark = LANDMARKS.find(place => Math.hypot(x - place.x, z - place.z) < place.radius);
  if (landmark) return landmark.name;
  let nearest = null;
  let nearestDistance = NEAR_REGION;
  for (const region of REGIONS) {
    const distance = Math.hypot(x - region.x, z - region.z) / region.r;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = region;
    }
  }
  return nearest?.name ?? 'The Wilds';
}

function countWildPlaces() {
  const places = {};
  for (const { kind, x, z } of ENEMY_SPAWNS) {
    if (!ENEMY[kind]) continue;
    const name = placeName(x, z);
    places[kind] ??= {};
    places[kind][name] = (places[kind][name] ?? 0) + 1;
  }
  return places;
}

function findDungeonPlaces() {
  const places = {};
  for (const dungeon of Object.values(DUNGEONS)) {
    for (const kind of creaturesIn(dungeon)) {
      places[kind] ??= [];
      places[kind].push({ dungeon, role: roleIn(dungeon, kind) });
    }
  }
  return places;
}

// Every creature named anywhere in the dungeon's description: its rooms, guards, bosses and those they call.
function creaturesIn(part, kinds = new Set()) {
  if (!part || typeof part !== 'object') return kinds;
  if (ENEMY[part.kind]) kinds.add(part.kind);
  for (const inner of Object.values(part)) {
    creaturesIn(inner, kinds);
  }
  return kinds;
}

function roleIn({ boss, minis }, kind) {
  if (boss?.kind === kind) return 'its boss, at the very end';
  const guardian = minis?.find(mini => mini.kind === kind);
  if (!guardian) return '';
  return guardian.place ? `guards the ${guardian.place.replace(/^the /i, '')}` : 'guards a Frost Rune';
}
