// Cobwebs in the burial chambers (Dark fantasy): a ragged web on leaning planes against the walls, their tops on the
// rock, sagging out over the room. They are lit like the rock, so they show only where a light reaches.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { createWebTexture } from './web-texture.js';

const PLACES = ['catacomb', 'ossuary'];
const WEBS_PER_ROOM = 9;
const TRIES = 40;

export function addCobwebs({ group, findRoom, isInside }) {
  if (THEME.id !== 'dark') return;
  const rooms = PLACES.map(findRoom).filter(Boolean);
  const webs = rooms.flatMap(room => placeWebs(room, isInside));
  if (webs.length === 0) return;
  const material = new THREE.MeshLambertMaterial({
    color: 0xd0ccc0,
    emissive: 0x1c1b18,
    alphaMap: createWebTexture(),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const leaning = new THREE.PlaneGeometry(1, 1).rotateX(-0.85).translate(0, 0, -0.15);
  group.add(createCopies(leaning, material, webs, false));
}

function placeWebs(room, isInside) {
  const webs = [];
  for (let tried = 0; tried < TRIES && webs.length < WEBS_PER_ROOM; tried++) {
    const angle = randomBetween(0, FULL_TURN);
    const [awayX, awayZ] = [Math.cos(angle), Math.sin(angle)];
    const x = room.x + awayX * room.r * 0.9;
    const z = room.z + awayZ * room.r * 0.9;
    const behind = room.r + 1.6;
    const isAtTunnel = isInside(room.x + awayX * behind, room.z + awayZ * behind, 0);
    if (!isInside(x, z, 0.2) || isAtTunnel) continue;
    const size = randomBetween(1.1, 1.8);
    const facing = Math.atan2(room.x - x, room.z - z);
    webs.push({
      x,
      y: randomBetween(1.0, 1.6),
      z,
      sx: size,
      sy: size * randomBetween(0.8, 1.1),
      sz: size,
      ry: facing + randomBetween(-0.3, 0.3),
    });
  }
  return webs;
}
