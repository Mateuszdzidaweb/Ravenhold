// The ruined shrine: broken walls, pillars, a toppled column and the altar.
import { boxGeo } from '../../../builder.js';
import { DRUM } from '../shapes.js';

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const COURSE = 0.34; // metres from one row of blocks to the next
const DRUM_RADIUS = 0.36;

export function addBrokenWall(tools, wall) {
  const { x, z, w: width, d: depth, h: height } = wall;
  const isAlongX = width >= depth;
  const line = {
    isAlongX,
    height,
    length: isAlongX ? width : depth,
    thickness: isAlongX ? depth : width,
    at: (along, across) => (isAlongX ? [x + along, z + across] : [x + across, z + along]),
  };
  addCourses(tools, line);
  addFallenBlocks(tools, line);
}

// Rows of blocks up to a broken top.
function addCourses({ batch, materials, random, randomBetween }, line) {
  const { isAlongX, height, length, thickness, at } = line;
  const { stone, stoneTile } = materials;
  const findTop = createBrokenTop(line, random);
  const tip = () => randomBetween(-0.02, 0.02);
  let y = 0;
  for (let course = 0; y < height; course++) {
    let along = -length / 2 + (course % 2) * 0.3;
    while (along < length / 2 - 0.1) {
      const block = Math.min(randomBetween(0.45, 0.85), length / 2 - along);
      const middle = along + block / 2;
      if (y + 0.17 < findTop(middle) && block > 0.15) {
        const [blockX, blockZ] = at(middle, randomBetween(-0.03, 0.03));
        const breadth = thickness + randomBetween(-0.03, 0.03);
        const size = isAlongX ? [block - 0.03, 0.32, breadth] : [breadth, 0.32, block - 0.03];
        const turns = [tip(), randomBetween(-0.04, 0.04), tip()];
        batch.add(stone, boxGeo(...size, stoneTile), blockX, y + 0.16, blockZ, ...turns);
      }
      along += block;
    }
    y += COURSE;
  }
}

// Returns the wall's height at a distance from its middle: higher in places, down to the footing at the ends.
function createBrokenTop({ height, length }, random) {
  const firstPhase = random() * 6;
  const secondPhase = random() * 6;
  return along => {
    const waves = 0.35 * Math.sin(along * 1.3 + firstPhase) + 0.25 * Math.sin(along * 3.1 + secondPhase);
    const towardsEnd = (length / 2 - Math.abs(along)) / 0.9 + 0.25;
    return height * Math.max(0.12, Math.min(1, 0.55 + waves) * Math.min(1, towardsEnd));
  };
}

function addFallenBlocks({ batch, materials, random, randomBetween }, { length, thickness, at }) {
  const { stone, stoneTile } = materials;
  const tip = () => randomBetween(-0.4, 0.4);
  for (let index = 0; index < 2 + length / 1.5; index++) {
    const along = randomBetween(-length / 2, length / 2);
    const side = random() < 0.5 ? -1 : 1;
    const [x, z] = at(along, side * (thickness / 2 + randomBetween(0.2, 1.1)));
    const size = randomBetween(0.25, 0.5);
    const block = boxGeo(size * 1.5, size * 0.7, size, stoneTile);
    batch.add(stone, block, x, size * 0.25, z, tip(), randomBetween(0, HALF_TURN), tip());
  }
}

// Drums on a plinth up to a broken top, the last one cut short and tipped. The gate's are whole, with a cap.
export function addPillar(tools, { x, z, h: height, whole: isWhole }) {
  const { batch, materials, randomBetween } = tools;
  const { stone, stoneTile } = materials;
  batch.add(stone, boxGeo(1.0, 0.3, 1.0, stoneTile), x, 0.15, z);
  let y = 0.3;
  while (y < height - 0.05) {
    const drumHeight = Math.min(randomBetween(0.5, 0.7), height - y);
    const isLast = y + drumHeight >= height - 0.05;
    addDrum(tools, { x, y: y + drumHeight / 2, z, drumHeight, isLast });
    y += drumHeight;
  }
  if (isWhole) {
    batch.add(stone, boxGeo(0.95, 0.22, 0.95, stoneTile), x, height + 0.08, z);
  } else if (height > 1.5) {
    // a drum fallen off it
    const fallenX = x + randomBetween(-1.6, 1.6);
    const fallenZ = z + randomBetween(-1.6, 1.6);
    const turns = [QUARTER_TURN, randomBetween(0, HALF_TURN), 0];
    batch.add(stone, DRUM, fallenX, DRUM_RADIUS, fallenZ, ...turns, 1, randomBetween(0.4, 0.6), 1);
  }
}

function addDrum({ batch, materials, randomBetween }, { x, y, z, drumHeight, isLast }) {
  const shiftIfLast = reach => (isLast ? randomBetween(-reach, reach) : 0);
  const drumX = x + shiftIfLast(0.04);
  const turns = [shiftIfLast(0.12), randomBetween(0, HALF_TURN), shiftIfLast(0.12)];
  batch.add(materials.stone, DRUM, drumX, y, z, ...turns, 1, drumHeight, 1);
}

// Its drums lying in a row, a gap here and there, and its plinth.
export function addFallenColumn({ batch, materials, randomBetween }, { x, z, w: length, rot: turn = 0 }) {
  const { stone, stoneTile } = materials;
  const alongX = Math.cos(turn);
  const alongZ = Math.sin(turn);
  for (let along = -length / 2 + 0.3; along < length / 2; along += randomBetween(0.62, 0.8)) {
    const tip = QUARTER_TURN + randomBetween(-0.05, 0.05);
    batch.add(stone, DRUM, x + alongX * along, DRUM_RADIUS, z - alongZ * along, 0, turn, tip, 1, 0.58, 1);
  }
  const toPlinth = length / 2 + 0.4;
  const plinth = boxGeo(1.0, 0.3, 1.0, stoneTile);
  batch.add(stone, plinth, x - alongX * toPlinth, 0.15, z + alongZ * toPlinth, 0, turn + 0.3);
}

// A block with a slab on it and a step before it.
export function addAltar({ batch, materials }, { x, z, w: width, d: depth, h: height }) {
  const { stone, stoneTile } = materials;
  const block = boxGeo(width - 0.2, height - 0.15, depth - 0.2, stoneTile);
  batch.add(stone, block, x, (height - 0.15) / 2, z);
  batch.add(stone, boxGeo(width, 0.15, depth, stoneTile), x, height - 0.075, z, 0, 0, 0.03);
  batch.add(stone, boxGeo(width + 0.6, 0.16, 0.6, stoneTile), x, 0.08, z + depth / 2 + 0.3);
}
