// What lies on the ground round a Rift Stone: a soft glow, and a ring of runes that turns.
import * as THREE from 'three';
import { createSequence } from '../../random.js';

const GLOW_SHAPE = new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2);
const RING_SHAPE = new THREE.RingGeometry(1.6, 1.9, 48, 1).rotateX(-Math.PI / 2);

const GLOW_SIZE = 64; // pixels
const RUNES = 16;
const RUNE_SIZE = 16; // pixels
const BAND_HEIGHT = 32; // pixels

let pictures = null; // white, drawn once: each stone's materials give them its colour

export function createGroundMarks(colour) {
  pictures ??= { glow: createGlowPicture(), runes: createRunePicture() };
  const glow = createMark(GLOW_SHAPE, pictures.glow, {
    colour,
    height: 0.04,
    opacity: 0.2,
  });
  const ring = createMark(RING_SHAPE, pictures.runes, {
    colour,
    height: 0.06,
    opacity: 0.7,
  });
  return {
    glow,
    ring,
    dispose() {
      glow.material.dispose();
      ring.material.dispose();
    },
  };
}

function createMark(shape, picture, { colour, height, opacity }) {
  const material = new THREE.MeshBasicMaterial({
    map: picture,
    color: colour,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mark = new THREE.Mesh(shape, material);
  mark.position.y = height;
  return mark;
}

function createGlowPicture() {
  const { canvas, context } = createCanvas(GLOW_SIZE, GLOW_SIZE);
  const middle = GLOW_SIZE / 2;
  const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.3)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  return new THREE.CanvasTexture(canvas);
}

// A band of angular marks between two lines.
function createRunePicture() {
  const width = RUNES * RUNE_SIZE;
  const { canvas, context } = createCanvas(width, BAND_HEIGHT);
  context.strokeStyle = '#fff';
  context.lineWidth = 2.5;
  context.lineCap = 'round';
  context.beginPath();
  for (const y of [3, BAND_HEIGHT - 3]) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();
  const random = createSequence(11);
  for (let index = 0; index < RUNES; index++) {
    drawRune(context, index * RUNE_SIZE + 3, random);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// Three strokes.
function drawRune(context, left, random) {
  const pickPoint = () => [left + random() * 10, 8 + random() * 16];
  context.beginPath();
  for (let stroke = 0; stroke < 3; stroke++) {
    context.moveTo(...pickPoint());
    context.lineTo(...pickPoint());
  }
  context.stroke();
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d') };
}
