// The slow golden glint over a chest nobody has opened yet, which shows it from a distance.
import * as THREE from 'three';
import { createLightPicture } from './pictures.js';

const MATERIAL = new THREE.SpriteMaterial({
  map: createLightPicture({
    size: 64,
    stops: [
      [0, 'rgba(255,240,200,1)'],
      [0.25, 'rgba(255,200,110,.55)'],
      [1, 'rgba(255,170,60,0)'],
    ],
    drawOver: drawRays,
  }),
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  opacity: 0,
});

const SIZE = 0.7; // metres
const FLASH_FROM = 0.92; // of a pulse's height: it flashes at the top only

export function createGlint(height) {
  const glint = new THREE.Sprite(MATERIAL.clone());
  glint.scale.setScalar(SIZE);
  glint.position.y = height;
  return glint;
}

// `time`: seconds.
export function updateGlint({ material }, time) {
  const pulse = (Math.sin(time * 1.3) + 1) / 2;
  const flash = Math.max(0, (pulse - FLASH_FROM) / (1 - FLASH_FROM));
  material.opacity = 0.18 + 0.67 * flash;
  material.rotation = time * 0.4;
}

function drawRays(context) {
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = 'rgba(255,240,210,.9)';
  context.fillRect(31, 4, 2, 56);
  context.fillRect(4, 31, 56, 2);
}
