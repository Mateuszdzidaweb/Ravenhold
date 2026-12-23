// The light on what lies on the ground: a thin beam for special things, a tall one over Unique and Legendary gear, and
// a pool of light under anything Rare or better. Every shape and material is made once and shared.
import * as THREE from 'three';
import { RARITY } from '../../../shared/items.js';

const LEGENDARY = 3;
const POOL_HEIGHT = 0.025; // metres, just above the ground

const beamShape = new THREE.CylinderGeometry(0.05, 0.14, 2.6, 8, 1, true);
const rarityBeamShape = new THREE.CylinderGeometry(0.06, 0.18, 4, 8, 1, true);
const beaconShape = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const poolShape = new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2);

const beaconMaterials = new Map(); // by whether it is Legendary
const poolMaterials = new Map(); // by colour
let poolTexture;

const rarityBeamMaterials = RARITY.map(({ color }) => {
  return createLight({ color: new THREE.Color(color).multiplyScalar(1.4), opacity: 0.35 });
});

export function createLight(settings) {
  return new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    ...settings,
  });
}

export function createBeam(material) {
  const beam = new THREE.Mesh(beamShape, material);
  beam.position.y = 1.3;
  return beam;
}

// The other themes' beam over Unique and Legendary gear.
export function createRarityBeam(rarity) {
  const beam = new THREE.Mesh(rarityBeamShape, rarityBeamMaterials[rarity]);
  beam.position.y = 2;
  return beam;
}

// Dark fantasy's: flat, and turned to the camera every frame (loot-motion.js).
export function createBeacon(rarity) {
  const isLegendary = rarity >= LEGENDARY;
  if (!beaconMaterials.has(isLegendary)) {
    const map = paintBeacon(isLegendary ? '#ff5433' : '#ffb037');
    beaconMaterials.set(isLegendary, createLight({ map }));
  }
  const beacon = new THREE.Mesh(beaconShape, beaconMaterials.get(isLegendary));
  beacon.scale.y = isLegendary ? 5 : 3.8;
  return beacon;
}

export function createGroundGlow(color) {
  poolTexture ||= paintPool();
  if (!poolMaterials.has(color)) {
    poolMaterials.set(color, createLight({ color, map: poolTexture, opacity: 0.48 }));
  }
  const glow = new THREE.Mesh(poolShape, poolMaterials.get(color));
  glow.position.y = POOL_HEIGHT;
  return glow;
}

// Brightest along its middle, and fading towards the top.
function paintBeacon(colour) {
  const width = 128;
  const height = 512;
  const brush = createBrush(width, height);
  brush.fillStyle = addStops(brush.createLinearGradient(0, 0, width, 0), [
    [0, `${colour}00`],
    [0.46, `${colour}99`],
    [0.5, '#fff4cb'],
    [0.54, `${colour}99`],
    [1, `${colour}00`],
  ]);
  brush.fillRect(0, 0, width, height);
  brush.globalCompositeOperation = 'destination-in';
  brush.fillStyle = addStops(brush.createLinearGradient(0, 0, 0, height), [
    [0, 'transparent'],
    [0.75, 'white'],
  ]);
  brush.fillRect(0, 0, width, height);
  const texture = new THREE.CanvasTexture(brush.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paintPool() {
  const size = 64;
  const middle = size / 2;
  const brush = createBrush(size, size);
  brush.fillStyle = addStops(brush.createRadialGradient(middle, middle, 0, middle, middle, middle), [
    [0, '#fff'],
    [0.45, '#ffffff60'],
    [1, '#ffffff00'],
  ]);
  brush.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(brush.canvas);
}

function createBrush(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function addStops(gradient, stops) {
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  return gradient;
}
