// The east gate: the arch between its two towers, the open doors, the banners and, outside, two statues.
import * as THREE from 'three';
import { WALL_HEIGHT, WALL_THICK } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { boxGeo } from '../builder.js';
import { MODELS } from '../models.js';
import { createCloth, layClothFlat } from './cloth.js';
import { tonedMaterial } from './scans.js';

const QUARTER_TURN = Math.PI / 2;
const GATE_X = 34;
const BANNER_COLOUR = 0x7a1d1d;
const DOOR_WIDTH = 3; // metres: two of them fill the way between the towers
const DOOR_HEIGHT = 4.6;
const OPEN_ANGLE = 1.2; // swung into the town
const BOTH_SIDES = [-1, 1];

export function addTownGate(site, batch, stone) {
  const { materials } = site;
  batch.add(stone, boxGeo(WALL_THICK + 0.4, 1.6, 8.4, 3), GATE_X, WALL_HEIGHT, 0);
  for (let block = 0; block < 7; block++) {
    batch.add(stone, boxGeo(WALL_THICK * 0.5, 0.7, 0.6, 3), GATE_X + 0.3, WALL_HEIGHT + 1.15, -3.6 + block * 1.2);
  }
  const arch = new THREE.TorusGeometry(3.4, 0.35, 8, 20, Math.PI);
  batch.add(materials.stoneDark, arch, GATE_X + 0.8, 3.1, 0, 0, QUARTER_TURN, 0, 1, 0.22, 1);
  addDoors(batch, materials);
  addBanners(site, batch);
  addStatues(batch, materials);
}

// Dark fantasy: a scanned castle door (Poly Haven, CC0).
function addDoors(batch, materials) {
  const scan = THEME.id === 'dark' && MODELS.ph.large_castle_door;
  if (!scan) {
    for (const side of BOTH_SIDES) {
      const leaf = boxGeo(0.12, 3.2, 3.2, 2);
      batch.add(materials.woodDark, leaf, GATE_X - 2.2, 1.6, side * 3.25, 0, side * OPEN_ANGLE);
    }
    return;
  }
  const leaves = scan.filter(part => /left|right/.test(part.name));
  leaves.forEach((leaf, index) => addDoorLeaf(batch, leaf, BOTH_SIDES[index]));
}

// Hinged on its tower's inner face.
function addDoorLeaf(batch, { geo: geometry, mat: material }, side) {
  const { min, max } = geometry.boundingBox;
  const isRightLeaf = min.x + max.x > 0;
  const hinged = geometry.clone().translate(isRightLeaf ? -max.x : -min.x, 0, -(min.z + max.z) / 2);
  const turn = side * (QUARTER_TURN + OPEN_ANGLE) + (isRightLeaf ? Math.PI : 0);
  const scaleX = DOOR_WIDTH / (max.x - min.x);
  const scaleY = DOOR_HEIGHT / (max.y - min.y);
  batch.add(tonedMaterial(material), hinged, GATE_X - 0.65, 0, side * 3, 0, turn, 0, scaleX, scaleY, 1.8);
}

function addBanners({ textures, materials }, batch) {
  const cloth = textures.clothP
    ? createCloth(textures, new THREE.Color(BANNER_COLOUR).multiplyScalar(1.15))
    : new THREE.MeshStandardMaterial({ color: BANNER_COLOUR, roughness: 0.9, side: THREE.DoubleSide });
  for (const side of BOTH_SIDES) {
    const banner = layClothFlat(new THREE.PlaneGeometry(1.0, 2.4), 1.0, 2.4);
    batch.add(cloth, banner, GATE_X + 2.25, 3.6, side * 5.2, 0, QUARTER_TURN);
    batch.add(materials.brass, new THREE.CircleGeometry(0.28, 16), GATE_X + 2.27, 3.9, side * 5.2, 0, QUARTER_TURN);
  }
}

// Two weathered statues (Poly Haven, CC0; Dark fantasy only) either side of the road, looking out at the wilds. On
// plinths, or the grass would hide their feet.
function addStatues(batch, materials) {
  const scan = THEME.id === 'dark' && MODELS.ph.gothic_statue;
  if (!scan) return;
  const parts = scan.map(part => ({ geometry: part.geo, material: createStatueStone(part.mat) }));
  const x = GATE_X + 4.6;
  for (const side of BOTH_SIDES) {
    const z = side * 6.6;
    batch.add(materials.stoneDark, boxGeo(1.9, 0.7, 1.9, 2), x, 0.35, z);
    batch.add(materials.stone, boxGeo(2.1, 0.12, 2.1, 2), x, 0.76, z);
    for (const { geometry, material } of parts) {
      batch.add(material, geometry, x, 0.82, z, 0, QUARTER_TURN, 0, 1.3, 1.3, 1.3);
    }
  }
}

// The scan's pale sheen dulled to old stone.
function createStatueStone(source) {
  const stone = Object.assign(tonedMaterial(source).clone(), { metalness: 0, roughness: 1, envMapIntensity: 0.35 });
  stone.color.setScalar(0.55);
  return stone;
}
