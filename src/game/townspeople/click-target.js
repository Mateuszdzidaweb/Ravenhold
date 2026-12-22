// The unseen shapes that catch the mouse over a person or a thing (src/game/input/cursor.js reads their userData).
import * as THREE from 'three';

const unseen = new THREE.MeshBasicMaterial({ visible: false });
const personShape = new THREE.CylinderGeometry(0.6, 0.6, 2.1, 8);

export function createClickTarget(shape, userData) {
  const target = new THREE.Mesh(shape, unseen);
  Object.assign(target.userData, userData);
  return target;
}

// Follows a figure (src/game/townspeople/figures.js).
export function addClickTarget(figure, userData) {
  const target = createClickTarget(personShape, userData);
  target.position.y = 1;
  figure.root.add(target);
  return target;
}
