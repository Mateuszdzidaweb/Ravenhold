// The warm light of a lantern or a street lamp. The game turns it up at night (world.lamps).
import * as THREE from 'three';

export function createLanternLight(x, y, z, strength = 0, reach = 14) {
  const light = new THREE.PointLight(0xffa04a, strength, reach, 1.8);
  light.position.set(x, y, z);
  return light;
}
