// The blue of lightning, and its light on what is round it.
import * as THREE from 'three';

export const GLOW = new THREE.Color(0.3, 0.46, 1.0); // linear

const FLASH = 0x8aa4ff;
const LOWEST = 1; // metres above the ground, so that the flash lights more than a spot

export function lightUp({ flash }, { x, y, z }, strength) {
  flash.color.set(FLASH);
  flash.position.set(x, Math.max(LOWEST, y), z);
  flash.intensity = Math.max(flash.intensity, strength);
}
