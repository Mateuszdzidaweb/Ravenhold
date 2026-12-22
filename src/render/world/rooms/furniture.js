// Small things that stand in more than one room.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';

const BOTTLE_COLOURS = [0x2a4a22, 0x5a2a16, 0x3a2a12, 0x1c3a4a];

// The four corners of a table or chair, as [x, z] signs.
export const CORNERS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const standard = options => new THREE.MeshStandardMaterial(options);

export function addCandle(batch, x, y, z) {
  const wax = standard({ color: 0xeee6cc });
  const flame = standard({ color: 0x111, emissive: 0xffb050, emissiveIntensity: 6 });
  batch.add(wax, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), x, y + 0.09, z);
  batch.add(flame, new THREE.SphereGeometry(0.025, 6, 6), x, y + 0.21, z, 0, 0, 0, 1, 1.8, 1);
}

export function addBottle(batch, colourIndex, height, x, y, z) {
  const colour = BOTTLE_COLOURS[colourIndex % BOTTLE_COLOURS.length];
  const glass = standard({ color: colour, roughness: 0.15, metalness: 0.3 });
  batch.add(glass, new THREE.CylinderGeometry(0.05, 0.06, height, 8), x, y, z);
}

// radius: [top, bottom]
export function addPlate(batch, [topRadius, bottomRadius], x, z) {
  const glaze = standard({ color: 0xcfcab8, roughness: 0.4 });
  batch.add(glaze, new THREE.CylinderGeometry(topRadius, bottomRadius, 0.03, 14), x, 0.84, z);
}

export function addTableLegs(room, { x, z, thickness, height, y, halfWidth, halfDepth }) {
  for (const [sideX, sideZ] of CORNERS) {
    const leg = boxGeo(thickness, height, thickness);
    room.batch.add(room.materials.woodDark, leg, x + sideX * halfWidth, y, z + sideZ * halfDepth);
  }
}
