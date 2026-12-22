// The waystones (shared/waystones.js): tapered standing stones, with a rune that glows once you have lit it. Clicking
// one opens the travel window (src/ui/game-ui/boards.js).
import * as THREE from 'three';
import { WAYSTONES, litWays } from '../../../shared/waystones.js';
import { createClickTarget } from './click-target.js';
import { addService } from './services.js';

const LABEL_HEIGHT = 2.85; // metres

const runes = new Map(); // waystone -> its rune's mesh

let materials; // { stone, lit, unlit }

export function addWaystones(world) {
  materials = {
    stone: new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.95 }),
    lit: new THREE.MeshBasicMaterial({ color: 0x4f8fd8, transparent: true, opacity: 0.8 }),
    unlit: new THREE.MeshBasicMaterial({ color: 0x2c2b29 }),
  };
  const shapes = {
    base: new THREE.CylinderGeometry(0.9, 1.05, 0.22, 7),
    stone: new THREE.CylinderGeometry(0.32, 0.55, 2.3, 5),
    rune: new THREE.PlaneGeometry(0.42, 0.9),
    target: new THREE.CylinderGeometry(0.7, 0.7, 2.6, 6),
  };
  for (const waystone of WAYSTONES) {
    addWaystone(world, waystone, shapes);
  }
}

// `player`: your character, as the server last described it.
export function showLitWaystones(player) {
  const litStones = litWays(player);
  for (const [waystone, rune] of runes) {
    rune.material = litStones.includes(waystone) ? materials.lit : materials.unlit;
  }
}

function addWaystone(world, waystone, shapes) {
  const { id, name, x, z, rot } = waystone;
  const base = new THREE.Mesh(shapes.base, materials.stone);
  base.position.y = 0.11;
  const stone = new THREE.Mesh(shapes.stone, materials.stone);
  stone.position.y = 1.37;
  stone.castShadow = true;
  const rune = new THREE.Mesh(shapes.rune, materials.unlit);
  rune.position.set(0, 1.5, 0.47);
  rune.rotation.x = -0.1;
  runes.set(waystone, rune);

  const vendor = { id: `way:${id}`, kind: 'way', name, x, z, w: id };
  const target = createClickTarget(shapes.target, { vendor });
  target.position.y = 1.3;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rot;
  group.add(base, stone, rune, target);
  world.town.add(group);
  addService({ vendor, target, labelHeight: LABEL_HEIGHT });
}
