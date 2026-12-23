// Trees and bushes, planted one by one. Each tree is an object of its own, so it can fade when it hides the hero.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { MODELS } from '../../models.js';
import { createBakedOaks } from '../../nature/baked-oak.js';
import { withOwnPlantSequence } from '../../nature/sequence.js';
import { createTreeMaterials } from '../../nature/tree-materials.js';
import { createTree } from '../../nature/tree.js';
import { PLANT_PALETTE } from '../ground/grass.js';
import { MAP_MARKS } from '../map-marks.js';
import { random } from '../world-random.js';
import { createDeadTree } from './dead-tree.js';

const isDark = THEME.id === 'dark';

// Dark fantasy's trees are smaller, the birches (the tallest trunks) most.
const TREE_SCALE = isDark ? { birch: 0.55, pine: 0.65, oak: 0.7 } : {};
const TOWN_EDGE = 36; // metres from the middle of the town

// `isKeptClear(x, z)`: nothing is planted there.
export function createPlants({ textures, world, time }, isKeptClear) {
  const materials = createTreeMaterials(textures, time, PLANT_PALETTE);
  if (isDark) materials.bakedOaks = createBakedOaks(MODELS.phTree, time);
  // Dark fantasy's bushes are photographs on cards, all built together at the end (undergrowth.js)
  const hasCardBushes = isDark && Boolean(textures.bushCards);
  const bushes = []; // [x, z, scale]
  const wildTrees = []; // [x, z]

  function addTree(x, z, scale, species = pickSpecies(x)) {
    if (isKeptClear(x, z)) return;
    if (hasCardBushes && (x > TOWN_EDGE || Math.abs(z) > TOWN_EDGE)) wildTrees.push([x, z]);
    MAP_MARKS.trees.push([x, z, species, scale]);
    addStandingTree(world, createTree(species, { x, z, scale: scale * (TREE_SCALE[species] ?? 1) }, materials));
  }

  function addCypress(x, z) {
    MAP_MARKS.trees.push([x, z, 'cypress', 1]);
    addStandingTree(world, createTree('cypress', { x, z, scale: 1 }, materials));
  }

  // One of its own kind: its shape comes from its own seed, whatever is planted before it.
  function addGiantOak(x, z, scale) {
    MAP_MARKS.trees.push([x, z, 'oak', scale]);
    const tree = withOwnPlantSequence(8111, () => createTree('oak', { x, z, scale }, materials));
    addStandingTree(world, tree);
  }

  function addBush(batch, x, z, scale) {
    if (isKeptClear(x, z)) return;
    MAP_MARKS.bushes.push([x, z, scale]);
    // built even where it is not used, so the trees planted after it keep their shapes
    const bush = createTree('bush', { x, z, scale }, materials);
    if (hasCardBushes) {
      bushes.push([x, z, scale]);
      return;
    }
    for (const [material, shapes] of bush.groups) {
      if (!batch.groups.has(material)) batch.groups.set(material, []);
      batch.groups.get(material).push(...shapes);
    }
  }

  const addDeadTree = (x, z, scale) => addStandingTree(world, createDeadTree(materials.bark, x, z, scale));

  return { addTree, addCypress, addGiantOak, addBush, addDeadTree, hasCardBushes, bushes, wildTrees };
}

// Pines grow only outside the gate.
function pickSpecies(x) {
  if (x > 34 && random() < 0.35) return 'pine';
  return random() < 0.3 ? 'birch' : 'oak';
}

function addStandingTree(world, tree) {
  tree.groups = new Map([...tree.groups].map(([material, shapes]) => [cloneWithShader(material), shapes]));
  const object = tree.build();
  world.town.add(object);
  object.updateMatrixWorld(true);
  // the ambient occlusion pass knows no cut-outs: it drew the baked leaf cards as solid black squares
  object.traverse(part => {
    if (part.isMesh && part.material.userData.isBakedLeaf) world.noAO.push(part);
  });
  world.fadeables.push({
    group: object,
    box: new THREE.Box3().setFromObject(object),
    mats: [...tree.groups.keys()],
    opacity: 1,
    tree: true,
  });
}

function cloneWithShader(source) {
  const material = source.clone();
  material.onBeforeCompile = source.onBeforeCompile;
  material.customProgramCacheKey = source.customProgramCacheKey;
  return material;
}
