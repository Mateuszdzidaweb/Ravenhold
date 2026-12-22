// The wild places' scanned models (Poly Haven, CC0): great rocks, standing stones, fallen trunks and the like, each
// made as tall as the map says.
import * as THREE from 'three';
import { MODELS } from '../../models.js';
import { tonedMaterialFor } from '../scans.js';
import { BOULDER } from '../stones.js';

const QUARTER_TURN = Math.PI / 2;

export function addWildScan({ batch, materials }, prop) {
  const { m: modelId, x, z, r: radius, h: height, rot: turn = 0, stand: isStanding } = prop;
  const isRock = /rock|boulder/.test(modelId);
  const parts = MODELS.ph[modelId];
  if (!parts) {
    if (isRock) batch.add(materials.rock, BOULDER, x, height * 0.3, z, 0, turn, 0, radius, height * 0.6, radius);
    return;
  }
  // a set of rocks: its place picks one
  const picked = parts[Math.abs(Math.round(x * 10 + z * 7)) % parts.length];
  const { geo: shape, size } = isStanding ? standOnEnd(picked) : picked;
  const scale = height / size.y;
  const sunk = height * (isStanding ? 0.06 : 0.12); // rocks are a little in the ground
  const y = isRock ? -sunk : prop.y || 0;
  const tip = isStanding ? 0 : prop.rx || 0;
  batch.add(tonedMaterialFor(modelId, picked.mat), shape, x, y, z, tip, turn, 0, scale, scale, scale);
}

// Turned so that its longer side points up, for a standing stone.
function standOnEnd({ geo, size: lyingSize }) {
  const shape = geo.clone();
  if (lyingSize.x > lyingSize.z) shape.rotateZ(QUARTER_TURN);
  else shape.rotateX(-QUARTER_TURN);
  shape.computeBoundingBox();
  shape.translate(0, -shape.boundingBox.min.y, 0);
  return { geo: shape, size: shape.boundingBox.getSize(new THREE.Vector3()) };
}
