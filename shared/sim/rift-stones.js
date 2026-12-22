// Rift Stones (shared/rift.js): creatures that never move or fight. As one loses life, waves of the kinds that live
// nearby come out of it; they never come back, and fade if left alone. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { ENEMY } from '../bestiary.js';
import { DUNGEONS, baseZone } from '../dungeon.js';
import { walkable } from '../path.js';
import { addToRecord } from '../records.js';
import { RIFT } from '../rift.js';
import { DECOR, ENEMY_SPAWNS, PORTALS, ZONES } from '../world.js';
import { dist, spotOf } from './maths.js';

// Metres.
const FROM_CHESTS = 6;
const FROM_DOORS = 12;
const FROM_DECOR = 3;
const FROM_FIGHTS = 12; // a dungeon's guardians, braziers and boss
const ROOM_EDGE = 2;
const SMALLEST_ROOM = 6;
const NEIGHBOURS_REACH = 35;
const WILDS = { fromX: 50, margin: 4 }; // outside the town's walls, and off the map's edges
// How many random spots to try.
const TRIES = { dungeon: 60, wilds: 200, wave: 12 };

export class RiftStonesPart {
  // In the wilds, or in a copy of a dungeon. Returns it, or nothing if there was no room.
  placeStone(zone, copy = null) {
    if (!this.grids[zone]) return undefined;
    const spot = copy ? findDungeonSpot(this, copy) : findWildSpot(this);
    if (!spot) return undefined;
    const { kinds, level } = copy ? describeDungeon(copy) : describeNeighbours(spot);
    const stone = this.spawnEnemy(
      { kind: 'rift_stone', x: +spot.x.toFixed(1), z: +spot.z.toFixed(1), lvl: [level, level], pack: 'stone' },
      zone,
      copy?.id ?? null,
    );
    stone.rot = Math.random() * Math.PI * 2;
    stone.waves = 0;
    if (copy) stone.minion = true; // it doesn't count towards clearing the dungeon
    chooseWaveKinds(stone, kinds);
    return stone;
  }

  // It was hit: every wave its life has now fallen past comes out. `by`: whoever hit it.
  stoneWaves(stone, by) {
    while (stone.waves < RIFT.waves.length && stone.hp < stone.maxHp * RIFT.waves[stone.waves]) {
      const wave = stone.waves++;
      const count = RIFT.waveSize[wave];
      const isLast = wave === RIFT.waves.length - 1;
      for (let index = 0; index < count; index++) {
        const isBig = isLast && index === 0 && stone.bigKinds.length > 0;
        sendOut(this, stone, isBig ? stone.bigKinds : stone.waveKinds, by);
      }
      this.events.push({ e: 'stonewave', id: stone.id, ...spotOf(stone), i: wave, n: count });
    }
  }

  stoneBroken(player, stone) {
    const copy = stone.dg ? this.dungeons.get(stone.dg) : null;
    this.events.push({ e: 'stonebreak', id: stone.id, ...spotOf(stone) });
    addToRecord(player, 'stones');
    this.qEvent(player, 'stone', { dk: copy ? copy.key : null });
  }
}

// Somewhere in a room that isn't the first or the boss's. A small dungeon made in the editor may have no room for one.
function findDungeonSpot(sim, copy) {
  const place = DUNGEONS[copy.key];
  const isInTheWay = getObstacles(sim, copy.zone);
  const fights = [...(place.minis || []), ...(place.braziers || []), place.boss];
  const rooms = place.rooms.filter(
    ({ id, arena, r }, index) => index > 0 && !arena && id !== 'throne' && id !== 'gate' && r >= SMALLEST_ROOM,
  );
  if (!rooms.length) return null;
  return tryRandomSpots(TRIES.dungeon, () => {
    const room = rooms[Math.floor(Math.random() * rooms.length)];
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * room.r * 0.5;
    const spot = { x: room.x + Math.cos(angle) * distance, z: room.z + Math.sin(angle) * distance };
    const isOpen = walkable(sim.grids[copy.zone], spot.x, spot.z) && place.inside(spot.x, spot.z, ROOM_EDGE);
    const isGood = isOpen && !isInTheWay(spot) && fights.every(other => dist(other, spot) >= FROM_FIGHTS);
    return isGood ? spot : null;
  });
}

