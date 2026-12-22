// The farm's and the woodcutter's things: fences, stacked logs, a trough, haystacks and a sawhorse.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { LOG, LOG_END, POST } from './shapes.js';

const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];

const POST_SPACE = 2.2; // metres between a fence's posts, about
const LOG_WIDTH = 0.34;
const HAY_DOME = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, QUARTER_TURN);

// Something long that lies along x or z, whichever is its longer side. `at(along, across)` is a place on it, in metres
// from its middle.
function measureLong({ x, z, w: width, d: depth }) {
  const isAlongX = width > depth;
  return {
    isAlongX,
    length: isAlongX ? width : depth,
    breadth: isAlongX ? depth : width,
    at: (along, across) => (isAlongX ? [x + along, z + across] : [x + across, z + along]),
  };
}

// Posts and two rails, a little crooked. A broken one lacks some.
export function addFence(tools, fence) {
  const line = measureLong(fence);
  const sections = Math.max(1, Math.round(line.length / POST_SPACE));
  addFencePosts(tools, fence, line, sections);
  addRail(tools, fence, line, { sections, height: 0.45, thickness: 0.07 });
  addRail(tools, fence, line, { sections, height: 0.9, thickness: 0.08 });
}

function addFencePosts({ batch, materials, random, randomBetween }, { broken: isBroken }, line, sections) {
  for (let index = 0; index <= sections; index++) {
    if (isBroken && random() < 0.3) continue;
    const [x, z] = line.at(-line.length / 2 + (index * line.length) / sections, 0);
    const turns = [randomBetween(-0.05, 0.05), randomBetween(0, 1), randomBetween(-0.05, 0.05)];
    batch.add(materials.plankDark, POST, x, 0.55, z, ...turns);
  }
}

function addRail(tools, { broken: isBroken }, line, { sections, height, thickness }) {
  const { batch, materials, random, randomBetween } = tools;
  const length = line.length / sections + 0.15;
  const size = line.isAlongX ? [length, thickness, thickness] : [thickness, thickness, length];
  for (let index = 0; index < sections; index++) {
    const y = height + randomBetween(-0.04, 0.04);
    if (isBroken && random() < 0.45) continue;
    const [x, z] = line.at(-line.length / 2 + ((index + 0.5) * line.length) / sections, 0.07);
    const tilt = randomBetween(-0.03, 0.03);
    const turns = line.isAlongX ? [0, 0, tilt] : [tilt, 0, 0];
    batch.add(materials.plank, boxGeo(...size, materials.plankTile), x, y, z, ...turns);
  }
}

// Three rows between two posts, their sawn ends showing.
export function addLogPile(tools, pile) {
  const { batch, materials } = tools;
  const line = measureLong(pile);
  const { breadth } = line;
  const bottomCount = Math.max(2, Math.round(breadth / LOG_WIDTH));
  for (let row = 0; row < 3; row++) {
    for (let index = 0; index < bottomCount - row; index++) {
      const step = ((index + row / 2) * (breadth - LOG_WIDTH)) / Math.max(1, bottomCount - 1);
      addStackedLog(tools, line, { across: -breadth / 2 + LOG_WIDTH / 2 + step, y: 0.17 + row * 0.29 });
    }
  }
  for (const side of BOTH_SIDES) {
    const [x, z] = line.at(side * (line.length / 2 + 0.1), side * (breadth / 2 + 0.1));
    batch.add(materials.plankDark, POST, x, 0.55, z);
  }
}

function addStackedLog({ batch, materials, randomBetween }, line, { across, y }) {
  const { isAlongX } = line;
  const length = line.length * randomBetween(0.92, 1.0);
  const [x, z] = line.at(randomBetween(-0.1, 0.1), across);
  const turns = isAlongX ? [0, 0, QUARTER_TURN] : [QUARTER_TURN, 0, 0];
  batch.add(materials.bark, LOG, x, y, z, ...turns, 1, length, 1);
  for (const side of BOTH_SIDES) {
    const reach = (side * length) / 2;
    if (isAlongX) batch.add(materials.logEnd, LOG_END, x + reach, y, z, 0, side * QUARTER_TURN, 0);
    else batch.add(materials.logEnd, LOG_END, x, y, z + reach, 0, side > 0 ? 0 : Math.PI, 0);
  }
}

export function addTrough({ batch, materials }, { x, z, w: width, d: depth }) {
  const { plank, plankDark, plankTile, troughWater } = materials;
  batch.add(plank, boxGeo(width, 0.08, depth, plankTile), x, 0.12, z);
  for (const side of BOTH_SIDES) {
    batch.add(plank, boxGeo(width, 0.5, 0.07, plankTile), x, 0.33, z + side * (depth / 2 - 0.035));
    batch.add(plank, boxGeo(0.07, 0.5, depth, plankTile), x + side * (width / 2 - 0.035), 0.33, z);
  }
  batch.add(troughWater, boxGeo(width - 0.14, 0.02, depth - 0.14), x, 0.48, z);
  for (const side of BOTH_SIDES) {
    batch.add(plankDark, boxGeo(0.1, 0.12, depth + 0.2, plankTile), x + side * (width / 2 - 0.25), 0.06, z);
  }
}

// A dome of thatch with a pole through it.
export function addHaystack({ batch, materials, randomBetween }, { x, z, r, s: scale = 1 }) {
  const radius = r * scale;
  const height = radius * 1.5;
  const pole = new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6);
  batch.add(materials.hay, HAY_DOME, x, 0, z, 0, randomBetween(0, Math.PI * 2), 0, radius, height, radius);
  batch.add(materials.plankDark, pole, x + 0.05, height + 0.2, z, 0.1, 0, 0.06);
}

// Two crossed trestles and a log across them.
export function addSawhorse({ batch, materials }, { x, z }) {
  const { plankDark, plankTile, bark, logEnd } = materials;
  for (const offset of [-0.6, 0.6]) {
    for (const side of BOTH_SIDES) {
      batch.add(plankDark, boxGeo(0.09, 1.0, 0.09, plankTile), x + offset, 0.45, z, side * 0.45, 0, 0);
    }
  }
  batch.add(plankDark, boxGeo(1.35, 0.08, 0.08, plankTile), x, 0.62, z);
  batch.add(bark, LOG, x, 0.86, z, 0, 0, QUARTER_TURN, 1.05, 1.8, 1.05);
  for (const side of BOTH_SIDES) {
    batch.add(logEnd, LOG_END, x + side * 0.9, 0.86, z, 0, side * QUARTER_TURN, 0, 1.05, 1.05, 1.05);
  }
}
