// Fires: their flickering light (moved by the game: world.fireLights) and their flames.
import * as THREE from 'three';

// light: { colour, strength, reach, decay }
export function addFireLight(world, x, y, z, { colour, strength, reach, decay }) {
  const light = new THREE.PointLight(colour, strength, reach, decay);
  light.position.set(x, y, z);
  world.town.add(light);
  world.fireLights.push({ light, base: strength });
}

// `options` as src/render/effects/emitters.js takes them: type, rate, scale, colour.
export function addEmitter(world, x, y, z, options) {
  world.emitters.push({ zone: 'town', pos: new THREE.Vector3(x, y, z), ...options });
}
