// Oaks and birches: a trunk that forks into boughs and branches, with leaves at the tips.
import * as THREE from 'three';
import { Batch } from '../builder.js';
import { createBakedOak } from './baked-oak.js';
import { addLeafCards, skipLeafCards } from './leaf-cards.js';
import { addLimb, traceLimb, turnAside } from './limbs.js';
import { hashOf } from './noise.js';
import { random, randomBetween, withOwnPlantSequence } from './sequence.js';

const TAU = Math.PI * 2;
const ROOTS = 5;

// Metres, for a tree of size 1. `forks`: how often a bough forks again. `aside`: how far a branch turns from the one
// it grows from, at most, in radians. `cards`: of leaves at each tip; `painted` and `photo`: how far they spread and
// how big they are. `sprays`: see leaf-cards.js.
const OAK = {
  bark: 'bark',
  trunk: { height: 3.4, radius: 0.32, bend: 0.12, hasRoots: true },
  crown: { rise: 1.0, radius: 3.0 },
  boughs: { count: 5, length: 2.3, outward: 0.85, forks: 3 },
  top: 1.2,
  branches: { droop: 0.04, aside: 0.8 },
  leaves: {
    cards: 14,
    hue: 0,
    light: 1,
    painted: { spread: 1.05, size: 1.05 },
    photo: { spread: 1.1, size: 1.1 },
  },
  sprays: [
    [0, 0],
    [1, 0],
    [2, 1],
    [2, 0],
  ],
};
const BIRCH = {
  bark: 'birch',
  trunk: { height: 5.5, radius: 0.15, bend: 0.05, hasRoots: false },
  crown: { rise: 0.3, radius: 2.0 },
  boughs: { count: 4, length: 1.8, outward: 0.45, forks: 2 },
  top: 1.6,
  branches: { droop: 0.12, aside: 0.6 },
  leaves: {
    cards: 9,
    hue: 0.02,
    light: 1.15,
    painted: { spread: 0.75, size: 0.75 },
    photo: { spread: 0.8, size: 0.95 },
  },
  sprays: [
    [0, 1],
    [1, 1],
    [3, 1],
  ],
};

export function createOak(place, materials, tint) {
  if (!materials.bakedOaks) return createBroadleaf(OAK, place, materials, tint);
  // grown though it isn't used, so that every plant after it keeps its shape
  const { tips } = growBroadleaf(OAK, place);
  skipLeafCards(tips.length * OAK.leaves.cards);
  return createBakedOak(place, materials.bakedOaks, tint);
}

export const createBirch = (place, materials, tint) => createBroadleaf(BIRCH, place, materials, tint);

function createBroadleaf(kind, place, materials, tint) {
  const tree = growBroadleaf(kind, place);
  const batch = new Batch();
  for (const limb of tree.limbs) {
    addLimb(batch, materials[kind.bark], limb);
  }
  if (materials.hasLeafPhotos) addPhotoLeaves(batch, materials.leaf, tree, kind, place, tint);
  else addPaintedLeaves(batch, materials.leaf, tree, kind, place, tint);
  return batch;
}

function addPaintedLeaves(batch, material, { tips, crown }, { leaves }, { scale }, tint) {
  const cluster = createCluster(crown, leaves, leaves.painted, scale);
  const ownTint = { ...tint, hue: tint.hue + leaves.hue, light: tint.light * leaves.light };
  for (const tip of tips) {
    addLeafCards(batch, material, tip, cluster, ownTint);
  }
}

// From a sequence of their own. The first one goes on as if they had been painted leaves, so that every plant after
// them keeps its shape.
function addPhotoLeaves(batch, material, { tips, crown }, { leaves, sprays }, { x, z, scale }, tint) {
  const cluster = createCluster(crown, leaves, leaves.photo, scale);
  const ownTint = { ...tint, hue: tint.hue + leaves.hue };
  skipLeafCards(tips.length * leaves.cards);
  withOwnPlantSequence(Math.floor(hashOf(x, z) * 2147483646) + 1, () => {
    for (const tip of tips) {
      addLeafCards(batch, material, tip, cluster, ownTint, sprays);
    }
  });
}

function createCluster(crown, { cards }, { spread, size }, scale) {
  return { crown, count: cards, spread: spread * scale, size: size * scale };
}

// Returns its limbs (see addLimb), the tips where leaves grow, and its crown.
function growBroadleaf(kind, { x, z, scale }) {
  const { trunk, crown, boughs } = kind;
  const foot = new THREE.Vector3(x, 0, z);
  const radius = trunk.radius * scale;
  const lean = new THREE.Vector3(randomBetween(-0.08, 0.08), 1, randomBetween(-0.08, 0.08));
  const points = traceLimb(foot, lean, { length: trunk.height * scale, bends: 4, bend: trunk.bend });
  const tree = { limbs: [{ points, from: radius, to: radius * 0.55 }], tips: [] };
  if (trunk.hasRoots) growRoots(tree, foot, scale);

  const top = points.at(-1);
  for (let index = 0; index < boughs.count; index++) {
    const angle = (index / boughs.count) * TAU + randomBetween(0, 0.8);
    const direction = new THREE.Vector3(Math.cos(angle) * boughs.outward, 1, Math.sin(angle) * boughs.outward);
    growBranch(tree, kind, {
      start: points[Math.max(2, points.length - 1 - (index % 2))],
      direction: direction.normalize(),
      length: boughs.length * scale,
      radius: radius * 0.55,
      forks: boughs.forks,
    });
  }
  const upward = new THREE.Vector3(0, 1, 0);
  growBranch(tree, kind, { start: top, direction: upward, length: kind.top * scale, radius: radius * 0.4, forks: 1 });

  const center = top.clone().add(new THREE.Vector3(0, crown.rise * scale, 0));
  return { ...tree, crown: { center, radius: crown.radius * scale } };
}

function growRoots(tree, foot, scale) {
  for (let index = 0; index < ROOTS; index++) {
    const angle = (index / ROOTS) * TAU + randomBetween(0, 0.6);
    const end = new THREE.Vector3(Math.cos(angle) * 0.5 * scale, 0, Math.sin(angle) * 0.5 * scale);
    const start = new THREE.Vector3(0, 0.7 * scale, 0);
    tree.limbs.push({ points: [end.add(foot), start.add(foot)], from: 0.09 * scale, to: 0.2 * scale });
  }
}

// One, and those that grow from it: the first at its end, the others along it.
function growBranch(tree, kind, { start, direction, length, radius, forks }) {
  const { droop, aside } = kind.branches;
  const points = traceLimb(start, direction, { length, bends: 3, bend: 0.2, droop });
  const end = points.at(-1);
  tree.limbs.push({ points, from: radius, to: radius * 0.6 });
  if (forks === 0) {
    tree.tips.push(end);
    return;
  }
  const count = forks >= 2 ? 3 : 2;
  for (let index = 0; index < count; index++) {
    const along = points[Math.min(points.length - 1, 1 + Math.floor(random() * (points.length - 1)))];
    growBranch(tree, kind, {
      start: index === 0 ? end : along,
      direction: turnAside(direction, randomBetween(0.35, aside), randomBetween(0, TAU)),
      length: length * randomBetween(0.55, 0.72),
      radius: radius * 0.6,
      forks: forks - 1,
    });
  }
  if (forks === 1) tree.tips.push(end);
}
