// The painted rug (Dark fantasy), with the linen's weave.
import * as THREE from 'three';
import { createRugTexture } from './rug-sheet.js';

export function addPaintedRug(room, { x, z, width, depth }) {
  const material = new THREE.MeshStandardMaterial({
    map: createRugTexture(),
    normalMap: room.textures.clothP.normal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 1,
  });
  room.batch.add(material, new THREE.BoxGeometry(width, 0.02, depth), x, 0.011, z);
}
