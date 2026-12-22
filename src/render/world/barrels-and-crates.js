// Barrels and crates, in the streets and in the rooms.
import * as THREE from 'three';
import { boxGeo } from '../builder.js';
import { MODELS } from '../models.js';
import { placeModel } from './prop-models.js';
import { randomBetween } from './world-random.js';

const HALF_TURN = Math.PI / 2;
const BARREL_HOOP = new THREE.TorusGeometry(0.405, 0.022, 4, 18);
const BARREL_LID = new THREE.CircleGeometry(0.36, 14);
const BARREL_BODY = createBarrelBody();

const CRATE_SIZE = 0.9; // metres
const SMALLEST_MODEL_CRATE = 0.7; // smaller crates are always built in code

function createBarrelBody() {
  const outline = [];
  for (let step = 0; step <= 10; step++) {
    const y = step / 10;
    outline.push(new THREE.Vector2(0.36 + Math.sin(y * Math.PI) * 0.08, y));
  }
  const geometry = new THREE.LatheGeometry(outline, 14);
  // turned a quarter, so the planks run up the barrel
  const uv = geometry.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, uv.getY(index) * 0.5, uv.getX(index) * 1.5);
  }
  return geometry;
}

// `tip` lays it on its side.
export function addBarrel(materials, batch, x, z, y = 0, tip = 0) {
  if (!tip && placeModel(batch.group, 'barrel', x, z, undefined, y)) return;
  batch.add(materials.wood, BARREL_BODY, x, y, z, tip, randomBetween(0, 6));
  batch.add(materials.iron, BARREL_HOOP, x, y + 0.18, z, HALF_TURN);
  batch.add(materials.iron, BARREL_HOOP, x, y + 0.82, z, HALF_TURN);
  batch.add(materials.woodDark, BARREL_LID, x, y + 0.995, z, -HALF_TURN);
}

// Returns the height of its top, for stacking.
export function addCrate(materials, batch, x, z, scale = 1, y = 0) {
  if (scale > SMALLEST_MODEL_CRATE && placeModel(batch.group, 'crate', x, z, randomBetween(-0.2, 0.2), y)) {
    return y + MODELS.props.crate.height;
  }
  const size = CRATE_SIZE * scale;
  const bandWidth = 0.94 * scale;
  batch.add(materials.wood, boxGeo(size, size, size, 1.2), x, y + 0.45 * scale, z, 0, randomBetween(-0.2, 0.2));
  for (const height of [0.04, 0.86]) {
    batch.add(materials.woodDark, boxGeo(bandWidth, 0.08 * scale, bandWidth, 1.2), x, y + height * scale, z);
  }
  return y + size;
}
