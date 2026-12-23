// Blizzard's cloud: two layers turning against each other over the place, with lightning inside.
import * as THREE from 'three';
import { getCloudPicture } from './pictures.js';

const HEIGHT = 7; // metres
const FLASH_FADE = 3.5; // the part of a flash lost, a second
// `turn`: radians a second. `flash`: how much brighter lightning makes it.
const LAYERS = [
  { height: 0, colour: 0x5c6670, opacity: 0.85, turn: 0.25, flash: 1.4 },
  { height: 0.6, colour: 0x8a96a2, opacity: 0.6, turn: -0.18, flash: 1.8 },
];

// Returns a group. Its userData: `tick(time, fade)` each frame, with how much of it shows from 0 to 1, `flash()` for
// lightning, and `dispose()`.
export function createStormCloud(x, z, radius) {
  const group = new THREE.Group();
  group.position.set(x, HEIGHT, z);
  const meshes = LAYERS.map(layer => createLayer(layer, radius));
  group.add(...meshes);
  let lastTime = 0;
  let flash = 0; // 0 to 1
  group.userData.tick = (time, fade) => {
    flash = Math.max(0, flash - Math.max(0, time - lastTime) * FLASH_FADE);
    lastTime = time;
    for (let index = 0; index < LAYERS.length; index++) {
      const layer = LAYERS[index];
      const { rotation, material } = meshes[index];
      rotation.y = time * layer.turn;
      material.opacity = layer.opacity * fade;
      material.color.set(layer.colour).multiplyScalar(1 + flash * layer.flash);
    }
  };
  group.userData.flash = () => {
    flash = 1;
  };
  group.userData.dispose = () => {
    for (const { geometry, material } of meshes) {
      geometry.dispose();
      material.dispose();
    }
  };
  return group;
}

function createLayer({ height, colour }, radius) {
  const material = new THREE.MeshBasicMaterial({
    map: getCloudPicture(),
    color: colour,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const layer = new THREE.Mesh(new THREE.PlaneGeometry(radius * 3, radius * 3).rotateX(Math.PI / 2), material);
  layer.position.y = height;
  layer.renderOrder = 4;
  return layer;
}
