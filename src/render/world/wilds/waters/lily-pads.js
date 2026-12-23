// Lily pads on the lake and the pond, each with a notch cut out of it, and a pale flower beside a few.
import * as THREE from 'three';
import { inWater } from '../../../../../shared/world.js';
import { FULL_TURN, getLakeKind, getLakePoint } from './shores.js';

const PAD = new THREE.CircleGeometry(1, 11, 0.4, FULL_TURN - 0.55).rotateX(-Math.PI / 2);
const FLOWER = new THREE.ConeGeometry(0.07, 0.07, 6, 1, true).rotateX(Math.PI).translate(0, 0.035, 0);

const AREA_PER_GROUP = 22; // square metres
const FROM_SHORE = 0.8; // metres
const FLOWER_CHANCE = 0.13;

// The meshes: the pads and the flowers, those there are any of.
export function createLilyPads({ lakes, random, randomBetween }) {
  const chance = { random, randomBetween };
  const { pads, flowers } = placePads(lakes, chance);
  const meshes = [];
  if (pads.length) meshes.push(createPads(pads, chance));
  if (flowers.length) meshes.push(createFlowers(flowers));
  return meshes;
}

function placePads(lakes, { random, randomBetween }) {
  const pads = [];
  const flowers = [];
  for (const lake of lakes) {
    const groups = Math.round(((lake.w * lake.d) / AREA_PER_GROUP) * getLakeKind(lake).lilies);
    for (let group = 0; group < groups; group++) {
      const [middleX, middleZ] = getLakePoint(lake, random() * FULL_TURN, randomBetween(0.35, 0.85));
      const count = 3 + Math.floor(random() * 6);
      for (let pad = 0; pad < count; pad++) {
        const x = middleX + randomBetween(-1.1, 1.1);
        const z = middleZ + randomBetween(-1.1, 1.1);
        if (!inWater(lake, x, z, -FROM_SHORE)) continue;
        pads.push({ x, z, size: randomBetween(0.16, 0.34) });
        if (random() < FLOWER_CHANCE) {
          flowers.push({ x: x + randomBetween(-0.05, 0.05), z: z + randomBetween(-0.05, 0.05) });
        }
      }
    }
  }
  return { pads, flowers };
}

function createPads(pads, { random, randomBetween }) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const mesh = new THREE.InstancedMesh(PAD, material, pads.length);
  const holder = new THREE.Object3D();
  pads.forEach(({ x, z, size }, index) => {
    holder.position.set(x, 0.065, z);
    holder.rotation.set(0, random() * FULL_TURN, 0);
    holder.scale.set(size, 1, size);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    const green = [randomBetween(0.03, 0.05), randomBetween(0.05, 0.075), randomBetween(0.015, 0.03)];
    mesh.setColorAt(index, new THREE.Color(...green));
  });
  mesh.receiveShadow = true;
  return mesh;
}

function createFlowers(flowers) {
  const material = new THREE.MeshStandardMaterial({ color: 0x9a9284, roughness: 0.7, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(FLOWER, material, flowers.length);
  const place = new THREE.Matrix4();
  flowers.forEach(({ x, z }, index) => {
    mesh.setMatrixAt(index, place.makeTranslation(x, 0.07, z));
  });
  mesh.receiveShadow = true;
  return mesh;
}
