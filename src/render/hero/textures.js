// The figures' own small textures, painted once: the relief of cloth and leather, and the soft shadow at their feet.
import * as THREE from 'three';
import { lerp, smooth } from '../easing.js';

const SIZE = 128; // pixels
const NOISE_PERIOD = 32; // cells before the noise repeats
const SHADOW_SIZE = 64;

const RELIEFS = {
  cloth: { getHeight: getWeaveHeight, strength: 2.2, repeat: 9 },
  leather: { getHeight: getGrainHeight, strength: 3, repeat: 2 },
};

const reliefs = {};
let shadow = null;

export function getRelief(kind) {
  reliefs[kind] ??= paintRelief(RELIEFS[kind]);
  return reliefs[kind];
}

export function getShadowTexture() {
  shadow ??= paintShadow();
  return shadow;
}

function hash(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const wrap = cell => ((cell % NOISE_PERIOD) + NOISE_PERIOD) % NOISE_PERIOD;

function getNoise(x, y) {
  const [cellX, cellY] = [Math.floor(x), Math.floor(y)];
  const getCorner = (offsetX, offsetY) => hash(wrap(cellX + offsetX), wrap(cellY + offsetY));
  const across = smooth(x - cellX);
  const top = lerp(getCorner(0, 0), getCorner(1, 0), across);
  const bottom = lerp(getCorner(0, 1), getCorner(1, 1), across);
  return lerp(top, bottom, smooth(y - cellY));
}

// Threads 4 pixels wide, over and under each other.
function getWeaveHeight(x, y) {
  const isOver = ((x >> 2) + (y >> 2)) & 1;
  const thread = Math.sin((((isOver ? x : y) % 4) / 4) * Math.PI);
  return thread * 0.7 + getNoise(x / 8, y / 8) * 0.3;
}

function getGrainHeight(x, y) {
  const crease = getNoise(x / 16, y / 16) > 0.62 ? -0.25 : 0;
  return getNoise(x / 6, y / 6) * 0.6 + getNoise(x / 2.5, y / 2.5) * 0.3 + crease;
}

// A normal map: each pixel says which way the surface leans.
function paintRelief({ getHeight, strength, repeat }) {
  const heights = new Float32Array(SIZE * SIZE);
  for (let index = 0; index < heights.length; index++) {
    heights[index] = getHeight(index % SIZE, Math.floor(index / SIZE));
  }
  const heightAt = (x, y) => heights[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  const canvas = createCanvas(SIZE);
  const context = canvas.getContext('2d');
  const image = context.createImageData(SIZE, SIZE);
  const toByte = part => (part * 0.5 + 0.5) * 255;
  for (let index = 0; index < heights.length; index++) {
    const [x, y] = [index % SIZE, Math.floor(index / SIZE)];
    const slopeX = (heightAt(x + 1, y) - heightAt(x - 1, y)) * strength;
    const slopeY = (heightAt(x, y + 1) - heightAt(x, y - 1)) * strength;
    const length = Math.hypot(slopeX, slopeY, 1);
    image.data.set([toByte(-slopeX / length), toByte(-slopeY / length), toByte(1 / length), 255], index * 4);
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paintShadow() {
  const canvas = createCanvas(SHADOW_SIZE);
  const context = canvas.getContext('2d');
  const middle = SHADOW_SIZE / 2;
  const fade = context.createRadialGradient(middle, middle, 2, middle, middle, middle - 1);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, SHADOW_SIZE, SHADOW_SIZE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}
