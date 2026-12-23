// The cave's rock: the walls, and in the chambers stalagmites and fallen stones.
import { chunkedRocks, many, R, rocks, TAU } from '../../cave.js';
import { createRockMaterial } from './rock-material.js';
import { createStalagmite } from './stalagmite.js';
import { createWetnessFinder } from './wetness.js';

const WALL_SPACING = 1.3; // metres
// Metres from the open ground: the first row of boulders, and a taller one behind it. The first starts a little way
// off, so that the rocks don't bulge over where you can walk.
const FIRST_ROW = { from: 0.85, to: 2.3 };
const SECOND_ROW_TO = 4.2;

export function addRocks({ dungeon, group, scans, isInside }, torches) {
  const walls = placeWalls(dungeon.bounds, isInside);
  const { stalagmites, stones } = placeFallen(dungeon.rooms, isInside);
  if (scans) {
    const getWetness = createWetnessFinder(dungeon, torches);
    for (const rock of [...walls, ...stones]) {
      rock.wet = getWetness(rock);
    }
  }
  const wallMaterial = createRockMaterial(0x7a7068, scans?.caveWall, scans !== null);
  group.add(many(createStalagmite(), createRockMaterial(0x8a7e70, scans?.caveWall), stalagmites));
  chunkedRocks(walls, wallMaterial, group);
  group.add(rocks(stones, wallMaterial));
}

function placeWalls({ minX, maxX, minZ, maxZ }, isInside) {
  const walls = [];
  for (let gridX = minX; gridX <= maxX; gridX += WALL_SPACING) {
    for (let gridZ = minZ; gridZ <= maxZ; gridZ += WALL_SPACING) {
      const x = gridX + R(-0.4, 0.4);
      const z = gridZ + R(-0.4, 0.4);
      if (isInside(x, z, -FIRST_ROW.from)) continue;
      if (isInside(x, z, -FIRST_ROW.to)) {
        walls.push({ x, y: R(0.4, 0.9), z, sx: R(0.75, 1.15), sy: R(1.1, 1.9), sz: R(0.75, 1.15), ry: R(0, TAU) });
      } else if (isInside(x, z, -SECOND_ROW_TO) && Math.random() < 0.75) {
        walls.push({ x, y: R(1.2, 2.2), z, sx: R(1.3, 2.0), sy: R(2.0, 3.4), sz: R(1.3, 2.0), ry: R(0, TAU) });
      }
    }
  }
  return walls;
}

// Kept off the middle of a chamber, so they don't block fights.
function placeFallen(rooms, isInside) {
  const stalagmites = [];
  const stones = [];
  for (const room of rooms) {
    if (room.id === 'mouth' || room.id === 'lake') continue;
    placeInRing(room, { count: Math.round(room.r * 0.9), ring: [0.72, 0.92] }, (x, z) => {
      if (isInside(x, z, 0.4)) placeStalagmites(stalagmites, x, z, isInside);
    });
    placeInRing(room, { count: Math.round(room.r * 1.4), ring: [0.3, 0.95] }, (x, z) => {
      if (!isInside(x, z, 0.3)) return;
      stones.push({ x, y: 0.08, z, sx: R(0.12, 0.35), sy: R(0.08, 0.2), sz: R(0.12, 0.35), ry: R(0, TAU) });
    });
  }
  return { stalagmites, stones };
}

// `ring`: how far from the middle, as shares of the chamber's radius.
function placeInRing(room, { count, ring }, place) {
  for (let index = 0; index < count; index++) {
    const angle = R(0, TAU);
    const distance = room.r * R(...ring);
    place(room.x + Math.cos(angle) * distance, room.z + Math.sin(angle) * distance);
  }
}

// A tall one, with smaller ones at its foot.
function placeStalagmites(stalagmites, x, z, isInside) {
  const height = R(0.8, 2.4);
  stalagmites.push({
    x,
    z,
    sx: R(0.28, 0.48),
    sy: height,
    sz: R(0.28, 0.48),
    rx: R(-0.1, 0.1),
    ry: R(0, TAU),
    rz: R(-0.1, 0.1),
  });
  for (let count = 0; count < 2; count++) {
    const at = { x: x + R(-0.7, 0.7), z: z + R(-0.7, 0.7) };
    if (!isInside(at.x, at.z, 0.4)) continue;
    stalagmites.push({ ...at, sx: R(0.14, 0.26), sy: height * R(0.3, 0.6), sz: R(0.14, 0.26), ry: R(0, TAU) });
  }
}
