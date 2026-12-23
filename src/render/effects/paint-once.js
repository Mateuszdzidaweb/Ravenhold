// A picture painted in code, the first time it is needed, and kept.
import * as THREE from 'three';

// `size`: its width and height, in pixels. Returns a function that gives the texture.
export function paintOnce(size, paint, colorSpace = THREE.NoColorSpace) {
  let texture = null;
  return () => {
    if (texture) return texture;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext('2d'));
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = colorSpace;
    return texture;
  };
}
