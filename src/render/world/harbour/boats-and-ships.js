// The rowboats by the pier and, in Dark fantasy, two sailing ships moored along the quay (Poly Haven's Dutch ships,
// CC0).
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { tonedMaterial } from '../scans.js';
import { WATER_LEVEL } from './harbour-sizes.js';

const QUARTER_TURN = Math.PI / 2;
const isDark = THEME.id === 'dark';

const BOATS = [
  { x: -42, z: 4.6, turn: 0.1 },
  { x: -44.5, z: 11.2, turn: -0.15 },
  { x: -39, z: -6, turn: 0.4 },
];
const BOAT_LIFT = isDark ? 0.22 : 0; // metres: where the water shows, only the seats stood out of it

const SHIPS = [
  { model: 'dutch_ship_large_01', x: -50, z: -11 },
  { model: 'dutch_ship_medium', x: -48, z: 29 },
];
const SUNK = 0.3; // the share of the hull's height under water
const SHIP_ROOM = 1; // metres round a ship

// Returns where they lie, for the rocks to keep clear of.
export function addBoats({ materials, batch, wet }) {
  const hull = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, QUARTER_TURN, QUARTER_TURN); // half a ball
  for (const { x, z, turn } of BOATS) {
    batch.add(wet(materials.woodDark), hull, x, -0.45 + BOAT_LIFT, z, 0, QUARTER_TURN + turn, 0, 0.75, 0.45, 2.2);
    batch.add(materials.wood, boxGeo(1.3, 0.06, 0.25), x, -0.55 + BOAT_LIFT, z, 0, turn);
  }
  return BOATS;
}

// Returns the space each takes: { x, z, halfLength, halfBeam }, its length along z.
export function addShips({ batch, wet }) {
  const loaded = SHIPS.filter(({ model }) => isDark && MODELS.ph[model]);
  const sailMaterials = new Map();
  for (const { model, x, z } of loaded) {
    const parts = MODELS.ph[model];
    const hull = parts.find(part => part.mat.name.includes('hull')) || parts[0];
    const y = WATER_LEVEL - hull.geo.boundingBox.max.y * SUNK;
    for (const part of parts) {
      const toned = tonedMaterial(part.mat);
      const isSail = part.mat.name.includes('sails');
      if (isSail && !sailMaterials.has(toned)) sailMaterials.set(toned, createSailMaterial(toned));
      batch.add(isSail ? sailMaterials.get(toned) : wet(toned), part.geo, x, y, z, 0, QUARTER_TURN);
    }
  }
  return loaded.map(({ model, x, z }) => {
    const { size } = MODELS.ph[model][0];
    return { x, z, halfLength: size.x / 2 + SHIP_ROOM, halfBeam: size.z / 2 + SHIP_ROOM };
  });
}

// Cut out rather than see-through, which is cheaper and needs no sorting.
const createSailMaterial = source =>
  Object.assign(source.clone(), { transparent: false, alphaTest: 0.5, depthWrite: true, side: THREE.DoubleSide });
