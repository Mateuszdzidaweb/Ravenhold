// The farm's fields, wheat or cabbages, and the scarecrows in them.
import * as THREE from 'three';
import { PROPS } from '../../../../shared/world.js';
import { boxGeo } from '../../builder.js';
import { CABBAGE, CABBAGE_LEAVES, SOIL_RIDGE, STRAW_TUFT, WHEAT_TUFTS } from './crops.js';

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const SCARECROW_ROOM = 0.9; // metres round a scarecrow without wheat

export function addField(tools, field) {
  addPloughedGround(tools, field);
  if (field.crop === 'wheat') addWheat(tools, field);
  else addCabbages(tools, field);
}

function addPloughedGround({ batch, materials }, { x, z, w: width, d: depth }) {
  const ground = new THREE.PlaneGeometry(width, depth);
  ground.rotateX(-QUARTER_TURN);
  const uv = ground.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    const u = (uv.getX(index) * width) / materials.furrowTile;
    uv.setXY(index, u, (uv.getY(index) * depth) / materials.furrowTile);
  }
  batch.add(materials.furrows, ground, x, 0.02, z);
}

function addWheat({ batch, materials, random, randomBetween }, { x, z, w: width, d: depth }) {
  const scarecrows = PROPS.filter(prop => prop.type === 'scarecrow');
  for (let column = -width / 2 + 0.45; column < width / 2 - 0.3; column += 0.75) {
    for (let row = -depth / 2 + 0.4; row < depth / 2 - 0.3; row += 0.62) {
      const isByScarecrow = scarecrows.some(
        scarecrow => Math.hypot(x + column - scarecrow.x, z + row - scarecrow.z) < SCARECROW_ROOM,
      );
      if (isByScarecrow) continue;
      const scale = randomBetween(0.85, 1.15);
      const tuft = WHEAT_TUFTS[random() < 0.5 ? 0 : 1];
      const tuftX = x + column + randomBetween(-0.15, 0.15);
      const tuftZ = z + row + randomBetween(-0.15, 0.15);
      const turn = randomBetween(0, HALF_TURN);
      batch.add(materials.wheat, tuft, tuftX, 0, tuftZ, 0, turn, 0, scale, randomBetween(0.85, 1.1), scale);
    }
  }
}

// On ridges of soil along the field, with a gap here and there.
function addCabbages({ batch, materials, random, randomBetween }, { x, z, w: width, d: depth }) {
  const pickAngle = () => randomBetween(0, 3);
  for (let column = -width / 2 + 0.7; column < width / 2 - 0.4; column += 1.1) {
    batch.add(materials.soil, SOIL_RIDGE, x + column, 0, z, QUARTER_TURN, 0, 0, 1, depth - 1.2, 0.5);
    for (let row = -depth / 2 + 0.9; row < depth / 2 - 0.7; row += 0.55) {
      if (random() < 0.12) continue;
      const scale = randomBetween(0.8, 1.2);
      const plantX = x + column + randomBetween(-0.06, 0.06);
      const plantZ = z + row;
      batch.add(materials.outerLeaf, CABBAGE_LEAVES, plantX, 0.12, plantZ, 0, pickAngle(), 0, scale, scale, scale);
      const headY = 0.14 + 0.08 * scale;
      const turns = [pickAngle(), pickAngle(), 0];
      batch.add(materials.cabbage, CABBAGE, plantX, headY, plantZ, ...turns, scale, scale * 0.8, scale);
    }
  }
}

export function addScarecrow({ batch, materials }, { x, z }) {
  const { plankDark, plankTile, coat, sackcloth, wheat } = materials;
  batch.add(plankDark, boxGeo(0.12, 2.3, 0.12, plankTile), x, 1.15, z);
  batch.add(plankDark, boxGeo(1.7, 0.1, 0.1, plankTile), x, 1.7, z, 0, 0, 0.06);
  // the coat and its sleeves
  batch.add(coat, boxGeo(0.62, 0.85, 0.32, 1), x, 1.38, z, 0, 0.1, 0.05);
  batch.add(coat, boxGeo(1.25, 0.22, 0.24, 1), x, 1.68, z, 0, 0, 0.06);
  // a sack for a head
  batch.add(sackcloth, new THREE.IcosahedronGeometry(0.22, 1), x, 2.15, z, 0, 0, 0, 1, 1.12, 1);
  // a sagging hat
  batch.add(coat, new THREE.CylinderGeometry(0.36, 0.38, 0.03, 12), x, 2.33, z, 0.12, 0, 0.08);
  batch.add(coat, new THREE.ConeGeometry(0.2, 0.34, 10), x + 0.02, 2.5, z, 0.14, 0, 0.1);
  // straw out of the sleeves and the coat
  for (const side of [-1, 1]) {
    batch.add(wheat, STRAW_TUFT, x + side * 0.72, 1.48, z, 0, 0, side * 1.9);
  }
  batch.add(wheat, STRAW_TUFT, x, 0.82, z, 0, 0.5, HALF_TURN);
}
