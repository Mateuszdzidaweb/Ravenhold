// Mist lying in the chasms: big soft sheets at different depths.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createGlowTexture } from './glow-texture.js';

const SHEETS = 40;
const TRIES = 2000;
const REACH = 15; // metres beyond the dungeon's bounds

export function addMist({ dungeon, group }, getLand) {
  const { minX, maxX, minZ, maxZ } = dungeon.bounds;
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = createMistMaterial();
  let count = 0;
  for (let tried = 0; count < SHEETS && tried < TRIES; tried++) {
    const x = randomBetween(minX - REACH, maxX + REACH);
    const z = randomBetween(minZ - REACH, maxZ + REACH);
    const { height, distance } = getLand(x, z);
    if (height > -5 || distance < 4) continue;
    const sheet = new THREE.Mesh(geometry, material);
    sheet.scale.set(randomBetween(14, 26), 1, randomBetween(10, 20));
    sheet.position.set(x, randomBetween(-9, -3), z);
    sheet.rotation.y = randomBetween(0, FULL_TURN);
    group.add(sheet);
    count++;
  }
}

function createMistMaterial() {
  const map = createGlowTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.5, 'rgba(255,255,255,0.45)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  return new THREE.MeshBasicMaterial({ map, color: 0xa8bccc, transparent: true, opacity: 0.32, depthWrite: false });
}
