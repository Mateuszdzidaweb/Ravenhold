// What is wrong with the edited dungeon: things in the rock or out of reach, and what can't be saved. Each problem is
// { text, isBad }, with the `part` it is about, if there is one.
import { insideDungeon } from '../../../shared/dshape.js';
import { MARKERS, NAMES, OBJECTIVES } from './lists.js';
import { getMarker } from './parts.js';

const NEAR_DOOR = 10; // metres

// Room to stand, in metres: how far from the rock each must be.
const MARKER_ROOM = 0.3;
const CHEST_ROOM = 0.5;

export function findDungeonProblems(editor) {
  const { dungeons, saving } = editor;
  const dungeon = dungeons.current;
  const reach = dungeons.updateReach();
  return [
    ...findBlockedDoor(dungeon, editor),
    ...[...saving.findDungeonErrors()].reverse().map(error => ({ text: `Can't save: ${error}`, isBad: true })),
    ...findMarkerProblems(dungeon, reach),
    ...findCreatureProblems(dungeon, reach, editor.creatures),
    ...findThingProblems(dungeon, reach),
    ...findGroundProblems(dungeon, reach),
    ...findCreaturesAtDoor(dungeon, editor.map),
  ];
}

// The door is on the town map.
function findBlockedDoor({ mouth, outside }, { walkable }) {
  const isOpen = [mouth, outside].every(({ x, z }) => walkable.getState(x, z) === 'open');
  const text = "Its door on the main map is blocked or can't be reached (Pick on the main map)";
  return isOpen ? [] : [{ text, isBad: true }];
}

function findCreaturesAtDoor({ mouth }, { enemySpawns }) {
  const near = enemySpawns.filter(({ x, z }) => Math.hypot(x - mouth.x, z - mouth.z) < NEAR_DOOR).length;
  if (!near) return [];
  const creatures = `${near} wild creature${near === 1 ? '' : 's'}`;
  const text = `${creatures} spawn within 10 m of its door on the main map: you'd come out into a fight`;
  return [{ text, isBad: false }];
}

function findMarkerProblems(dungeon, reach) {
  const isOnGround = ({ x, z }) => insideDungeon(dungeon, x, z, MARKER_ROOM);
  const isReached = ({ x, z }) => reach.isReached(x, z);
  const describe = (marker, problem) => ({
    text: `${MARKERS[marker].name} ${problem}`,
    isBad: true,
    part: getMarker(dungeon, marker),
  });
  const { boss, exit } = dungeon;
  return [
    ...Object.keys(MARKERS)
      .filter(marker => !isOnGround(dungeon[marker]))
      .map(marker => describe(marker, "isn't on walkable ground")),
    ...(isReached(boss) ? [] : [describe('boss', "can't be reached from the start")]),
    ...(isReached(exit) || !isOnGround(exit) ? [] : [describe('exit', "can't be reached from the start")]),
  ];
}

function findCreatureProblems(dungeon, reach, creatures) {
  const problems = [];
  for (const item of dungeon.packs) {
    const name = `${creatures[item.kind]?.name || item.kind} (pack ${item.pack})`;
    item.pts.forEach(([x, z], point) => {
      const isInRock = !insideDungeon(dungeon, x, z, 0);
      if (!isInRock && reach.isReached(x, z)) return;
      const problem = isInRock ? 'is in the rock' : "can't be reached";
      problems.push({ text: `${name} ${problem}`, isBad: true, part: { list: 'packs', item, point } });
    });
  }
  return problems;
}

function findThingProblems(dungeon, reach) {
  const chests = (dungeon.chests || [])
    .filter(({ x, z }) => !insideDungeon(dungeon, x, z, CHEST_ROOM) || !reach.isReached(x, z))
    .map(item => ({
      text: "A chest spot is in the rock or can't be reached",
      isBad: true,
      part: { list: 'chests', item },
    }));
  const objectives = OBJECTIVES.flatMap(list =>
    (dungeon[list] || [])
      .filter(({ x, z }) => !reach.isReached(x, z))
      .map(item => ({
        text: `${NAMES[list]} can't be reached from the start (gates aside)`,
        isBad: false,
        part: { list, item },
      })),
  );
  return [...chests, ...objectives];
}

function findGroundProblems({ rooms }, reach) {
  const problems = [];
  if (rooms.length && rooms.every(({ arena }) => arena)) {
    problems.push('Every room is a boss arena: chests and Rift Stones need ordinary rooms');
  }
  if (reach.hasCutOff()) {
    problems.push('Some open ground can\'t be reached from the start (turn on "Unreachable ground")');
  }
  return problems.map(text => ({ text, isBad: false }));
}
