// The burned hamlet's well: its ring broken down on one side, its winch posts burnt, one of them fallen.
import * as THREE from 'three';
import { boxGeo } from '../../../builder.js';

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

export function addBrokenWell(tools, { x, z }) {
  const { batch, materials } = tools;
  const { charred, plankTile, wellWater } = materials;
  addRing(tools, x, z);
  batch.add(wellWater, new THREE.CircleGeometry(0.9, 16), x, 0.08, z, -QUARTER_TURN);
  batch.add(charred, boxGeo(0.16, 1.9, 0.16, plankTile), x + 1.0, 0.95, z, 0, 0, 0.06);
  batch.add(charred, boxGeo(0.16, 2.2, 0.16, plankTile), x - 2.0, 0.09, z + 0.7, 0, 0.5, QUARTER_TURN);
  addFallenBlocks(tools, x, z);
}

function addRing({ batch, materials, random, randomBetween }, x, z) {
  const { stone, stoneTile } = materials;
  const tip = () => randomBetween(-0.03, 0.03);
  for (let index = 0; index < 14; index++) {
    const angle = (index / 14) * FULL_TURN;
    const height = 0.25 + 0.6 * Math.max(0, Math.sin(angle + 1.2)) + random() * 0.15;
    const blockX = x + Math.cos(angle) * 1.05;
    const blockZ = z + Math.sin(angle) * 1.05;
    for (let y = 0; y < height; y += 0.3) {
      const turns = [tip(), -angle + QUARTER_TURN, tip()];
      batch.add(stone, boxGeo(0.5, 0.28, 0.32, stoneTile), blockX, y + 0.14, blockZ, ...turns);
    }
  }
}

function addFallenBlocks({ batch, materials, randomBetween }, x, z) {
  const { stone, stoneTile } = materials;
  const tip = () => randomBetween(-0.3, 0.3);
  for (let index = 0; index < 6; index++) {
    const angle = randomBetween(2.2, 4.0);
    const distance = randomBetween(1.4, 2.2);
    const blockX = x + Math.cos(angle) * distance;
    const blockZ = z + Math.sin(angle) * distance;
    const turns = [tip(), randomBetween(0, Math.PI), tip()];
    batch.add(stone, boxGeo(0.45, 0.26, 0.3, stoneTile), blockX, 0.1, blockZ, ...turns);
  }
}
