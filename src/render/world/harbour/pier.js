// The pier: a scanned one in Dark fantasy (Poly Haven's modular_wooden_pier, CC0), planks on poles in the other themes.
import * as THREE from 'three';
import { PIER } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { tonedMaterial } from '../scans.js';
import { random, randomBetween } from '../world-random.js';

const LENGTH = PIER.maxX - PIER.minX;
const WIDTH = PIER.maxZ - PIER.minZ;
const MIDDLE_X = (PIER.minX + PIER.maxX) / 2;
const MIDDLE_Z = (PIER.minZ + PIER.maxZ) / 2;
const PLANK_STEP = 0.32; // metres
const PLANKS = Math.ceil(LENGTH / PLANK_STEP);
const DRAWS_PER_PLANK = 3;

export function addPier(harbour) {
  const scan = THEME.id === 'dark' && MODELS.ph.modular_wooden_pier;
  if (scan) {
    skipPlankDraws();
    addScannedPier(harbour, scan);
  } else {
    addPlankPier(harbour);
  }
}

// The planks' numbers are used up here too, or everything the world places later would move.
function skipPlankDraws() {
  for (let draw = 0; draw < PLANKS * DRAWS_PER_PLANK; draw++) {
    random();
  }
}

// One section, repeated along the pier. They overlap by a quarter, as a section's planks stop short of its ends.
function addScannedPier({ batch, wet }, section) {
  const { x: sectionWidth, z: sectionLength } = section[0].size;
  const count = Math.ceil(LENGTH / (sectionLength * 0.75));
  for (let index = 0; index < count; index++) {
    const x = PIER.minX + sectionLength / 2 + (index * (LENGTH - sectionLength)) / (count - 1);
    const turn = Math.PI / 2 + (index % 2) * Math.PI;
    for (const part of section) {
      const y = 0.12 - part.size.y + index * 0.004; // a little higher each time, so the overlaps don't flicker
      batch.add(wet(tonedMaterial(part.mat)), part.geo, x, y, MIDDLE_Z, 0, turn, 0, WIDTH / sectionWidth, 1, 1);
    }
  }
}

function addPlankPier({ batch, materials }) {
  const { wood, woodDark } = materials;
  for (let index = 0; index < PLANKS; index++) {
    const plank = boxGeo(0.3, 0.12, WIDTH + randomBetween(-0.1, 0.1), 2);
    const x = PIER.minX + PLANK_STEP / 2 + index * PLANK_STEP;
    const z = MIDDLE_Z + randomBetween(-0.05, 0.05);
    batch.add(wood, plank, x, 0.08, z, 0, randomBetween(-0.01, 0.01));
  }
  for (let x = PIER.minX + 0.4; x < PIER.maxX; x += 2.2) {
    for (const z of [PIER.minZ + 0.2, PIER.maxZ - 0.2]) {
      batch.add(woodDark, new THREE.CylinderGeometry(0.15, 0.15, 3, 8), x, -1.2, z);
    }
  }
  for (const z of [PIER.minZ + 0.1, PIER.maxZ - 0.1]) {
    batch.add(woodDark, boxGeo(LENGTH, 0.2, 0.2, 2), MIDDLE_X, -0.1, z);
  }
}
