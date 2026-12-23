// The Frozen Shrine: a ring of warriors held in the ice round an altar.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { createModelFigure } from '../../models/figures/figure.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { createGlowingIce } from './ice-materials.js';
import { BOX, SHARD } from './shapes.js';

const WARRIORS = 6;
const LIGHT = [0.06, 0.15, 0.23]; // the colour of the pool of light on the floor

export function addShrine({ group, findPlace, pools }) {
  const shrine = findPlace('shrine');
  if (!shrine) return;
  addWarriors(group, shrine);
  addAltar(group, shrine);
  pools.push({ x: shrine.x, z: shrine.z, r: 5, col: LIGHT, flick: 0 });
}

// Facing the altar, each in a clear block of ice.
function addWarriors(group, shrine) {
  const statues = [];
  const blocks = [];
  for (let index = 0; index < WARRIORS; index++) {
    const angle = (index / WARRIORS) * FULL_TURN + 0.3;
    const x = shrine.x + Math.cos(angle) * shrine.r * 0.72;
    const z = shrine.z + Math.sin(angle) * shrine.r * 0.72;
    const facing = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    const warrior = createFrozenWarrior(index);
    if (warrior) {
      warrior.position.set(x, 0, z);
      warrior.rotation.y = facing;
      group.add(warrior);
    } else {
      statues.push({ x, y: 0.9, z, sx: 0.7, sy: 1.8, sz: 0.5, ry: -angle });
    }
    blocks.push({ x, y: -0.15, z, sx: 1.7, sy: 1.25, sz: 1.3, ry: facing + randomBetween(-0.3, 0.3) });
  }
  if (statues.length > 0) group.add(createCopies(BOX, createStatueMaterial(), statues));
  group.add(createCopies(SHARD, createClearIce(), blocks, false));
}

// Caught mid-swing: posed once and never animated. Nothing when its model isn't loaded.
function createFrozenWarrior(index) {
  const warrior = createModelFigure('frozen_warrior');
  if (!warrior) return null;
  warrior.swing();
  warrior.update(0.22 + (index % 3) * 0.12, 0);
  warrior.root.traverse(part => {
    if (part.isMesh) part.castShadow = true;
  });
  return warrior.root;
}

function createStatueMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xa8c8d8, roughness: 0.25, transparent: true, opacity: 0.8 });
}

function createClearIce() {
  return new THREE.MeshStandardMaterial({
    color: 0xc8ecff,
    emissive: 0x15405c,
    emissiveIntensity: 0.6,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    flatShading: true,
  });
}

// Two steps of dark stone, snow lying on top, a crystal glowing on it.
function addAltar(group, { x, z }) {
  const stone = new THREE.MeshStandardMaterial({ color: 0x66707e, roughness: 0.85 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xe2eaf0, roughness: 0.95 });
  const steps = [
    { x, y: 0.12, z, sx: 3.2, sy: 0.24, sz: 2.0 },
    { x, y: 0.55, z, sx: 2.2, sy: 0.7, sz: 1.2 },
  ];
  const lyingSnow = [
    { x, y: 0.93, z, sx: 2.1, sy: 0.08, sz: 1.1 },
    { x: x - 1.1, y: 0.26, z, sx: 0.9, sy: 0.05, sz: 1.9 },
  ];
  const crystals = [
    { x, y: 0.95, z, s: 0.7, ry: 0.4 },
    { x: x + 0.3, y: 0.95, z: z + 0.15, s: 0.45, rz: 0.4 },
    { x: x - 0.3, y: 0.95, z: z - 0.1, s: 0.4, rz: -0.35 },
  ];
  group.add(createCopies(BOX, stone, steps));
  group.add(createCopies(BOX, snow, lyingSnow));
  group.add(createCopies(SHARD, createGlowingIce(0xbff2ff, 0x2a9ccc), crystals));
}
