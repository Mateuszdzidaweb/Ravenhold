// High fantasy's own props: iron braziers for street lamps, rune stones for tents and a witch's fire for the campfire.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { addCrystals, addRuneCircle } from '../fantasy-magic.js';
import { addEmitter, addFireLight } from '../fires.js';
import { createLanternLight } from '../lantern-light.js';
import { randomBetween } from '../world-random.js';

const QUARTER_TURN = Math.PI / 2;
const FULL_TURN = Math.PI * 2;
const WITCH_LIGHT = { colour: 0x4aff7a, strength: 12, reach: 16, decay: 1.5 };

const createRoughStone = colour =>
  new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, flatShading: true });

// Burning day and night.
export function addBrazier({ materials, batch, world }, { x, z }) {
  const { iron } = materials;
  for (let leg = 0; leg < 3; leg++) {
    const angle = (leg / 3) * FULL_TURN;
    const legX = x + Math.cos(angle) * 0.22;
    const legZ = z + Math.sin(angle) * 0.22;
    const shape = new THREE.CylinderGeometry(0.03, 0.04, 1.25, 5);
    batch.add(iron, shape, legX, 0.6, legZ, Math.sin(angle) * 0.3, 0, -Math.cos(angle) * 0.3);
  }
  batch.add(iron, new THREE.CylinderGeometry(0.4, 0.22, 0.3, 12, 1, true), x, 1.25, z);
  batch.add(iron, new THREE.TorusGeometry(0.4, 0.03, 4, 16), x, 1.4, z, QUARTER_TURN);
  const coals = new THREE.MeshStandardMaterial({ color: 0x1a0800, emissive: 0xff5a10, emissiveIntensity: 3 });
  batch.add(coals, new THREE.CircleGeometry(0.36, 12), x, 1.3, z, -QUARTER_TURN);
  addEmitter(world, x, 1.35, z, { type: 'fire', rate: 28, scale: 0.7 });
  const light = createLanternLight(x, 2.0, z, 0, 14);
  light.color.set(0xff8a3a);
  world.town.add(light);
  world.lamps.push({ light, day: 2.5, night: 7 });
}

// Three standing stones with glowing runes, another lying across them.
export function addRuneStones({ batch }, { x, z }) {
  const stone = createRoughStone(0x4a4a52);
  const rune = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5aff8a).multiplyScalar(2.4) });
  for (let index = 0; index < 3; index++) {
    const angle = (index / 3) * FULL_TURN + randomBetween(0, 1);
    const stoneX = x + Math.cos(angle);
    const stoneZ = z + Math.sin(angle) * 0.9;
    const height = randomBetween(2.0, 2.8);
    const shape = new THREE.CylinderGeometry(0.28, 0.42, height, 5);
    const turns = [randomBetween(-0.1, 0.1), randomBetween(0, 3), randomBetween(-0.1, 0.1)];
    batch.add(stone, shape, stoneX, height / 2, stoneZ, ...turns, 1, 1, 0.6);
    for (let row = 0; row < 3; row++) {
      const runeX = stoneX + Math.cos(angle) * 0.01;
      const runeZ = stoneZ + Math.sin(angle) * 0.01;
      const turn = -angle + QUARTER_TURN + Math.PI;
      batch.add(rune, new THREE.PlaneGeometry(0.12, 0.2), runeX, 0.6 + row * 0.45, runeZ, 0, turn, 0);
    }
  }
  batch.add(stone, boxGeo(2.4, 0.4, 0.6, 2), x, 2.4, z, 0, randomBetween(0, 3), 0.05);
}

// Green fire on a stone altar in a circle of runes, with graves and bones around it.
export function addWitchFire({ batch, world }, { x, z }) {
  const stone = createRoughStone(0x3e3e46);
  const bone = new THREE.MeshStandardMaterial({ color: 0xd6ccb4, roughness: 0.85 });
  batch.add(stone, new THREE.CylinderGeometry(0.75, 0.9, 0.5, 8), x, 0.25, z);
  const circle = addRuneCircle(world, x, z, { radius: 3.2, y: 0.04, colour: '#4aff7a', opacity: 0.8 });
  circle.material.userData.noShadow = true;
  world.pulse.push({ mat: circle.material, base: 0.55, amp: 0.3, speed: 1.3 });
  addEmitter(world, x, 0.55, z, { type: 'fire', rate: 50, scale: 1.1, color: 'green' });
  addFireLight(world, x, 1.6, z, WITCH_LIGHT);
  for (let index = 0; index < 14; index++) {
    const angle = randomBetween(0, 6.28);
    const distance = randomBetween(2, 9);
    const spotX = x + Math.cos(angle) * distance;
    const spotZ = z + Math.sin(angle) * distance * 0.8;
    if (index < 8) addGrave(batch, stone, spotX, spotZ);
    else addBones(batch, bone, spotX, spotZ);
  }
  batch.add(bone, new THREE.SphereGeometry(0.1, 10, 8), x + 1.2, 0.08, z + 0.6);
  batch.add(bone, new THREE.SphereGeometry(0.1, 10, 8), x - 0.9, 0.08, z - 1.1);
  addCrystals(batch, x + 3.5, z - 2.5, 0x4aff8a);
  addCrystals(batch, x - 4, z + 3, 0x4aff8a, 0.8);
}

function addGrave(batch, stone, x, z) {
  const turns = [randomBetween(-0.15, 0.15), randomBetween(-0.4, 0.4) - 0.6, randomBetween(-0.15, 0.15)];
  batch.add(stone, boxGeo(0.5, 0.75, 0.14, 1), x, 0.36, z, ...turns);
  const roundTop = new THREE.CylinderGeometry(0.25, 0.25, 0.14, 10, 1, false, 0, Math.PI);
  batch.add(stone, roundTop, x, 0.74, z, QUARTER_TURN, randomBetween(-0.4, 0.4) - 0.6, QUARTER_TURN);
}

function addBones(batch, bone, x, z) {
  for (let index = 0; index < 4; index++) {
    const shape = new THREE.CylinderGeometry(0.02, 0.025, randomBetween(0.2, 0.4), 5);
    const boneX = x + randomBetween(-0.2, 0.2);
    const boneZ = z + randomBetween(-0.2, 0.2);
    batch.add(bone, shape, boneX, 0.03, boneZ, QUARTER_TURN, randomBetween(0, 6), 0);
  }
}
