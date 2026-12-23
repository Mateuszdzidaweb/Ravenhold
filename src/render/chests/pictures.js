// A soft round light that fades towards its edge, as a texture.
import * as THREE from 'three';

// `size`: pixels; `stops`: [how far out (0 to 1), colour]; `drawOver`: adds to it, given the canvas's context.
export function createLightPicture({ size, stops, drawOver }) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const middle = size / 2;
  const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
  for (const [distance, colour] of stops) {
    gradient.addColorStop(distance, colour);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  drawOver?.(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
