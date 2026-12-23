// Wind ripples and grain in the snow, for the themes without a snow scan: a small tiling normal map made here.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';

const SIZE = 256; // pixels
const GRAIN_SIZE = 64; // must be a power of two
const STEEPNESS = 2.2;

export function createSnowRelief() {
  const texture = new THREE.DataTexture(packNormals(createHeights()), SIZE, SIZE);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createHeights() {
  const getGrain = createGrain();
  const heights = new Float32Array(SIZE * SIZE);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const u = column / SIZE;
      const v = row / SIZE;
      const fineGrain = 0.35 * getGrain(u * 64, v * 64);
      const coarseGrain = 0.12 * getGrain(u * 16, v * 16);
      heights[row * SIZE + column] = 0.55 * getRipple(u, v) + fineGrain + coarseGrain;
    }
  }
  return heights;
}

// Ripples bent by slower waves. Whole numbers of waves, so the picture tiles.
function getRipple(u, v) {
  const bend = 1.6 * Math.sin(FULL_TURN * (u * 3 - v)) + 0.8 * Math.sin(FULL_TURN * (v * 2 + u));
  const wave = Math.sin(FULL_TURN * (u * 2 + v * 7) + bend);
  return Math.pow(0.5 + 0.5 * wave, 1.6);
}

// Random values with smooth steps between them.
function createGrain() {
  const values = Float32Array.from({ length: GRAIN_SIZE * GRAIN_SIZE }, () => Math.random());
  const wrap = GRAIN_SIZE - 1;
  const getValue = (column, row) => values[(row & wrap) * GRAIN_SIZE + (column & wrap)];
  return (x, y) => {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const right = x - column;
    const down = y - row;
    const top = getValue(column, row) * (1 - right) + getValue(column + 1, row) * right;
    const bottom = getValue(column, row + 1) * (1 - right) + getValue(column + 1, row + 1) * right;
    return top * (1 - down) + bottom * down;
  };
}

function packNormals(heights) {
  const getHeight = (column, row) => heights[((row + SIZE) % SIZE) * SIZE + ((column + SIZE) % SIZE)];
  const pack = value => (value * 0.5 + 0.5) * 255;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const slopeX = (getHeight(column + 1, row) - getHeight(column - 1, row)) * STEEPNESS;
      const slopeY = (getHeight(column, row + 1) - getHeight(column, row - 1)) * STEEPNESS;
      const length = Math.hypot(slopeX, slopeY, 1);
      const packed = [pack(-slopeX / length), pack(-slopeY / length), pack(1 / length), 255];
      data.set(packed, (row * SIZE + column) * 4);
    }
  }
  return data;
}
