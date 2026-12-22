// Fallen leaves under the wild trees (Dark fantasy; Poly Haven's Forest Leaves 02, CC0; tools/litter_textures.py): a
// ragged pool round each tree, wider than its crown, which hides its own foot from the camera. All one mesh.
//
// It isn't part of the ground's shader, which has no texture to spare (ground-shader.js).
import * as THREE from 'three';
import { createRandom } from '../../random.js';
import { sampleMask } from '../ground/ground-area.js';

const FULL_TURN = Math.PI * 2;
const HEIGHT = 0.025; // metres above the ground
const TILE = 3; // metres to one repeat
const SPOKES = 20;

export function addLeafLitter({ textures, world, plants }, { dirt }) {
  const { litterP: leaves } = textures;
  if (!plants.hasCardBushes || !leaves || !plants.wildTrees.length) return;
  const litter = new THREE.Mesh(createPools(plants.wildTrees, dirt), createLitterMaterial(leaves));
  litter.receiveShadow = true;
  litter.renderOrder = -1;
  litter.name = 'leafLitter';
  world.town.add(litter);
}

function createPools(trees, dirt) {
  const { random } = createRandom(4409);
  const pools = { dirt, positions: [], uvs: [], colours: [], indices: [] };
  for (const [x, z] of trees) {
    addPool(pools, x, z, random);
  }
  const geometry = new THREE.BufferGeometry();
  const normals = pools.positions.map((_, index) => (index % 3 === 1 ? 1 : 0)); // straight up
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pools.positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(pools.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(pools.colours, 4));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(pools.indices);
  return geometry;
}

// Thick in the middle and out to a first ring, thinning to nothing at a second.
function addPool(pools, treeX, treeZ, random) {
  const radius = 4.2 + random() * 1.8;
  const x = treeX + (random() - 0.5) * 1.2;
  const z = treeZ + (random() - 0.5) * 1.2;
  const phase = random() * 6.3;
  const middle = addCorner(pools, x, z, 0.95);
  const inner = [];
  const outer = [];
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    const angle = (spoke / SPOKES) * FULL_TURN;
    const waves = 0.22 * Math.sin(angle * 3 + phase) + 0.14 * Math.sin(angle * 5 + phase * 2.1);
    const raggedness = 1 + waves + (random() - 0.5) * 0.18;
    const reachX = Math.cos(angle) * radius * raggedness;
    const reachZ = Math.sin(angle) * radius * raggedness;
    inner.push(addCorner(pools, x + reachX * 0.55, z + reachZ * 0.55, 0.8));
    outer.push(addCorner(pools, x + reachX, z + reachZ, 0));
  }
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    const next = (spoke + 1) % SPOKES;
    pools.indices.push(middle, inner[next], inner[spoke]);
    pools.indices.push(inner[spoke], inner[next], outer[next]);
    pools.indices.push(inner[spoke], outer[next], outer[spoke]);
  }
}

// `cover` is 0 to 1; there are no leaves on the roads and camps.
function addCorner({ dirt, positions, uvs, colours }, x, z, cover) {
  positions.push(x, HEIGHT, z);
  uvs.push(x / TILE, z / TILE);
  colours.push(1, 1, 1, cover * Math.max(0, 1 - 1.6 * sampleMask(dirt, x, z)));
  return positions.length / 3 - 1;
}

// The vertex colour's alpha is the cover. The scan's pale leaves reach further out than its dark earth, for a ragged
// edge (0.069 is the scan's average brightness).
const RAGGED_EDGE = `#include <color_fragment>
diffuseColor.rgb = sampledDiffuseColor.rgb * diffuse;
diffuseColor.a = vColor.a
  + (dot(sampledDiffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / 0.069 - 1.0) * 0.6 - 0.2;`;

// Solid, its edge cut out: see-through, it cost 0.15 to 0.5 ms a frame where it filled the view.
function createLitterMaterial(leaves) {
  const material = new THREE.MeshStandardMaterial({
    map: leaves.map,
    normalMap: leaves.normal,
    vertexColors: true,
    alphaTest: 0.5,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', RAGGED_EDGE);
  };
  material.customProgramCacheKey = () => 'leafLitter';
  return material;
}
