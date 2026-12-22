// A signpost at a junction: an arm for each road, with the name of the place it leads to on both its sides.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { createAssembly, createPlacement } from './assembly.js';

const ARM_LENGTH = 1.25; // metres
const ARM_MIDDLE = 0.68; // from the post
const NAME_FACE = new THREE.PlaneGeometry(1.15, 0.17);

export function addSignpost(tools, { x, z, arms = [] }) {
  const { batch, materials, randomBetween } = tools;
  const { plankDark, plankTile } = materials;
  batch.add(plankDark, boxGeo(0.14, 2.5, 0.14, plankTile), x, 1.25, z);
  batch.add(plankDark, boxGeo(0.22, 0.12, 0.22, plankTile), x, 2.52, z);
  arms.forEach(([name, towardsX, towardsZ], index) => {
    const turn = [0, Math.atan2(-towardsZ, towardsX), randomBetween(-0.04, 0.04)];
    addArm(tools, name, createPlacement({ at: [x, 2.15 - index * 0.3, z], turn }));
  });
}

function addArm({ batch, materials, nameBoards }, name, placement) {
  const { plank, plankTile } = materials;
  const addPart = createAssembly(batch, placement);
  const point = boxGeo(0.155, 0.155, 0.05, plankTile).rotateZ(Math.PI / 4);
  addPart(plank, boxGeo(ARM_LENGTH, 0.22, 0.05, plankTile), { at: [ARM_MIDDLE, 0, 0] });
  addPart(plank, point, { at: [1.3, 0, 0] });
  for (const isBack of [false, true]) {
    const face = NAME_FACE.clone();
    nameBoards.layOnBoard(face, name, isBack);
    const side = isBack ? -1 : 1;
    addPart(nameBoards.material, face, { at: [ARM_MIDDLE, 0, side * 0.027], turn: [0, isBack ? Math.PI : 0, 0] });
  }
}
