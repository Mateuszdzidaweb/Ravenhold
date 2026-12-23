// A new dungeon to start from: three rooms in a row joined by tunnels, a pack in the middle one and the boss in the
// last. Its door is near the town's gate.
import { growBounds } from './bounds.js';

// Every zone has a stretch of the coordinates of its own. New ones go east of all the others.
const FIRST_FREE_X = 930;
const GAP = 60;

const THEMES = {
  cave: { name: 'New Cave', key: 'new_cave', creature: 'cave_wolf' },
  ice: { name: 'New Ice Dungeon', key: 'new_ice_dungeon', creature: 'shard_golem', isOutdoor: true },
};

export function createNewDungeon(dungeons, theme) {
  const { name, key: base, creature, isOutdoor } = THEMES[theme];
  const furthest = Math.max(FIRST_FREE_X, ...dungeons.map(({ bounds }) => bounds.maxX));
  const left = Math.ceil((furthest + GAP) / 10) * 10;
  const key = getFreeKey(
    dungeons.map(dungeon => dungeon.key),
    base,
  );
  const dungeon = {
    key,
    zone: key,
    name,
    theme,
    minLevel: 1,
    ...(isOutdoor && { outdoor: true }),
    start: { x: left + 21, z: 0 },
    exit: { x: left + 16, z: 0 },
    mouth: { x: 60, z: 60 },
    outside: { x: 60, z: 63 },
    boss: { kind: 'hollow_king', x: left + 92, z: 0, up: 2 },
    ...createShapes(left),
    packs: [createFirstPack(left, creature)],
  };
  growBounds(dungeon);
  return dungeon;
}

const createShapes = left => ({
  rooms: [
    { id: 'entry', x: left + 20, z: 0, r: 7 },
    { id: 'hall', x: left + 52, z: 4, r: 10 },
    { id: 'throne', x: left + 88, z: 0, r: 13, arena: true },
  ],
  tunnels: [
    { x1: left + 25, z1: 1, x2: left + 44, z2: 3, w: 4.5 },
    { x1: left + 60, z1: 3, x2: left + 77, z2: 1, w: 4.5 },
  ],
});

const createFirstPack = (left, kind) => ({
  kind,
  pack: 'hall',
  pts: [
    [left + 50, 2],
    [left + 54, 3],
    [left + 52, 7],
    [left + 49, 6],
    [left + 55, 6],
  ],
});

// 'new_cave', then 'new_cave_2'...
function getFreeKey(taken, base) {
  if (!taken.includes(base)) return base;
  let number = 2;
  while (taken.includes(`${base}_${number}`)) number++;
  return `${base}_${number}`;
}
