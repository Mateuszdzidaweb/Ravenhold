// What the rug and the wall map share: a canvas to paint on, and the texture made of it.
import * as THREE from 'three';

export function createSheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

export function sheetTexture(context) {
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function fillBlot(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, 7);
  context.fill();
}

// A line through [x, y] points, to stroke or fill.
export function traceLine(context, [first, ...others]) {
  context.beginPath();
  context.moveTo(...first);
  for (const point of others) {
    context.lineTo(...point);
  }
}
