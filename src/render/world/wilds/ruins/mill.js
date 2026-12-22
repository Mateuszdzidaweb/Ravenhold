// The watermill: its wheel, still in the beck, and a millstone fallen out of it.
import * as THREE from 'three';
import { boxGeo } from '../../../builder.js';
import { createAssembly, createPlacement } from '../assembly.js';

const FULL_TURN = Math.PI * 2;
const MILLSTONE = new THREE.CylinderGeometry(0.75, 0.75, 0.26, 16);
const PADDLES = 16;
const LOST_PADDLES = [3, 4, 11];

// Two rims with their spokes and the paddles between them, tilted on the broken axle.
export function addMillWheel({ batch, materials }, { x, z, r: radius, rot: turn = 0 }) {
  const { plank, plankDark, plankTile } = materials;
  const standing = createPlacement({ at: [x, 0.85, z], turn: [0, turn, 0] });
  const addPart = createAssembly(batch, standing.multiply(createPlacement({ turn: [0, 0, 0.1] })));
  for (const offset of [-0.32, 0.32]) {
    addPart(plankDark, new THREE.TorusGeometry(radius, 0.06, 5, 28), { at: [0, 0, offset] });
    for (let index = 0; index < 8; index++) {
      const spoke = boxGeo(0.08, radius * 2 - 0.1, 0.08, plankTile);
      addPart(plankDark, spoke, { at: [0, 0, offset], turn: [0, 0, (index / 8) * Math.PI] });
    }
  }
  const paddleRadius = radius - 0.12;
  for (let index = 0; index < PADDLES; index++) {
    if (LOST_PADDLES.includes(index)) continue;
    const angle = (index / PADDLES) * FULL_TURN;
    addPart(plank, boxGeo(0.32, 0.05, 0.72, plankTile), {
      at: [Math.cos(angle) * paddleRadius, Math.sin(angle) * paddleRadius, 0],
      turn: [0, 0, angle],
    });
  }
  const axle = new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8);
  addPart(plankDark, axle, { at: [0, 0, -0.9], turn: [Math.PI / 2, 0, 0] });
}

// Half sunk in the grass.
export function addMillstone({ batch, materials }, { x, z, rot: turn = 0 }) {
  batch.add(materials.stone, MILLSTONE, x, 0.2, z, 0.32, turn, 0.12);
}
