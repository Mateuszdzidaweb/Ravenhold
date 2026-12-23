// The cape of a High fantasy figure. It swings out as they move.
import * as THREE from 'three';
import { addPiece, createJoint } from '../hero/shapes.js';

const LENGTH = 1.15; // metres
const FULL_SWING = 5; // metres a second

// Returns what moves it, to run every frame with (seconds, speed, phase).
export function addCape(torso, { cape: material }) {
  const cape = createJoint(torso, 0, 0.56, -0.13);
  addPiece(cape, createCapeShape(), material);
  return (dt, speed, phase) => {
    cape.rotation.x = 0.12 + Math.min(1, speed / FULL_SWING) * 0.7 + Math.sin(phase * 2) * 0.04;
  };
}

// Hung from its top edge, and wider towards the ground.
function createCapeShape() {
  const shape = new THREE.PlaneGeometry(0.42, LENGTH, 1, 6);
  shape.translate(0, -LENGTH / 2, 0);
  const { position } = shape.attributes;
  for (let index = 0; index < position.count; index++) {
    position.setX(index, position.getX(index) * (1 - position.getY(index) * 0.5));
  }
  shape.computeVertexNormals();
  return shape;
}
