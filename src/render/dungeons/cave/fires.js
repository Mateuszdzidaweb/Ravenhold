// Fires, and the torches in the tunnels. A fire is flames, a pool of light on the floor and a place for one of the
// cave's real lights (cave-lights.js).
import * as THREE from 'three';
import { createCopies } from '../copies.js';

const FIRELIGHT = 0xff9348;
const TORCH_HEIGHT = 1.6; // metres

// `rate`: flames a second. `glow`: the radius of the light on the floor, in metres.
export function addFire({ dungeon, emitters, lights, pools }, { x, y, z, rate, size, glow, brightness }) {
  emitters.push({ type: 'fire', zone: dungeon.key, pos: new THREE.Vector3(x, y, z), rate, scale: size });
  pools.push({ x, z, r: glow, col: [0.3, 0.14, 0.04], flick: 1 });
  lights.push({ x, y: y + 0.3, z, colour: FIRELIGHT, brightness, reach: glow * 2.9, flickers: true });
}

// Beside the far end of every tunnel, against its wall.
export function findTorchPlaces({ tunnels }) {
  return tunnels.map(({ x1, z1, x2, z2, w: width }) => {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const aheadX = (x2 - x1) / length;
    const aheadZ = (z2 - z1) / length;
    const aside = width / 2 - 0.35;
    return { x: x2 - aheadX * 1.2 - aheadZ * aside, z: z2 - aheadZ * 1.2 + aheadX * aside };
  });
}

export function addTorches(site, places) {
  for (const { x, z } of places) {
    addFire(site, { x, y: 1.65, z, rate: 22, size: 0.5, glow: 4.8, brightness: 9.8 });
  }
  const pole = new THREE.CylinderGeometry(0.05, 0.07, TORCH_HEIGHT, 6).translate(0, TORCH_HEIGHT / 2, 0);
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 });
  site.group.add(createCopies(pole, wood, places));
}
