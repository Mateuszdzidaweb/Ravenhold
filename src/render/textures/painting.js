// Painting a texture on a canvas.
import * as THREE from 'three';
import { clamp } from './noise.js';

const SHARPNESS = 8; // anisotropy: how well it holds up seen at a slant

export function createCanvas(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// `isColour`: a picture, and not numbers for the shader such as heights.
export function toTexture(canvas, { isColour = true, repeats = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (repeats) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = SHARPNESS;
  return texture;
}

// A picture that isn't laid in tiles: `draw(context)` on a square of `size` pixels.
export function drawPicture(size, draw) {
  const canvas = createCanvas(size);
  draw(canvas.getContext('2d'));
  return toTexture(canvas, { repeats: false });
}

// Signs, clock faces and other pictures with a shape of their own: `draw(context, width, height)`.
export function textTexture(draw, width = 512, height = 256) {
  const canvas = createCanvas(width, height);
  draw(canvas.getContext('2d'), width, height);
  return toTexture(canvas, { repeats: false });
}

// A surface, pixel by pixel: `colourAt(u, v, x, y)` gives [red, green, blue, height], each 0 to 1. Its bumps are both a
// picture of the heights (`bump`) and one of the slopes (`normal`), `relief` strong.
export function paintSurface(size, colourAt, relief = 3) {
  const colour = createPixels(size);
  const bump = createPixels(size);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [red, green, blue, height] = colourAt(x / size, y / size, x, y);
      const level = clamp(height);
      heights[y * size + x] = level;
      colour.set(x, y, clamp(red), clamp(green), clamp(blue));
      bump.set(x, y, level, level, level);
    }
  }
  const normal = paintSlopes(size, heights, (relief * size) / 512);
  return {
    map: toTexture(colour.finish()),
    bump: toTexture(bump.finish(), { isColour: false }),
    normal: toTexture(normal.finish(), { isColour: false }),
  };
}

function paintSlopes(size, heights, strength) {
  const pixels = createPixels(size);
  const heightAt = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const slopeX = (heightAt(x + 1, y) - heightAt(x - 1, y)) * strength;
      const slopeY = (heightAt(x, y + 1) - heightAt(x, y - 1)) * strength;
      // a canvas runs down and a texture up, so the slope in y is turned round
      setNormal(pixels, x, y, -slopeX, slopeY);
    }
  }
  return pixels;
}

export function setNormal(pixels, x, y, leanX, leanY) {
  const flat = 1 / Math.hypot(leanX, leanY, 1);
  pixels.set(x, y, leanX * flat * 0.5 + 0.5, leanY * flat * 0.5 + 0.5, flat * 0.5 + 0.5);
}

// A canvas filled pixel by pixel, each colour 0 to 1. `finish` gives the canvas.
export function createPixels(size) {
  const canvas = createCanvas(size);
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const { data } = image;
  return {
    set(x, y, red, green, blue) {
      const index = (y * size + x) * 4;
      data[index] = red * 255;
      data[index + 1] = green * 255;
      data[index + 2] = blue * 255;
      data[index + 3] = 255;
    },
    finish() {
      context.putImageData(image, 0, 0);
      return canvas;
    },
  };
}

// `share` of `over` on `under`, for each of red, green and blue.
export function blend(under, over, share) {
  return under.map((colour, index) => colour * (1 - share) + over[index] * share);
}
