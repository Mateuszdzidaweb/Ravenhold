// The spikes' and rocks' stone. Shared by them all and never disposed.
import * as THREE from 'three';
import { cliffTex } from '../textures.js';
import { showScan } from './stone-scan.js';

export const STONE = new THREE.MeshStandardMaterial({
  color: 0x5c5248,
  roughness: 0.95,
  metalness: 0,
  flatShading: true,
});

export const HOT_STONE = new THREE.MeshStandardMaterial({
  color: 0x3a2e24,
  roughness: 0.9,
  emissive: 0xc8601a,
  emissiveIntensity: 0.5,
  flatShading: true,
});

let isScanned = false;

// From then on they look like the dungeons' cliffs, with the same picture.
export function showScannedStone() {
  if (isScanned) return;
  isScanned = true;
  const picture = cliffTex('c');
  showScan(STONE, picture);
  showScan(HOT_STONE, picture, { glowsInCrevices: true });
}
