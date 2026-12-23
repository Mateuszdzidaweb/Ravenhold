// The pool of light on the floor of an open chest: pale in the middle, deep amber at the rim, gone at the edge.
import * as THREE from 'three';
import { createLightPicture } from './pictures.js';

const MATERIAL = new THREE.MeshBasicMaterial({
  map: createLightPicture({
    size: 128,
    stops: [
      [0, 'rgba(255,236,180,1)'],
      [0.35, 'rgba(255,190,90,.75)'],
      [0.7, 'rgba(230,120,40,.25)'],
      [1, 'rgba(200,90,20,0)'],
    ],
  }),
  color: 0xffffff,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

export const createGlowShape = (width, depth) => new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);

export function createGlow(shape, height) {
  const glow = new THREE.Mesh(shape, MATERIAL.clone());
  glow.position.y = height;
  glow.renderOrder = 3;
  return glow;
}
