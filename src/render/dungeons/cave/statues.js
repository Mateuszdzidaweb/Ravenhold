// Scanned statues, where their models are loaded (Dark fantasy): veiled, chained ones on low plinths either side of the
// shrine's altar and of the king's throne, and marble busts on tall plinths between the coffins and round the ossuary.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { MODELS } from '../../models.js';
import { createCopies } from '../copies.js';

const STATUE = { model: 'gothic_statue', scale: 1.6, plinth: { width: 1.9, height: 0.6 } };
const BUST = { model: 'marble_bust_01', scale: 2.4, plinth: { width: 0.75, height: 1.1 } };
const BUST_ROOMS = ['catacomb', 'ossuary'];
const BUSTS_PER_ROOM = 3;

export function addStatues(site) {
  addScans(site, STATUE, [...placeByAltar(site), ...placeByThrone(site)]);
  addScans(site, BUST, placeBusts(site));
}

function placeByAltar({ findRoom, isInside }) {
  const shrine = findRoom('shrine');
  if (!shrine) return [];
  const places = [-1, 1].map(side => ({ x: shrine.x + 2 + side * 2.7, z: shrine.z - 5 }));
  return places.filter(({ x, z }) => isInside(x, z, 0.8)).map(at => faceTo(at, shrine.x, shrine.z + 4));
}

function placeByThrone({ findRoom, isInside }) {
  const hall = findRoom('throne');
  if (!hall) return [];
  const places = [-1, 1].map(side => ({ x: hall.x + 8.5, z: hall.z + side * 5.2 }));
  return places.filter(({ x, z }) => isInside(x, z, 0.8)).map(at => faceTo(at, hall.x, hall.z));
}

function placeBusts({ findRoom, isInside }) {
  const busts = [];
  for (const room of BUST_ROOMS.map(findRoom).filter(Boolean)) {
    for (let index = 0; index < BUSTS_PER_ROOM; index++) {
      const angle = 0.82 + (index / BUSTS_PER_ROOM) * FULL_TURN;
      const x = room.x + Math.cos(angle) * room.r * 0.7;
      const z = room.z + Math.sin(angle) * room.r * 0.7;
      if (isInside(x, z, 0.4)) busts.push(faceTo({ x, z }, room.x, room.z));
    }
  }
  return busts;
}

// The front of a scan is +z.
function faceTo({ x, z }, targetX, targetZ) {
  return { x, z, ry: Math.atan2(targetX - x, targetZ - z) };
}

function addScans({ group, pieces }, { model, scale, plinth }, places) {
  const parts = MODELS.ph[model];
  if (!parts || places.length === 0) return;
  const { width, height } = plinth;
  for (const place of places) {
    pieces.stone.push({ ...place, y: height / 2, sx: width, sy: height, sz: width });
  }
  const standing = places.map(place => ({ ...place, y: height, s: scale }));
  for (const { geo, mat } of parts) {
    group.add(createCopies(geo, createPaleStone(mat), standing));
  }
}

// Matte like the rest of the cave, with a faint glow so that the pale stone reads in the dark.
function createPaleStone({ map, normalMap }) {
  return new THREE.MeshLambertMaterial({ map, normalMap, color: 0xd8d0c4, emissive: 0x1a1610 });
}
