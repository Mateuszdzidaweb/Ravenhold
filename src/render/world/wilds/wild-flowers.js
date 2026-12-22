// Heather, foxgloves and rings of mushrooms, in the map's patches: one instanced mesh for each kind.
import * as THREE from 'three';
import { createFoxglove, createHeather, createMushroom } from './flower-shapes.js';

const FULL_TURN = Math.PI * 2;

const KINDS = [
  { kind: 'heather', createShape: createHeather, side: THREE.FrontSide, pickSpots: pickHeatherSpots },
  { kind: 'foxglove', createShape: createFoxglove, side: THREE.DoubleSide, pickSpots: pickFoxgloveSpots },
  { kind: 'mushrooms', createShape: createMushroom, side: THREE.FrontSide, pickSpots: pickRingSpots },
];

export function addWildFlowers(tools, patches) {
  const spots = pickAllSpots(tools, patches);
  for (const { kind, createShape, side } of KINDS) {
    if (!spots[kind].length) continue;
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side });
    tools.world.town.add(createFlowers(createShape(), material, spots[kind], tools.random));
  }
}

// In the order of the map's list, as they share one sequence. Returns kind -> [[x, z, scale], ...].
function pickAllSpots(tools, patches) {
  const spots = { heather: [], foxglove: [], mushrooms: [] };
  for (const patch of patches) {
    const plant = KINDS.find(({ kind }) => kind === patch.kind);
    if (plant) spots[patch.kind].push(...plant.pickSpots(tools, patch));
  }
  return spots;
}

function pickHeatherSpots(tools, patch) {
  return pickScatteredSpots(tools, patch, { density: 1.6, smallest: 0.7, biggest: 1.4 });
}

function pickFoxgloveSpots(tools, patch) {
  return pickScatteredSpots(tools, patch, { density: 0.9, smallest: 0.75, biggest: 1.25 });
}

// `density` is in plants a square metre.
function pickScatteredSpots({ random, randomBetween }, patch, { density, smallest, biggest }) {
  const { x, z, w: width, d: depth } = patch;
  const spots = [];
  const count = Math.round(width * depth * density);
  for (let index = 0; index < count; index++) {
    const angle = random() * FULL_TURN;
    const reach = Math.sqrt(random()) * 0.5;
    const spotX = x + Math.cos(angle) * width * reach;
    spots.push([spotX, z + Math.sin(angle) * depth * reach, randomBetween(smallest, biggest)]);
  }
  return spots;
}

function pickRingSpots({ random, randomBetween }, { x, z, w: width, d: depth }) {
  const spots = [];
  const count = 9 + Math.floor(random() * 7);
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * FULL_TURN + randomBetween(-0.15, 0.15);
    const radius = (width / 2) * randomBetween(0.85, 1.1);
    const spotZ = z + (Math.sin(angle) * radius * depth) / width;
    spots.push([x + Math.cos(angle) * radius, spotZ, randomBetween(0.7, 1.4)]);
  }
  return spots;
}

function createFlowers(shape, material, spots, random) {
  const mesh = new THREE.InstancedMesh(shape, material, spots.length);
  const flower = new THREE.Object3D();
  spots.forEach(([x, z, scale], index) => {
    flower.position.set(x, 0, z);
    flower.rotation.set(0, random() * FULL_TURN, 0);
    flower.scale.setScalar(scale);
    flower.updateMatrix();
    mesh.setMatrixAt(index, flower.matrix);
  });
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  return mesh;
}
