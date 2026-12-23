// The frozen lake: wrecked fishing boats held in the ice, posts sticking up, and open water.
import * as THREE from 'three';
import { inPoly } from '../../../../shared/dshape.js';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { getLake, getOpenWater } from './places.js';
import { BOX } from './shapes.js';

const BOATS = [
  { x: 786, z: 12, turn: 0.6 },
  { x: 812, z: -1, turn: 2.1 },
  { x: 798, z: 4, turn: -0.4 },
];
const POSTS = 10;

export function addLake({ dungeon, group, isInside }) {
  const lake = getLake(dungeon);
  if (lake) {
    const boats = BOATS.filter(({ x, z }) => isInside(x, z, 1.2));
    const hulls = boats.map(createHull);
    const masts = boats.map(createMast);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5e4a3a, roughness: 0.9 });
    const snow = new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.95 });
    group.add(createCopies(BOX, wood, [...hulls, ...masts, ...placePosts(lake)]));
    group.add(createCopies(BOX, snow, hulls.map(createSnowOnHull)));
  }
  addOpenWater(group, dungeon);
}

function createHull({ x, z, turn }) {
  return { x, y: 0.25, z, sx: 1.4, sy: 0.5, sz: 3.4, ry: turn, rz: 0.15 };
}

function createMast({ x, z, turn }) {
  const at = { x: x + Math.sin(turn) * 0.2, y: 0.55, z: z + Math.cos(turn) * 0.2 };
  return { ...at, sx: 0.12, sy: 1.6, sz: 0.12, ry: turn };
}

function createSnowOnHull(hull) {
  return { ...hull, y: hull.y + hull.sy / 2 + 0.04, sx: hull.sx * 0.85, sy: 0.1, sz: hull.sz * 0.9 };
}

function placePosts(lake) {
  const posts = [];
  for (let index = 0; index < POSTS; index++) {
    const angle = (index / POSTS) * FULL_TURN;
    const x = lake.x + Math.cos(angle) * 30;
    const z = lake.z + Math.sin(angle) * 18.5;
    if (inPoly(lake.pts, x, z)) posts.push({ x, y: 0.6, z, sx: 0.18, sy: 1.2, sz: 0.18, rz: randomBetween(-0.2, 0.2) });
  }
  return posts;
}

function addOpenWater(group, dungeon) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x1e5468,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  for (const { x, z, r } of getOpenWater(dungeon)) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), material);
    water.position.set(x, 0.03, z);
    water.renderOrder = 1;
    group.add(water);
  }
}
