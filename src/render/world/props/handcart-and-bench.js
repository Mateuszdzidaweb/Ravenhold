// A handcart loaded with sacks, and a bench.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { placeModel } from '../prop-models.js';
import { randomBetween } from '../world-random.js';

const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];

export function addHandcart({ materials, batch, world }, { x, z }) {
  if (placeModel(world.town, 'cart', x, z, randomBetween(0, 6))) return;
  const { wood, woodDark } = materials;
  batch.add(wood, boxGeo(2.4, 0.12, 1.4), x, 0.85, z);
  for (const side of BOTH_SIDES) {
    batch.add(wood, boxGeo(2.4, 0.4, 0.06), x, 1.1, z + side * 0.68);
  }
  for (const side of BOTH_SIDES) {
    addWheel(batch, woodDark, x - 0.3, z + side * 0.8);
  }
  for (const side of BOTH_SIDES) {
    batch.add(woodDark, boxGeo(1.8, 0.07, 0.07), x + 2.0, 0.6, z + side * 0.4, 0, 0, -0.25);
  }
  for (let sack = 0; sack < 5; sack++) {
    const straw = new THREE.MeshStandardMaterial({ color: 0xc9b07a, roughness: 1 });
    const sackX = x + randomBetween(-0.9, 0.9);
    const sackZ = z + randomBetween(-0.4, 0.4);
    batch.add(straw, new THREE.SphereGeometry(0.25, 8, 6), sackX, 1.1, sackZ, 0, 0, 0, 1.4, 0.8, 1);
  }
}

// A rim and two spokes.
function addWheel(batch, material, x, z) {
  batch.add(material, new THREE.TorusGeometry(0.5, 0.06, 6, 16), x, 0.55, z);
  for (const turn of [0, QUARTER_TURN]) {
    batch.add(material, new THREE.CylinderGeometry(0.03, 0.03, 0.95, 4), x, 0.55, z, QUARTER_TURN, 0, turn);
  }
}

export function addBench({ materials, batch, world }, { x, z, w: width }) {
  if (placeModel(world.town, 'bench', x, z, 0)) return;
  batch.add(materials.wood, boxGeo(width, 0.08, 0.45), x, 0.46, z);
  for (const side of BOTH_SIDES) {
    batch.add(materials.woodDark, boxGeo(0.08, 0.44, 0.4), x + side * (width / 2 - 0.2), 0.22, z);
  }
}
