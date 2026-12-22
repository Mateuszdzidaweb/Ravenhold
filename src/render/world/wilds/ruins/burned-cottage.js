// A burned cottage: a stone footing, blackened posts and stubs of wall, the chimney standing, the roof fallen in.
import { boxGeo } from '../../../builder.js';

const FOOTING_BLOCK = 0.62; // metres
const DOOR_HALF_WIDTH = 0.6;

export function addBurnedCottage(tools, cottage) {
  const { random } = tools;
  const { x, z, w: width, d: depth, h: height } = cottage;
  const house = { x, z, width, depth, height, halfWidth: width / 2, halfDepth: depth / 2 };
  const doorSide = random() < 0.5 ? 1 : -1; // of the front and the back
  addFooting(tools, house, doorSide);
  addPosts(tools, house);
  addWallStubs(tools, house);
  addChimney(tools, house);
  addFallenRoof(tools, house);
}

// A wall's `at(along)` is a place on it, in metres from its middle.
const wallAlongX = ({ x, z, width }, offsetZ) => ({
  isAlongX: true,
  offsetZ,
  length: width,
  at: along => [x + along, z + offsetZ],
});
const wallAlongZ = ({ x, z, depth }, offsetX) => ({
  isAlongX: false,
  length: depth,
  at: along => [x + offsetX, z + along],
});

function addFooting({ batch, materials, randomBetween }, house, doorSide) {
  const { stone, stoneTile } = materials;
  const { halfWidth, halfDepth } = house;
  const walls = [
    wallAlongX(house, -halfDepth),
    wallAlongX(house, halfDepth),
    wallAlongZ(house, -halfWidth),
    wallAlongZ(house, halfWidth),
  ];
  for (const { isAlongX, offsetZ, length, at } of walls) {
    const hasDoor = isAlongX && offsetZ * doorSide > 0;
    const size = isAlongX ? [0.6, 0.3, 0.4] : [0.4, 0.3, 0.6];
    for (let along = -length / 2; along < length / 2 - 0.1; along += FOOTING_BLOCK) {
      const middle = along + FOOTING_BLOCK / 2;
      if (hasDoor && Math.abs(middle) < DOOR_HALF_WIDTH) continue;
      const [x, z] = at(middle);
      batch.add(stone, boxGeo(...size, stoneTile), x, 0.15, z, 0, randomBetween(-0.05, 0.05), 0);
    }
  }
}

// At the corners and halfway along the front and the back, some snapped off.
function addPosts({ batch, materials, random, randomBetween }, { x, z, height, halfWidth, halfDepth }) {
  const tip = () => randomBetween(-0.06, 0.06);
  const places = [
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [-halfWidth, halfDepth],
    [halfWidth, halfDepth],
    [0, -halfDepth],
    [0, halfDepth],
  ];
  for (const [offsetX, offsetZ] of places) {
    const isSnapped = random() < 0.35;
    const postHeight = isSnapped ? randomBetween(0.6, 1.3) : randomBetween(1.8, height);
    const post = boxGeo(0.2, postHeight, 0.2, materials.plankTile);
    batch.add(materials.charred, post, x + offsetX, 0.3 + postHeight / 2, z + offsetZ, tip(), 0, tip());
  }
}

// Burnt boards on every wall but the front's.
function addWallStubs({ batch, materials, random, randomBetween }, house) {
  const walls = [
    wallAlongX(house, -house.halfDepth),
    wallAlongZ(house, -house.halfWidth),
    wallAlongZ(house, house.halfWidth),
  ];
  for (const { isAlongX, length, at } of walls) {
    for (let along = -length / 2 + 0.2; along < length / 2 - 0.2; along += 0.3) {
      if (random() < 0.4) continue;
      const height = randomBetween(0.2, 1.1);
      const size = isAlongX ? [0.28, height, 0.06] : [0.06, height, 0.28];
      const [x, z] = at(along);
      const board = boxGeo(...size, materials.plankTile);
      batch.add(materials.charred, board, x, 0.3 + height / 2, z, 0, 0, randomBetween(-0.08, 0.08));
    }
  }
}

function addChimney({ batch, materials, random, randomBetween }, { x, z, halfWidth }) {
  const side = random() < 0.5 ? -1 : 1;
  for (let y = 0; y < 3.4; y += 0.4) {
    const block = boxGeo(0.85 - y * 0.05, 0.4, 0.7 - y * 0.03, materials.stoneTile);
    const blockZ = z + randomBetween(-0.02, 0.02);
    const turn = randomBetween(-0.04, 0.04);
    batch.add(materials.stone, block, x + side * (halfWidth - 0.2), y + 0.2, blockZ, 0, turn, 0);
  }
}

function addFallenRoof(tools, house) {
  const { batch, materials, randomBetween } = tools;
  const { charred, plankTile } = materials;
  const { x, z, width, depth, halfWidth, halfDepth } = house;
  addRafters(tools, house);
  // a slab of its boards
  const slab = boxGeo(width * 0.45, 0.06, depth * 0.32, plankTile);
  const slabX = x + randomBetween(-0.3, 0.3);
  const slabZ = z + randomBetween(-0.3, 0.3);
  const turns = [randomBetween(-0.35, 0.35), randomBetween(-0.2, 0.2), randomBetween(-0.25, 0.25)];
  batch.add(charred, slab, slabX, 0.55, slabZ, ...turns);
  for (let index = 0; index < 7; index++) {
    const beam = boxGeo(0.14, 0.12, randomBetween(0.8, 2.2), plankTile);
    const beamX = x + randomBetween(-halfWidth, halfWidth);
    const beamZ = z + randomBetween(-halfDepth, halfDepth);
    batch.add(charred, beam, beamX, 0.36, beamZ, 0, randomBetween(0, Math.PI), 0);
  }
}

// One end on the ground, the other on the wall.
function addRafters({ batch, materials, randomBetween }, { x, z, height, halfWidth, halfDepth }) {
  const length = Math.hypot(halfDepth, height) + 0.6;
  const slope = Math.atan2(height * 0.85, halfDepth * 2);
  for (let index = 0; index < 4; index++) {
    const side = index % 2 ? 1 : -1;
    const rafter = boxGeo(0.16, 0.16, length, materials.plankTile);
    const rafterX = x + randomBetween(-halfWidth + 0.4, halfWidth - 0.4);
    const rafterZ = z - halfDepth * 0.15 * side;
    const turn = randomBetween(-0.15, 0.15);
    batch.add(materials.charred, rafter, rafterX, height * 0.42, rafterZ, slope * side, turn, 0);
  }
}
