// The trees people know by name: the Old Oak, the tree split by lightning and the hanging tree.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { tonedMaterialFor } from '../scans.js';
import { createAssembly, createPlacement } from './assembly.js';
import { SHAFT } from './shapes.js';

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

// metres
const SPLIT_TREE_HEIGHT = 4.6;
const HANGING_TREE_HEIGHT = 5.2;

const ROOT = new THREE.CylinderGeometry(0.12, 0.3, 1, 6).rotateZ(QUARTER_TURN).translate(0.5, 0, 0);
const NOOSE = new THREE.TorusGeometry(0.13, 0.018, 4, 12);

const BUILDERS = { oak: addOldOak, split: addSplitTree, hanging: addHangingTree };

export function addLandmarkTree(tools, tree) {
  BUILDERS[tree.kind](tools, tree);
}

function addOldOak({ batch, materials, plants, randomBetween }, { x, z, s: scale = 2.6 }) {
  plants.addGiantOak(x, z, scale);
  // its roots, thick on the ground
  for (let index = 0; index < 7; index++) {
    const angle = (index / 7) * FULL_TURN + randomBetween(-0.2, 0.2);
    const rootX = x + Math.cos(angle) * 0.9;
    const rootZ = z + Math.sin(angle) * 0.9;
    batch.add(materials.bark, ROOT, rootX, 0.08, rootZ, 0, -angle, 0.35, randomBetween(1.3, 2.0), 1, 1);
  }
}

// Two halves, burnt black, leaning apart, and a fallen bough.
function addSplitTree({ batch, materials }, { x, z }) {
  const trunk = MODELS.ph.dead_tree_trunk_02?.[0];
  if (!trunk) return;
  const { charred, plankTile } = materials;
  const scale = SPLIT_TREE_HEIGHT / trunk.size.y;
  batch.add(charred, trunk.geo, x - 0.25, -0.1, z, 0, 3.5, -0.32, scale, scale, scale);
  batch.add(charred, trunk.geo, x + 0.25, -0.1, z, 0, 0.4, 0.32, scale, scale, scale);
  batch.add(charred, boxGeo(0.3, 0.3, 3.2, plankTile), x + 1.9, 0.15, z + 1.0, 0, 0.7, 0);
}

// A bough reaching out, a rope from it, the noose empty.
function addHangingTree({ batch, materials }, { x, z }) {
  const trunk = MODELS.ph.dead_quiver_trunk?.[0];
  if (!trunk) return;
  const scale = HANGING_TREE_HEIGHT / trunk.size.y;
  const material = tonedMaterialFor('dead_quiver_trunk', trunk.mat);
  batch.add(material, trunk.geo, x, 0, z, 0, 1.1, 0, scale, scale, scale);
  const addPart = createAssembly(batch, createPlacement({ at: [x, 3.7, z], turn: [0, 0.3, 0] }));
  addPart(materials.bark, SHAFT, { at: [1.0, 0.1, 0], turn: [0, 0, QUARTER_TURN - 0.25], size: [5.5, 2.2, 5.5] });
  addPart(materials.rope, SHAFT, { at: [1.75, -0.55, 0], size: [0.6, 1.0, 0.6] });
  addPart(materials.rope, NOOSE, { at: [1.75, -1.2, 0], turn: [0, 0.3, 0] });
}
