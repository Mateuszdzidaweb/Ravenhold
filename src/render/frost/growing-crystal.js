// Ice Shot's charge: a cluster of crystals growing out of the ground where the arrow struck, frost motes rising off it,
// trembling just before it bursts. The burst reaches as far as the blast does.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { flashCold, GLINT_END } from './cold-light.js';
import { burstIntoCrystals } from './crystal-burst.js';
import { createCrystalMesh, drawCrystal, leanOut } from './crystals.js';
import { rollFrostWave } from './frost-wave.js';
import { spreadRime } from './rime.js';
import { raiseSpikes } from './spikes.js';

const TAU = Math.PI * 2;
const SIDE_CRYSTALS = 7;
const TREMBLING = 0.75; // the part of its time after which it trembles
const MOTE = [0.85, 0.94, 1, 0.9];

// `fuse`: the seconds until it bursts.
export function growBurstingCrystal(frost, center, radius, fuse) {
  const crystals = createCluster(center);
  const mesh = createCrystalMesh(crystals.length);
  mesh.castShadow = true;
  const at = { x: 0, y: 0, z: 0 };
  const shown = { turn: null, height: 0, width: 0 };
  const step = progress => {
    const grown = 1 - (1 - progress) ** 2;
    const shake = Math.max(0, progress - TREMBLING) * 0.12;
    for (let index = 0; index < crystals.length; index++) {
      const { x, z, turn, height, width } = crystals[index];
      at.x = x + randomBetween(-shake, shake);
      at.z = z + randomBetween(-shake, shake);
      shown.turn = turn;
      shown.height = height * grown;
      shown.width = width * height * grown;
      drawCrystal(mesh, index, at, shown);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (Math.random() < 0.5) raiseMote(frost.fx, center, grown);
  };
  frost._run(mesh, fuse, step, [mesh.material, mesh]);
  setTimeout(() => burst(frost, center, radius), fuse * 1000);
}

function createCluster({ x, z }) {
  const crystals = [{ x, z, turn: new THREE.Quaternion(), height: 1.75, width: 0.3 }];
  for (let index = 1; index <= SIDE_CRYSTALS; index++) {
    const angle = (index / SIDE_CRYSTALS) * TAU + randomBetween(-0.3, 0.3);
    crystals.push({
      x: x + Math.cos(angle) * 0.26,
      z: z + Math.sin(angle) * 0.26,
      turn: leanOut(angle, 0.55),
      height: randomBetween(0.7, 1.1),
      width: randomBetween(0.3, 0.42),
    });
  }
  return crystals;
}

function raiseMote(fx, { x, z }, grown) {
  fx.add.spawn(
    x + randomBetween(-0.3, 0.3),
    randomBetween(0.2, 0.2 + grown),
    z + randomBetween(-0.3, 0.3),
    0,
    randomBetween(0.2, 0.6),
    0,
    randomBetween(0.3, 0.5),
    randomBetween(0.06, 0.1),
    0.02,
    MOTE,
    GLINT_END,
  );
}

function burst(frost, center, radius) {
  const middle = new THREE.Vector3(center.x, 0.7, center.z);
  burstIntoCrystals(frost, middle, { count: 16, size: 1.5, life: 0.9 });
  raiseSpikes(frost, center, { radius: radius * 0.72, count: 10, life: 1.1 });
  rollFrostWave(frost, center, radius);
  spreadRime(frost, center, radius * 0.9, 3.5);
  flashCold(frost.fx, center, 34);
}
