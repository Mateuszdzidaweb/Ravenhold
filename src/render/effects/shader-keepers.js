// One far-away, never-seen object for each kind of plain material the short effects use (rings, slashes, warnings,
// tracers, arrows). Their shaders are compiled with the rest at load and stay alive between effects, so a fight never
// stops to compile one.
import * as THREE from 'three';
import { ARROW_PARTS } from './arrow-parts.js';

const OUT_OF_SIGHT = -500; // metres below the ground

export function keepShaders(scene) {
  const speck = new THREE.PlaneGeometry(0.01, 0.01);
  const seeThrough = { color: 0xffffff, transparent: true };
  const keepers = [
    new THREE.Mesh(speck, new THREE.MeshBasicMaterial({ color: 0xffffff })),
    new THREE.Mesh(speck, new THREE.MeshBasicMaterial({ ...seeThrough, opacity: 0.5 })),
    new THREE.Line(createShortLine(), new THREE.LineBasicMaterial(seeThrough)),
    new THREE.Mesh(speck, ARROW_PARTS.shaftMaterial),
  ];
  addOutOfSight(scene, keepers);
}

// The same for materials of an effect's own.
export function keepShadersOf(scene, materials) {
  const speck = new THREE.PlaneGeometry(0.01, 0.01);
  addOutOfSight(
    scene,
    materials.map(material => new THREE.Mesh(speck, material)),
  );
}

function addOutOfSight(scene, keepers) {
  for (const keeper of keepers) {
    keeper.position.y = OUT_OF_SIGHT;
    scene.add(keeper);
  }
}

function createShortLine() {
  return new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0.01, 0)]);
}
