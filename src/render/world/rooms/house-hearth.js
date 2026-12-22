// The stone hearth on the left wall of the player's house, the farmhouse and the Exchange, with its fire.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { addFlickeringLight, castSoftShadow } from './room-shell.js';

const QUARTER_TURN = Math.PI / 2;

// Lit like the tavern on purpose: three point lights a room, the hearth's casting a shadow, so every room uses the
// shaders the first has compiled. Another count of lights means about 40 more shaders.
export function addHouseHearth(room, zone, [x, z, width, depth]) {
  const { batch, materials, wallHeight } = room;
  const { stone, bark } = materials;
  const soot = new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 1 });
  batch.add(stone, boxGeo(width + 0.3, 0.25, depth, 2), x + 0.1, 0.12, z);
  batch.add(stone, boxGeo(width, 1.3, 0.4, 2), x, 0.8, z - depth / 2 + 0.2);
  batch.add(stone, boxGeo(width, 1.3, 0.4, 2), x, 0.8, z + depth / 2 - 0.2);
  batch.add(stone, boxGeo(width + 0.2, 0.22, depth + 0.2, 2), x + 0.05, 1.5, z);
  const chimney = boxGeo(width * 0.7, wallHeight - 1.6, depth * 0.7, 2);
  batch.add(stone, chimney, x - 0.1, (wallHeight + 1.6) / 2, z);
  batch.add(soot, boxGeo(0.1, 1.0, depth - 0.8), x - width / 2 + 0.15, 0.75, z);
  for (let log = 0; log < 3; log++) {
    const shape = new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6);
    batch.add(bark, shape, x - 0.05 + log * 0.04, 0.36, z + (log - 1) * 0.12, QUARTER_TURN, 0, 0.3 * (log - 1));
  }
  const light = addFlickeringLight(room, {
    colour: 0xff8a3a,
    strength: 12,
    reach: 13,
    fade: 1.6,
    at: [x + 0.9, 1.0, z],
  });
  castSoftShadow(light);
  // drawn once; the player's own hearth is switched on while they are in (src/game/places/zone-change.js)
  light.shadow.autoUpdate = false;
  room.world.emitters.push({ type: 'fire', zone, pos: new THREE.Vector3(x, 0.34, z), rate: 40, scale: 0.75 });
  return light;
}
