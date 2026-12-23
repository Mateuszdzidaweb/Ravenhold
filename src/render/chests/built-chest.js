// A chest built out of simple shapes, for when the model isn't there: a box and a barrel lid, with iron bands and a
// lock.
import * as THREE from 'three';
import { createGlow, createGlowShape } from './glow.js';
import { SIZES } from './sizes.js';

const WOOD = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.85 });
const OAK = new THREE.MeshStandardMaterial({ color: 0x3c2614, roughness: 0.8 });
const IRON = new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.45, metalness: 0.85 });
const BRASS = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.9 });

// `bands`: where they are, as shares of the width.
const LOOKS = {
  wood: { planks: WOOD, lock: BRASS, bands: [-0.3, 0.3] },
  iron: { planks: OAK, lock: IRON, bands: [-0.33, 0, 0.33] },
};

const BAND_WIDTH = 0.05; // metres
const BAND_THICKNESS = 0.012;

const shapes = {}; // by kind, made once

export function buildChest(kind) {
  const { width, height, depth } = SIZES[kind];
  const { planks, lock, bands } = LOOKS[kind];
  shapes[kind] ??= createShapes(SIZES[kind]);
  const { box, lid, band, lidBand, lock: lockShape, glow } = shapes[kind];

  const body = new THREE.Group();
  const lockMesh = createPart(lockShape, lock);
  lockMesh.position.set(0, height - 0.02, depth / 2 + 0.02);
  body.add(createPart(box, planks), ...createBands(band, bands, width), lockMesh);

  const hinge = new THREE.Group();
  hinge.position.set(0, height, -depth / 2); // along the back edge
  hinge.add(createPart(lid, planks), ...createBands(lidBand, bands, width));

  return { body, lid: hinge, glow: createGlow(glow, height - 0.06), rim: height, width, depth };
}

function createPart(shape, material) {
  const mesh = new THREE.Mesh(shape, material);
  mesh.castShadow = true;
  return mesh;
}

function createBands(shape, places, width) {
  return places.map(place => {
    const band = createPart(shape, IRON);
    band.position.x = place * width;
    return band;
  });
}

function createShapes({ width, height, depth, lidRise }) {
  return {
    box: new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0),
    lid: createLidShape(width, depth, lidRise),
    band: new THREE.BoxGeometry(BAND_WIDTH, height + 0.01, depth + 0.02).translate(0, height / 2, 0),
    lidBand: createLidShape(BAND_WIDTH, depth, lidRise, BAND_THICKNESS),
    lock: new THREE.BoxGeometry(0.1, 0.13, 0.04),
    glow: createGlowShape(width * 0.92, depth * 0.88),
  };
}

// Half a barrel, flattened, with its hinge at z = 0. `extra`: metres it stands out all round.
function createLidShape(width, depth, rise, extra = 0) {
  const radius = depth / 2 + extra;
  return new THREE.CylinderGeometry(radius, radius, width, 14, 1, false, 0, Math.PI)
    .rotateZ(Math.PI / 2)
    .rotateX(-Math.PI / 2)
    .scale(1, (rise + extra) / radius, 1)
    .translate(0, 0, depth / 2);
}
