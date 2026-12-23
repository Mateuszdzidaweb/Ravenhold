// The shapes that several parts of the glacier are made of.
import * as THREE from 'three';

export const BOX = new THREE.BoxGeometry(1, 1, 1);

// A long shard of ice with flat faces, standing on the ground, 1.8 metres tall.
export const SHARD = new THREE.OctahedronGeometry(0.5, 0).scale(0.55, 1.8, 0.5).translate(0, 0.9, 0);
