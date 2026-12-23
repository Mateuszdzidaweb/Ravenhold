// The mine: rails through the tunnels either side of it, timber props on their walls, a cart, crates and lanterns.
import * as THREE from 'three';
import { createCopies } from '../copies.js';
import { addFire } from './fires.js';
import { addProp, addPropsAround } from './props.js';

const SLEEPER_SPACING = 0.9; // metres
const RAIL_FROM_MIDDLE = 0.45; // metres
const TIMBER_SPACING = 3.2; // metres
const LANTERN_ANGLES = [0.8, 2.6, 4.4];
const GOODS = [
  { type: 'crate', angle: 1.6 },
  { type: 'crate', angle: 1.85 },
  { type: 'barrel', angle: 3.4 },
  { type: 'barrel', angle: 3.6 },
  { type: 'crate', angle: 5.4 },
];

export function addMine(site) {
  const { dungeon, group, findRoom, pieces } = site;
  const mine = findRoom('mine');
  if (!mine) return;
  const rails = [];
  for (const tunnel of dungeon.tunnels) {
    if (leadsTo(tunnel, mine)) layTrack(tunnel, rails, pieces.wood);
  }
  const iron = new THREE.MeshStandardMaterial({ color: 0x6a6460, roughness: 0.4, metalness: 0.8 });
  group.add(createCopies(new THREE.BoxGeometry(1, 1, 1), iron, rails, false));
  addCart(group, mine, pieces.wood);
  addPropsAround(group, mine, 0.72, GOODS);
}

export function addLanterns(site) {
  const mine = site.findRoom('mine');
  if (!mine) return;
  for (const angle of LANTERN_ANGLES) {
    const x = mine.x + Math.cos(angle) * mine.r * 0.8;
    const z = mine.z + Math.sin(angle) * mine.r * 0.8;
    addFire(site, { x, y: 1.4, z, rate: 10, size: 0.3, glow: 3.5, brightness: 5.6 });
  }
}

function leadsTo({ x1, z1, x2, z2 }, { x, z, r }) {
  return Math.hypot(x1 - x, z1 - z) < r + 3 || Math.hypot(x2 - x, z2 - z) < r + 3;
}

function layTrack({ x1, z1, x2, z2, w: width }, rails, wood) {
  const length = Math.hypot(x2 - x1, z2 - z1);
  const aheadX = (x2 - x1) / length;
  const aheadZ = (z2 - z1) / length;
  const facing = Math.atan2(aheadX, aheadZ);
  // a place `along` the tunnel, and `aside` of its middle, in metres
  const getPlace = (along, aside) => ({
    x: x1 + aheadX * along - aheadZ * aside,
    z: z1 + aheadZ * along + aheadX * aside,
  });
  for (let along = 0; along <= length; along += SLEEPER_SPACING) {
    wood.push({ ...getPlace(along, 0), y: 0.03, sx: 1.3, sy: 0.06, sz: 0.2, ry: facing + Math.PI / 2 });
  }
  for (const side of [-1, 1]) {
    const middle = getPlace(length / 2, RAIL_FROM_MIDDLE * side);
    rails.push({ ...middle, y: 0.08, sx: 0.06, sy: 0.05, sz: length, ry: facing });
  }
  for (let along = 1.5; along < length - 1; along += TIMBER_SPACING) {
    for (const side of [-1, 1]) {
      wood.push({ ...getPlace(along, (width / 2 - 0.2) * side), y: 1.2, sx: 0.22, sy: 2.4, sz: 0.22 });
    }
  }
}

function addCart(group, mine, wood) {
  const at = { x: mine.x + 2, z: mine.z - 1 };
  const isShown = addProp(group, 'cart', { ...at, turn: 0.4, scale: 0.9 });
  if (!isShown) wood.push({ ...at, y: 0.55, sx: 1.2, sy: 0.8, sz: 1.8, ry: 0.4 });
}
