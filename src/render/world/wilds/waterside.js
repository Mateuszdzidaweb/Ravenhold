// The lake's jetty, the pond's landing, and the rowing boat.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { tonedMaterial } from '../scans.js';
import { POST } from './shapes.js';

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];

const DECK_Y = 0.6; // metres
const HULL = new THREE.SphereGeometry(1, 18, 8, 0, FULL_TURN, QUARTER_TURN, QUARTER_TURN);
const HULL_FLOOR = new THREE.CircleGeometry(1, 18).rotateX(-QUARTER_TURN);

export function addJetty(tools, jetty) {
  const { x, z, w: width, d: depth } = jetty;
  const isAlongZ = depth >= width;
  const deck = {
    isAlongZ,
    isSmall: jetty.small,
    length: isAlongZ ? depth : width,
    breadth: isAlongZ ? width : depth,
    at: (along, across) => (isAlongZ ? [x + across, z + along] : [x + along, z + across]),
  };
  const pier = MODELS.ph.modular_wooden_pier;
  if (pier) addScannedJetty(tools, deck, pier);
  else addPlankJetty(tools, deck);
}

// The harbour pier's scanned section, repeated and overlapping, every other one turned round.
function addScannedJetty({ batch }, { isAlongZ, isSmall, length, breadth, at }, pier) {
  const { x: sectionWidth, z: sectionLength } = pier[0].size;
  const count = Math.max(1, Math.ceil(length / (sectionLength * 0.75)));
  const isOne = count === 1;
  const stretch = isOne ? length / sectionLength : 1;
  const deckY = isSmall ? 0.61 : DECK_Y;
  for (let index = 0; index < count; index++) {
    const along = isOne ? 0 : -length / 2 + sectionLength / 2 + (index * (length - sectionLength)) / (count - 1);
    const [x, z] = at(along, 0);
    const turn = (isAlongZ ? 0 : QUARTER_TURN) + (index % 2) * Math.PI;
    for (const part of pier) {
      const y = deckY - part.size.y + index * 0.004; // no two at one height, or they flicker
      batch.add(tonedMaterial(part.mat), part.geo, x, y, z, 0, turn, 0, breadth / sectionWidth, 1, stretch);
    }
  }
}

function addPlankJetty({ batch, materials }, { isAlongZ, length, breadth, at }) {
  const size = isAlongZ ? [breadth, 0.08, 0.28] : [0.28, 0.08, breadth];
  for (let along = -length / 2 + 0.15; along < length / 2; along += 0.3) {
    const [x, z] = at(along, 0);
    batch.add(materials.plank, boxGeo(...size, materials.plankTile), x, 0.3, z);
  }
  for (let along = -length / 2 + 0.3; along < length / 2; along += 2) {
    for (const side of BOTH_SIDES) {
      const [x, z] = at(along, (side * breadth) / 2);
      batch.add(materials.plankDark, POST, x, 0.1, z, 0, 0, 0, 1, 0.5, 1);
    }
  }
}

// Tied up, its two oars inside.
export function addBoat({ batch, materials }, { x, z, rot: turn = 0 }) {
  const { plank, plankDark, plankTile } = materials;
  batch.add(plankDark, HULL, x, 0.3, z, 0, turn, 0, 0.75, 0.45, 2.1);
  batch.add(plankDark, HULL_FLOOR, x, 0.16, z, 0, turn, 0, 0.62, 1, 1.85); // or the lake would show inside it
  batch.add(plank, boxGeo(1.3, 0.06, 0.26, plankTile), x, 0.28, z, 0, turn);
  const sternX = x + Math.sin(turn) * 1.25;
  const sternZ = z + Math.cos(turn) * 1.25;
  batch.add(plank, boxGeo(1.1, 0.06, 0.3, plankTile), sternX, 0.26, sternZ, 0, turn);
  for (const side of BOTH_SIDES) {
    const oarX = x + Math.cos(turn) * side * 0.2;
    const oarZ = z - Math.sin(turn) * side * 0.2;
    batch.add(plank, boxGeo(0.05, 0.04, 1.9, plankTile), oarX, 0.33, oarZ, 0, turn + side * 0.12, 0);
  }
}
