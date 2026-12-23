// What figures hold in the right hand: a bandit's sabre, the smith's hammer.
import * as THREE from 'three';

const GRIP = [0, 0.08, 0.02]; // metres from the wrist

export function createSabre() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.95 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.9 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.6 });
  return createItem([
    [new THREE.CylinderGeometry(0.016, 0.018, 0.12, 6), leather],
    [new THREE.BoxGeometry(0.13, 0.016, 0.03).translate(0, 0.065, 0), brass],
    [new THREE.BoxGeometry(0.028, 0.78, 0.006).translate(0, 0.46, 0), steel],
  ]);
}

export function createSmithsHammer() {
  const iron = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.5, metalness: 0.8 });
  const ash = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 });
  return createItem([
    [new THREE.CylinderGeometry(0.016, 0.02, 0.42, 6).translate(0, 0.12, 0), ash],
    [new THREE.BoxGeometry(0.15, 0.065, 0.065).translate(0, 0.33, 0), iron],
  ]);
}

function createItem(parts) {
  const item = new THREE.Group();
  for (const [geometry, material] of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.userData.ownGeo = true; // freed with the figure
    item.add(mesh);
  }
  return item;
}

// `handScale`: how much the model and its bones shrink what is put into the hand.
export function putInHand(hand, item, handScale) {
  item.scale.setScalar(1 / handScale);
  item.position.set(...GRIP).divideScalar(handScale);
  item.rotation.x = Math.PI / 2;
  hand.add(item);
}
