// The quay's wall, its boardwalk (Dark fantasy) and its bollards.
import * as THREE from 'three';
import { QUAY_X } from '../../../../shared/world.js';
import { boxGeo } from '../../builder.js';

const BOARDWALK_WEST = QUAY_X - 0.25; // just over the wall's lip
const BOARDWALK_EAST = -33.4; // the ends of the town's walls

export function addQuay({ materials, batch, wet }) {
  batch.add(wet(materials.stone), boxGeo(1.2, 2.6, 120, 3), QUAY_X - 0.6, -1.25, 0);
  if (materials.quay) {
    const planks = boxGeo(BOARDWALK_EAST - BOARDWALK_WEST, 0.07, 66, 2.4);
    batch.add(materials.quay, planks, (BOARDWALK_WEST + BOARDWALK_EAST) / 2, 0.04, 0);
  }
  for (let z = -28; z <= 28; z += 7) {
    batch.add(materials.iron, new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10), QUAY_X + 0.4, 0.3, z);
  }
}
