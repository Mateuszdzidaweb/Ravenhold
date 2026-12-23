// A soft round spot that fades out towards its edge.
import * as THREE from 'three';

const SIZE = 64; // pixels

// `stops`: [how far out (0 to 1), colour].
export function createGlowTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  const middle = SIZE / 2;
  const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
  for (const [distance, colour] of stops) {
    gradient.addColorStop(distance, colour);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, SIZE, SIZE);
  return new THREE.CanvasTexture(canvas);
}
