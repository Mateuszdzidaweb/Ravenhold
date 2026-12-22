// A big rock: a scanned boulder in Dark fantasy.
import * as THREE from 'three';
import { MODELS } from '../../models.js';
import { tonedMaterial } from '../scans.js';
import { BOULDER } from '../stones.js';
import { randomBetween } from '../world-random.js';

export function addRock({ textures, materials, batch }, { x, z, r: radius }) {
  // both turns are always drawn, so what is placed later stays where it is
  const firstTurn = randomBetween(0, 3);
  const secondTurn = randomBetween(0, 3);
  const scan = MODELS.ph.boulder_01?.[0];
  if (scan) {
    const { size } = scan;
    const scale = (radius * 2.1) / Math.max(size.x, size.z);
    const y = -size.y * scale * 0.12; // sunk a little
    const stone = tonedMaterial(scan.mat);
    batch.add(stone, scan.geo, x, y, z, 0, firstTurn, 0, scale, scale * 0.8, scale);
  } else if (textures.rockP) {
    const size = [radius, radius * 0.6, radius * 1.2];
    batch.add(materials.rock, BOULDER, x, radius * 0.3, z, firstTurn, secondTurn, 0, ...size);
  } else {
    const shape = new THREE.DodecahedronGeometry(radius, 1);
    batch.add(materials.rock, shape, x, radius * 0.3, z, firstTurn, secondTurn, 0, 1, 0.6, 1.2);
  }
}
