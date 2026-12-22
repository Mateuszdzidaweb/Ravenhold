// The old battlefield: burial cairns, spears stuck where they fell and torn war banners.
import * as THREE from 'three';
import { boxGeo } from '../../../builder.js';
import { createAssembly, createPlacement } from '../assembly.js';
import { ROUGH_STONE, SHAFT } from '../shapes.js';

const FULL_TURN = Math.PI * 2;
const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const SPEAR_POINT = new THREE.ConeGeometry(0.045, 0.24, 4);
const BANNER_RED = 0x5a1a14;

// Stones heaped in a low cone with a marker stone on top.
export function addCairn({ batch, materials, randomBetween }, { x, z, r: foot, h: height = 1 }) {
  const { stone, stoneTile } = materials;
  const pickTurn = () => randomBetween(0, HALF_TURN);
  let radius = foot;
  for (let layer = 0; radius > 0.15; layer++) {
    const y = 0.12 + layer * 0.24;
    const count = Math.max(1, Math.round(radius * 9));
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * FULL_TURN + randomBetween(0, 0.6);
      const size = randomBetween(0.22, 0.34);
      const stoneX = x + Math.cos(angle) * radius * 0.85;
      const stoneZ = z + Math.sin(angle) * radius * 0.85;
      const turns = [pickTurn(), pickTurn(), 0];
      batch.add(stone, ROUGH_STONE, stoneX, y, stoneZ, ...turns, size * 1.2, size * 0.8, size);
    }
    radius *= 0.68;
  }
  const tip = randomBetween(-0.15, 0.15);
  batch.add(stone, boxGeo(0.28, 0.6, 0.12, stoneTile), x, height + 0.05, z, tip, pickTurn(), 0);
}

// Two to four spears, and here and there a broken shaft on the ground.
export function addSpears({ batch, materials, random, randomBetween }, { x, z }) {
  const { plankDark, iron } = materials;
  const lean = () => randomBetween(-0.45, 0.45);
  const count = 2 + Math.floor(random() * 3);
  for (let index = 0; index < count; index++) {
    const length = randomBetween(1.6, 2.4);
    const spear = createPlacement({
      at: [x + randomBetween(-0.35, 0.35), -0.25, z + randomBetween(-0.35, 0.35)],
      turn: [lean(), randomBetween(0, HALF_TURN), lean()],
    });
    const addPart = createAssembly(batch, spear);
    addPart(plankDark, SHAFT, { at: [0, length / 2, 0], size: [1, length, 1] });
    addPart(iron, SPEAR_POINT, { at: [0, length + 0.1, 0] });
    if (random() >= 0.35) continue;
    const lying = createPlacement({
      at: [x + randomBetween(-1, 1), 0.04, z + randomBetween(-1, 1)],
      turn: [QUARTER_TURN, randomBetween(0, HALF_TURN), 0],
    });
    createAssembly(batch, lying)(plankDark, SHAFT, { size: [1, randomBetween(0.6, 1.2), 1] });
  }
}

// On a leaning pole.
export function addBanner(tools, { x, z, h: height, color: colour = BANNER_RED }) {
  const { batch, materials, random, randomBetween } = tools;
  const { plankDark } = materials;
  const lean = () => randomBetween(-0.12, 0.12);
  const placement = createPlacement({ at: [x, -0.2, z], turn: [lean(), randomBetween(0, HALF_TURN), lean()] });
  const addPart = createAssembly(batch, placement);
  addPart(plankDark, SHAFT, { at: [0, height / 2, 0], size: [1.6, height, 1.6] });
  addPart(plankDark, SHAFT, { at: [0, height - 0.25, 0], turn: [0, 0, QUARTER_TURN], size: [1.3, 0.95, 1.3] });
  addPart(materials.bannerOf(colour), createTornCloth(random), { at: [0, height - 0.98, 0.03] });
}

// Creased, its lower edge ragged and its sides frayed below the middle.
function createTornCloth(random) {
  const cloth = new THREE.PlaneGeometry(0.85, 1.4, 5, 7);
  const corners = cloth.attributes.position;
  for (let index = 0; index < corners.count; index++) {
    const x = corners.getX(index);
    const y = corners.getY(index);
    corners.setZ(index, Math.sin(y * 3 + x * 2 + random()) * 0.05);
    const isLowerEdge = y < -0.65;
    const isFrayedSide = Math.abs(x) > 0.4 && y < 0;
    if (isLowerEdge) corners.setY(index, y + random() * 0.55);
    else if (isFrayedSide) corners.setX(index, x * (0.8 + random() * 0.2));
  }
  cloth.computeVertexNormals();
  return cloth;
}