function findWildSpot(sim) {
  const { bounds } = ZONES.town;
  const { fromX, margin } = WILDS;
  const isInTheWay = getObstacles(sim, 'town');
  return tryRandomSpots(TRIES.wilds, () => {
    const spot = {
      x: fromX + Math.random() * (bounds.maxX - fromX - margin),
      z: bounds.minZ + margin + Math.random() * (bounds.maxZ - bounds.minZ - 2 * margin),
    };
    const isOpen = walkable(sim.grids.town, spot.x, spot.z) && DECOR.every(prop => dist(prop, spot) > FROM_DECOR);
    return isOpen && !isInTheWay(spot) ? spot : null;
  });
}

function tryRandomSpots(tries, trySpot) {
  for (let tried = 0; tried < tries; tried++) {
    const spot = trySpot();
    if (spot) return spot;
  }
  return null;
}

// Other stones, chests and doors, all of which want some room round them.
function getObstacles(sim, zone) {
  const stones = [...sim.ents.values()].filter(({ def, zone: at, hp }) => def?.stone && at === zone && hp > 0);
  const chests = [...sim.chests.values()].filter(chest => chest.zone === zone);
  const doors = PORTALS.filter(portal => portal.zone === baseZone(zone));
  return spot =>
    stones.some(stone => dist(stone, spot) < RIFT.apart) ||
    chests.some(chest => dist(chest, spot) < FROM_CHESTS) ||
    doors.some(door => dist(door, spot) < FROM_DOORS);
}

function describeDungeon(copy) {
  return { kinds: DUNGEONS[copy.key].packs.map(pack => pack.kind), level: copy.level };
}

// The kinds that live round a spot in the wilds, and their average level.
function describeNeighbours(spot) {
  const neighbours = ENEMY_SPAWNS.filter(spawn => dist(spawn, spot) < NEIGHBOURS_REACH);
  const level = neighbours.reduce((sum, { lvl: [least, most] }) => sum + (least + most) / 2 / neighbours.length, 0);
  return {
    kinds: neighbours.map(({ kind }) => kind).filter(kind => !ENEMY[kind]?.elite),
    level: Math.max(1, Math.round(level)),
  };
}

function chooseWaveKinds(stone, kinds) {
  const fighters = [...new Set(kinds)].filter(kind => {
    const def = ENEMY[kind];
    return def && !def.still && !def.boss && !def.mini;
  });
  stone.waveKinds = fighters.filter(kind => ENEMY[kind].hp <= RIFT.light);
  stone.bigKinds = fighters.filter(kind => ENEMY[kind].hp > RIFT.light);
  if (!stone.waveKinds.length) stone.waveKinds = RIFT.kinds[baseZone(stone.zone)] || ['wolf'];
}

// One of these kinds comes out of the stone, and goes for the player who hit it.
function sendOut(sim, stone, kinds, by) {
  const { id, level, zone, dg: copyId } = stone;
  const { x, z } = findSpotRound(sim, stone);
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const creature = sim.spawnEnemy({ kind, x, z, lvl: [level, level], pack: `wave~${id}` }, zone, copyId);
  creature.temp = true;
  if (copyId) creature.minion = true;
  if (by?.kind !== 'player') return;
  creature.aggro = by.id;
  sim.events.push({ e: 'aggro', id: creature.id });
}

function findSpotRound(sim, stone) {
  const [nearest, farthest] = RIFT.waveR;
  const spot = tryRandomSpots(TRIES.wave, () => {
    const angle = Math.random() * Math.PI * 2;
    const distance = nearest + Math.random() * (farthest - nearest);
    const tried = { x: stone.x + Math.cos(angle) * distance, z: stone.z + Math.sin(angle) * distance };
    return walkable(sim.grids[stone.zone], tried.x, tried.z) ? tried : null;
  });
  return spot || stone;
}
