// High fantasy's magic: circles of glowing runes, crystals and glowing mushrooms.
import * as THREE from 'three';
import { textTexture } from '../textures.js';
import { randomBetween } from './world-random.js';

const FULL_TURN = Math.PI * 2;
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';

// options: { radius, y, colour, opacity }. The caller makes it pulse (world.pulse).
export function addRuneCircle(world, x, z, { radius, y, colour, opacity }) {
  const material = new THREE.MeshBasicMaterial({
    map: textTexture((context, size) => paintRuneCircle(context, size / 2, colour), 512, 512),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const circle = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), material);
  circle.rotation.x = -Math.PI / 2;
  circle.position.set(x, y, z);
  world.town.add(circle);
  return circle;
}

// Two rings, a seven-pointed star in the inner one, and the runes between them.
function paintRuneCircle(context, radius, colour) {
  context.clearRect(0, 0, radius * 2, radius * 2);
  context.strokeStyle = colour;
  context.fillStyle = colour;
  context.shadowColor = colour;
  context.shadowBlur = 14;
  strokeRing(context, radius, radius * 0.92, 6);
  strokeRing(context, radius, radius * 0.78, 3);
  context.beginPath();
  for (let point = 0; point < 7; point++) {
    const angle = (point / 7) * FULL_TURN * 3;
    context.lineTo(radius + Math.cos(angle) * radius * 0.76, radius + Math.sin(angle) * radius * 0.76);
  }
  context.closePath();
  context.stroke();
  context.font = 'bold 34px serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  [...RUNES].forEach((rune, index) => {
    const angle = (index / RUNES.length) * FULL_TURN;
    context.save();
    context.translate(radius + Math.cos(angle) * radius * 0.85, radius + Math.sin(angle) * radius * 0.85);
    context.rotate(angle + Math.PI / 2);
    context.fillText(rune, 0, 0);
    context.restore();
  });
}

function strokeRing(context, middle, radius, thickness) {
  context.lineWidth = thickness;
  context.beginPath();
  context.arc(middle, middle, radius, 0, 7);
  context.stroke();
}

export function addCrystals(batch, x, z, colour, scale = 1) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x0a1418,
    emissive: colour,
    emissiveIntensity: 1.8,
    roughness: 0.1,
    flatShading: true,
  });
  for (let index = 0; index < 5; index++) {
    const angle = randomBetween(0, 6.28);
    const distance = index === 0 ? 0 : randomBetween(0.15, 0.45);
    const crystal = new THREE.OctahedronGeometry(randomBetween(0.15, 0.3) * scale, 0);
    const y = randomBetween(0.2, 0.5) * scale;
    const turns = [randomBetween(-0.4, 0.4), randomBetween(0, 6), randomBetween(-0.4, 0.4)];
    const crystalX = x + Math.cos(angle) * distance * scale;
    const crystalZ = z + Math.sin(angle) * distance * scale;
    batch.add(material, crystal, crystalX, y, crystalZ, ...turns, 0.6, randomBetween(1.6, 2.6), 0.6);
  }
}

export function addMushrooms(batch, x, z) {
  const cap = new THREE.MeshStandardMaterial({
    color: 0x1a2a3a,
    emissive: 0x3ac8ff,
    emissiveIntensity: 1.2,
    roughness: 0.5,
  });
  const stem = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.8 });
  for (let index = 0; index < 6; index++) {
    const angle = randomBetween(0, 6.28);
    const distance = randomBetween(0.1, 0.6);
    const height = randomBetween(0.06, 0.18);
    const mushroomX = x + Math.cos(angle) * distance;
    const mushroomZ = z + Math.sin(angle) * distance;
    batch.add(stem, new THREE.CylinderGeometry(0.012, 0.018, height, 5), mushroomX, height / 2, mushroomZ);
    const halfBall = new THREE.SphereGeometry(randomBetween(0.03, 0.06), 8, 4, 0, FULL_TURN, 0, Math.PI / 2);
    batch.add(cap, halfBall, mushroomX, height, mushroomZ);
  }
}
