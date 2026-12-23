// One of each kind of earth effect that is always there, out of sight. Their shaders are built with the rest at load
// and stay alive between casts, so a fight never stops to build one.
import * as THREE from 'three';
import { ROCK_SHAPE } from './eruption.js';
import { MARK_MATERIAL, MARK_SHAPE } from './landing-mark.js';
import { MAUL_MATERIAL, MAUL_SHAPE } from './maul.js';
import { SPIKE_SHAPE } from './spikes.js';
import { HOT_STONE, STONE } from './stone.js';

const FAR_BELOW = -500; // metres

export function keepEarthShaders(scene) {
  const keepers = [
    new THREE.InstancedMesh(SPIKE_SHAPE, STONE, 1),
    new THREE.InstancedMesh(ROCK_SHAPE, HOT_STONE, 1),
    new THREE.InstancedMesh(ROCK_SHAPE, STONE, 1),
    new THREE.Mesh(MAUL_SHAPE, MAUL_MATERIAL),
    new THREE.Mesh(MARK_SHAPE, MARK_MATERIAL),
  ];
  for (const keeper of keepers) {
    keeper.position.y = FAR_BELOW;
    keeper.scale.setScalar(0.001);
    keeper.frustumCulled = false;
    scene.add(keeper);
  }
}
