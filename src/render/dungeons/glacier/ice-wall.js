// The walls of ice across the ways on: blocks with jagged spikes along the top. A wall sinks as it melts. The seal, the
// one that opens to the guardians' runes, has rune stones that light as you gather them.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { leanAtRandom } from '../scatter.js';
import { SHARD } from './shapes.js';

const BLOCK_SPACING = 1.05; // metres
const MELT_TIME = 2.5; // seconds
const SINK = 0.3; // metres, besides shrinking
const RUNES = 3;

// Returns what adds one wall at a time: they share their shapes and materials.
export function createWallMaker(site) {
  const looks = createLooks(site.makeIce);
  return gate => addWall(site, looks, gate);
}

// `gate`: where it stands and what opens it (shared/maps/dungeons.json).
function addWall({ dungeon, group }, looks, gate) {
  const isSeal = gate.opens === 'runes';
  const ice = isSeal ? looks.sealIce : looks.wallIce;
  const { blocks, spikes } = placeIce(gate);
  const standing = new THREE.Group();
  standing.add(createCopies(looks.blockGeometry, ice, blocks), createCopies(SHARD, ice, spikes));
  const runes = isSeal ? addRunes(standing, looks, gate, dungeon.boss) : [];
  group.add(standing);

  let melted = 0; // 0 to 1
  const wall = { gate, open: false, pts: blocks.map(({ x, z }) => [x, z]), setOpen, showRunes, tick };

  function melt(share) {
    melted = share;
    standing.visible = share < 1;
    standing.scale.y = 1 - share * share;
    standing.position.y = -share * SINK;
  }

  // `isAtOnce`: without the melting.
  function setOpen(isOpen, isAtOnce) {
    if (isOpen === wall.open) return;
    wall.open = isOpen;
    melt(isOpen && isAtOnce ? 1 : 0);
  }

  function showRunes(count) {
    runes.forEach(({ stone, order }) => {
      stone.material = order < count ? looks.litRune : looks.darkRune;
    });
  }

  function tick(dt) {
    if (wall.open && melted < 1) melt(Math.min(1, melted + dt / MELT_TIME));
  }

  return wall;
}

function placeIce(gate) {
  const blocks = [];
  const spikes = [];
  for (const { x1, z1, x2, z2 } of gate.segs) {
    const count = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / BLOCK_SPACING);
    const turn = Math.atan2(x2 - x1, z2 - z1) + Math.PI / 2;
    for (let index = 0; index <= count; index++) {
      const along = index / count;
      const x = x1 + (x2 - x1) * along;
      const z = z1 + (z2 - z1) * along;
      const height = randomBetween(2.6, 3.8);
      blocks.push({
        x: x + randomBetween(-0.15, 0.15),
        y: 0,
        z: z + randomBetween(-0.15, 0.15),
        sx: randomBetween(1.1, 1.4),
        sy: height,
        sz: gate.w * randomBetween(0.9, 1.15),
        ry: turn + randomBetween(-0.12, 0.12),
        rz: randomBetween(-0.05, 0.05),
      });
      const top = { x: x + randomBetween(-0.3, 0.3), y: height - 0.4, z: z + randomBetween(-0.3, 0.3) };
      spikes.push({ ...top, s: randomBetween(0.6, 1.1), ...leanAtRandom(0.3) });
    }
  }
  return { blocks, spikes };
}

// On the face you walk up to: the one away from the boss.
function addRunes(standing, looks, gate, boss) {
  const runes = [];
  for (const { x1, z1, x2, z2 } of gate.segs) {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const outX = -(z2 - z1) / length;
    const outZ = (x2 - x1) / length;
    const middleX = (x1 + x2) / 2;
    const middleZ = (z1 + z2) / 2;
    const oneSide = Math.hypot(middleX + outX - boss.x, middleZ + outZ - boss.z);
    const otherSide = Math.hypot(middleX - outX - boss.x, middleZ - outZ - boss.z);
    const fromMiddle = (oneSide > otherSide ? 1 : -1) * (gate.w / 2 + 0.35);
    for (let order = 0; order < RUNES; order++) {
      const along = 0.3 + order * 0.2;
      const stone = new THREE.Mesh(looks.runeGeometry, looks.darkRune);
      stone.scale.y = 1.5;
      stone.position.set(x1 + (x2 - x1) * along + outX * fromMiddle, 1.9, z1 + (z2 - z1) * along + outZ * fromMiddle);
      standing.add(stone);
      runes.push({ stone, order });
    }
  }
  return runes;
}

function createLooks(makeIce) {
  return {
    // standing on the ground, so that it can sink into it
    blockGeometry: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    runeGeometry: new THREE.OctahedronGeometry(0.34, 0),
    wallIce: makeIce(0xbfe6ff, {
      emissive: 0x1a4a6a,
      emissiveIntensity: 0.7,
      roughness: 0.1,
      transparent: true,
      opacity: 0.88,
    }),
    sealIce: makeIce(0x8cb8ff, {
      emissive: 0x2a5ab0,
      emissiveIntensity: 1.1,
      roughness: 0.08,
      transparent: true,
      opacity: 0.9,
    }),
    darkRune: new THREE.MeshStandardMaterial({
      color: 0x1c2a3a,
      emissive: 0x0a1420,
      roughness: 0.6,
      flatShading: true,
    }),
    litRune: new THREE.MeshStandardMaterial({
      color: 0xbff2ff,
      emissive: 0x40b8ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
    }),
  };
}
