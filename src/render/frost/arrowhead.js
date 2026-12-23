// A frost arrow's head: a long pale crystal.
import * as THREE from 'three';
import { markShared } from '../effects/transients.js';
import { CRYSTAL } from './ice.js';

// Every frost arrow's: with one each, freeing it would make the next arrow compile its shader again.
const MATERIAL = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8f0ff).multiplyScalar(1.6) });

export function createIceArrowhead(isHeavy) {
  const head = new THREE.Mesh(CRYSTAL, MATERIAL);
  const length = isHeavy ? 0.16 : 0.11;
  head.scale.set(length * 0.6, length, length * 0.6);
  head.rotation.x = Math.PI / 2;
  return markShared(head);
}
