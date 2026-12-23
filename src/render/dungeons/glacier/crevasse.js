// The crevasse: teeth of ice leaning out over the drop, and the bridges across it.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { getCrevasse } from './places.js';
import { leanAtRandom } from '../scatter.js';
import { BOX, SHARD } from './shapes.js';
import { SNOWY_ROCK } from './snowy-rock.js';

const TEETH_PER_SIDE = 4; // of the crevasse's outline
const BRIDGE_PIECE = 1.2; // metres

export function addCrevasse({ dungeon, group, makeIce, snowyRock }) {
  const { bridges = [] } = dungeon;
  const crevasse = getCrevasse(dungeon);
  if (crevasse) group.add(createCopies(SHARD, makeIce(0x7fbcd8), placeTeeth(crevasse.pts, bridges)));
  if (bridges.length > 0) addBridges({ group, makeIce, snowyRock }, bridges);
}

function placeTeeth(corners, bridges) {
  const teeth = [];
  corners.forEach(([x1, z1], index) => {
    const [x2, z2] = corners[(index + 1) % corners.length];
    for (let count = 0; count < TEETH_PER_SIDE; count++) {
      const along = count / TEETH_PER_SIDE;
      const x = x1 + (x2 - x1) * along;
      const z = z1 + (z2 - z1) * along;
      const isByBridge = bridges.some(bridge => Math.abs(z - bridge.z1) < bridge.w);
      if (!isByBridge) teeth.push({ x, y: -0.6, z, s: randomBetween(0.8, 1.6), ...leanAtRandom(0.6) });
    }
  });
  return teeth;
}

// Natural spans of rock, snow packed on top, icicles hanging off.
function addBridges({ group, makeIce, snowyRock }, bridges) {
  const parts = { snow: [], rock: [], icicles: [] };
  for (const bridge of bridges) {
    placeBridge(parts, bridge);
  }
  const snow = new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.9 });
  group.add(createCopies(BOX, snow, parts.snow));
  group.add(createCopies(SNOWY_ROCK, snowyRock, parts.rock));
  group.add(createCopies(SHARD, makeIce(0xcfeefa), parts.icicles));
}

function placeBridge(parts, { x1, z1, x2, z2, w: width }) {
  const length = Math.hypot(x2 - x1, z2 - z1);
  const count = Math.ceil(length / BRIDGE_PIECE);
  const piece = length / count;
  for (let index = 0; index < count; index++) {
    const along = (index + 0.5) / count;
    const x = x1 + (x2 - x1) * along;
    const z = z1 + (z2 - z1) * along;
    parts.snow.push({
      x,
      y: -0.1,
      z: z + randomBetween(-0.05, 0.05),
      sx: piece * 1.02,
      sy: 0.24,
      sz: width + randomBetween(0, 0.2),
      ry: randomBetween(-0.04, 0.04),
    });
    // the rock underneath is thickest at the ends
    const thickness = 1.0 + (1 - Math.sin(along * Math.PI)) * 2.6;
    const rockWidth = width * randomBetween(0.45, 0.55);
    const rockSize = { sx: piece * 0.9 + 0.4, sy: thickness, sz: rockWidth };
    parts.rock.push({ x, y: -0.3 - thickness, z, ...rockSize, ry: randomBetween(0, FULL_TURN) });
    if (Math.random() < 0.7) parts.icicles.push(createIcicle(x, z, width));
  }
}

function createIcicle(x, z, bridgeWidth) {
  const hangsAtX = x + randomBetween(-0.4, 0.4);
  const side = Math.random() < 0.5 ? -1 : 1;
  return { x: hangsAtX, y: -0.4, z: z + side * bridgeWidth * 0.45, s: randomBetween(0.5, 1.0), rx: Math.PI };
}
