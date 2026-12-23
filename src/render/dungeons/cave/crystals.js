// Glowing crystals: two clusters against the wall of every chamber, blue and violet.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { leanAtRandom } from '../scatter.js';

const CLUSTERS_PER_ROOM = 2;
const CRYSTALS_PER_CLUSTER = 5;
const BLUE = 0x6ad0ff;
const VIOLET = 0xb07aff;

export function addCrystals({ dungeon, group, isInside, lights, pools }) {
  const crystals = [];
  dungeon.rooms.forEach((room, index) => {
    for (let cluster = 0; cluster < CLUSTERS_PER_ROOM; cluster++) {
      const angle = index * 2.3 + cluster * 2.9;
      const x = room.x + Math.cos(angle) * room.r * 0.86;
      const z = room.z + Math.sin(angle) * room.r * 0.86;
      if (!isInside(x, z, 0.2)) continue;
      const colour = (index + cluster) % 2 === 0 ? BLUE : VIOLET;
      pools.push({ x, z, r: 3.2, col: new THREE.Color(colour).multiplyScalar(0.2).toArray(), flick: 0 });
      lights.push({ x, y: 1.2, z, colour, brightness: 4.5, reach: 10, flickers: false });
      placeCluster(crystals, x, z, colour);
    }
  });
  group.add(createCrystals(crystals));
}

function placeCluster(crystals, x, z, colour) {
  for (let count = 0; count < CRYSTALS_PER_CLUSTER; count++) {
    const at = { x: x + randomBetween(-0.6, 0.6), z: z + randomBetween(-0.6, 0.6) };
    crystals.push({ ...at, s: randomBetween(0.4, 1.1), ...leanAtRandom(0.5), colour });
  }
}

function createCrystals(crystals) {
  const shape = new THREE.OctahedronGeometry(0.5, 0).scale(0.35, 1.6, 0.35).translate(0, 0.6, 0);
  const mesh = createCopies(shape, createCrystalMaterial(), crystals, false);
  const tint = new THREE.Color();
  crystals.forEach(({ colour }, index) => mesh.setColorAt(index, tint.set(colour).multiplyScalar(1.5)));
  return mesh;
}

// Dim at the foot, blazing at the tip.
function createCrystalMaterial() {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeight = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= 0.35 + 1.1 * smoothstep(0.0, 1.4, vHeight);',
      );
  };
  material.customProgramCacheKey = () => 'caveCrystal';
  return material;
}
