// The smith's anvil, and the forge beside it with its glowing coals.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { addEmitter, addFireLight } from '../fires.js';
import { placeModel } from '../prop-models.js';

const QUARTER_TURN = Math.PI / 2;
const FORGE_LIGHT = { colour: 0xff6a20, strength: 4, reach: 7, decay: 2 };

export function addSmithy(site, { x, z }) {
  if (!placeModel(site.world.town, 'anvil', x, z, QUARTER_TURN)) addAnvil(site, x, z);
  addForge(site, x + 2.2, z - 0.8);
}

function addAnvil({ materials, batch }, x, z) {
  const { iron, woodDark } = materials;
  batch.add(woodDark, new THREE.CylinderGeometry(0.3, 0.35, 0.55, 10), x, 0.27, z);
  batch.add(iron, boxGeo(0.8, 0.2, 0.3), x, 0.65, z);
  batch.add(iron, new THREE.ConeGeometry(0.15, 0.35, 8), x + 0.5, 0.67, z, 0, 0, -QUARTER_TURN);
}

function addForge({ materials, batch, world }, x, z) {
  batch.add(materials.stone, boxGeo(1.6, 0.9, 1.2, 3), x, 0.45, z);
  const coals = new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff5a10, emissiveIntensity: 2.5 });
  batch.add(coals, boxGeo(1.2, 0.08, 0.8), x, 0.92, z);
  addFireLight(world, x, 1.4, z, FORGE_LIGHT);
  addEmitter(world, x, 1, z, { type: 'ember', rate: 6 });
}
