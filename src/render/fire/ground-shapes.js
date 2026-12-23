// Flat shapes on the ground that the fire effects share, 1 m wide, and the vertex shader for pictures on them.
import * as THREE from 'three';

export const GROUND_SQUARE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export const PICTURE_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
