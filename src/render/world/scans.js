// The scanned models (Poly Haven, CC0; MODELS.ph, loaded by src/render/models/scans.js) as the world uses them: toned
// down to the theme's light, and merged into the batches of what they stand among.
import * as THREE from 'three';
import { MODELS } from '../models.js';

const SCAN_TINT = new THREE.Color(0.8, 0.77, 0.72);

// Scans that are too pale beside the others: how much darker they get.
const EXTRA_DARK = { namaqualand_boulder_05: 0.55, dead_quiver_trunk: 0.5 };

// one toned copy for each of the models' materials
const toned = new Map();
const darkened = new Map();
const lit = new Map();

export function tonedMaterial(source) {
  return copyOnce(toned, source, () => {
    const material = source.clone();
    material.color.multiply(SCAN_TINT);
    material.envMapIntensity = 0.6;
    return material;
  });
}

export function tonedMaterialFor(modelId, source) {
  const darkness = EXTRA_DARK[modelId];
  if (!darkness) return tonedMaterial(source);
  return copyOnce(darkened, source, () => {
    const material = tonedMaterial(source).clone();
    material.color.multiplyScalar(darkness);
    return material;
  });
}

// The scan's own colour, for what would be lost in the grass if it was toned down.
export function untonedMaterial(source) {
  return copyOnce(lit, source, () => Object.assign(source.clone(), { envMapIntensity: 1 }));
}

function copyOnce(copies, source, createCopy) {
  if (!copies.has(source)) copies.set(source, createCopy());
  return copies.get(source);
}

// Adds a whole scanned model to a batch, at its real size times `scale`. False if the model isn't loaded.
export function addScan(batch, modelId, x, y, z, turn = 0, scale = 1, tip = 0) {
  const parts = MODELS.ph[modelId];
  if (!parts) return false;
  for (const part of parts) {
    batch.add(tonedMaterial(part.mat), part.geo, x, y, z, tip, turn, 0, scale, scale, scale);
  }
  return true;
}
