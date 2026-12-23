// Any tree or bush, by its kind.
import { createBirch, createOak } from './broadleaf.js';
import { createCypress, createPine } from './conifers.js';
import { createLeafyBush } from './leafy-bush.js';
import { pickTint } from './tree-tints.js';

const KINDS = {
  oak: createOak,
  birch: createBirch,
  pine: createPine,
  cypress: createCypress,
  bush: createLeafyBush,
};

// `place`: { x, z, scale }. `materials`: createTreeMaterials', with `bakedOaks` if there are any (baked-oak.js).
// Returns a Batch (builder.js) for the caller to build, so that each tree can fade by itself.
export function createTree(kind, place, materials) {
  const tint = pickTint(materials.palette);
  return KINDS[kind](place, materials, tint);
}
