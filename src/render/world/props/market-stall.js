// The market stalls: a counter with goods on it, under a striped cloth. In Dark fantasy the cloth is a weathered canvas
// that sags between the posts, with a pointed valance along its front.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { addCrate } from '../barrels-and-crates.js';
import { CLOTH_TILE, createCloth } from '../cloth.js';
import { relief } from '../materials.js';
import { placeModel } from '../prop-models.js';
import { randomBetween } from '../world-random.js';

const DIM = THEME.desat ? 0.55 : 1; // how much darker the cloths are
const CREAM = 0xece2c6;
const FADED_CREAM = 0xd9cdae;
const FADED_MOSS = 0x56603f;
const GOODS = [0xb5382a, 0xd9a23a, 0x6e8b3d, 0x8a5a2b];

// The canvas, in metres.
const STRIPE_WIDTH = 0.36;
const SAG = 0.11;
const VALANCE = 0.2;
const POINT = 0.06; // how much further down the middle of each stripe reaches
const CANVAS_Y = 2.47;
const TILT = 0.2; // radians, down to the front

export function addStall({ materials, batch, world, stallCanvas }, { x, z, w: width, d: depth, color: colour }) {
  if (!placeModel(world.town, 'stall', x, z, 0)) {
    addCounter({ materials, batch }, { x, z, width, depth });
    const roof = { x, z, width: width + 0.3, depth: depth + 0.4, colour };
    if (THEME.id === 'dark') addSaggingCanvas(batch, stallCanvas, roof);
    else addFlatCloth(batch, roof);
    addGoods(batch, { x, z, width });
  }
  addCrate(materials, batch, x + width / 2 + 0.3, z - 0.4, 0.6);
}

function addCounter({ materials, batch }, { x, z, width, depth }) {
  const { wood, woodDark } = materials;
  for (const sideX of [-1, 1]) {
    const postX = x + sideX * (width / 2 - 0.1);
    batch.add(woodDark, boxGeo(0.1, 2.6, 0.1), postX, 1.3, z - (depth / 2 - 0.1));
    batch.add(woodDark, boxGeo(0.1, 2.2, 0.1), postX, 1.1, z + (depth / 2 - 0.1));
  }
  batch.add(wood, boxGeo(width, 0.1, depth * 0.7), x, 0.9, z + depth * 0.1);
  batch.add(woodDark, boxGeo(width, 0.8, 0.06), x, 0.45, z + depth * 0.42);
}

function addGoods(batch, { x, z, width }) {
  for (let index = 0; index < 14; index++) {
    const material = new THREE.MeshStandardMaterial({ color: GOODS[index % GOODS.length], roughness: 0.6 });
    const shape = new THREE.SphereGeometry(randomBetween(0.07, 0.1), 8, 6);
    const goodsX = x + randomBetween(-width / 2 + 0.3, width / 2 - 0.3);
    batch.add(material, shape, goodsX, 1.0, z + randomBetween(-0.1, 0.4));
  }
}

function addFlatCloth(batch, { x, z, width, depth, colour }) {
  const cloth = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colour).multiplyScalar(DIM),
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  batch.add(cloth, boxGeo(width, 0.05, depth), x, 2.42, z, TILT);
  const cream = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CREAM).multiplyScalar(DIM * 0.9),
    roughness: 0.95,
  });
  const counterWidth = width - 0.3;
  for (let stripe = 0; stripe < 4; stripe++) {
    const stripeX = x - counterWidth / 2 + 0.35 + stripe * (counterWidth / 3.6);
    batch.add(cream, boxGeo(0.3, 0.055, depth + 0.02), stripeX, 2.425, z, TILT);
  }
}

// Returns `canvas(colour, dim)`: one material for each colour, shared by all the stalls.
export function createStallCanvas(textures) {
  const canvases = new Map();
  return (colour, dim) => {
    const key = colour + ':' + dim;
    if (!canvases.has(key)) canvases.set(key, createCanvas(textures, new THREE.Color(colour), dim));
    return canvases.get(key);
  };
}

function createCanvas(textures, colour, dim) {
  if (textures.clothP) return createCloth(textures, colour.multiplyScalar(dim * 1.15)); // the scan is a little dark
  return new THREE.MeshStandardMaterial({
    map: textures.canvas.map,
    ...relief(textures.canvas, 0.6, 0.5),
    color: colour.multiplyScalar(dim),
    roughness: 0.97,
    side: THREE.DoubleSide,
  });
}

// Stripe by stripe: the stall's colour, and cream or, on a pale stall, a faded moss green.
function addSaggingCanvas(batch, stallCanvas, { x, z, width, depth, colour }) {
  const isPale = new THREE.Color(colour).getHSL({}, THREE.SRGBColorSpace).l > 0.6;
  const cloths = [stallCanvas(colour, DIM), stallCanvas(isPale ? FADED_MOSS : FADED_CREAM, DIM * 0.92)];
  const count = Math.max(5, Math.round(width / STRIPE_WIDTH));
  const canvas = {
    width,
    depth,
    stripeWidth: width / count,
    // each stall wears another part of the weathered cloth
    uvX: x * 0.37 + z * 0.61,
    uvZ: z * 0.53 - x * 0.29,
  };
  for (let index = 0; index < count; index++) {
    const middleX = -width / 2 + index * canvas.stripeWidth + canvas.stripeWidth / 2;
    for (const shape of [createStripe(canvas, middleX), createValance(canvas, middleX)]) {
      batch.add(cloths[index % 2], shape, x, CANVAS_Y, z, TILT);
    }
  }
}

function createStripe({ width, depth, stripeWidth, uvX, uvZ }, middleX) {
  const stripe = new THREE.PlaneGeometry(stripeWidth, depth, 2, 8);
  stripe.rotateX(-Math.PI / 2);
  const { position, uv } = stripe.attributes;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index) + middleX;
    const z = position.getZ(index);
    const y = -SAG * Math.sin(Math.PI * (x / width + 0.5)) * Math.sin(Math.PI * (z / depth + 0.5));
    position.setXYZ(index, x, y, z);
    uv.setXY(index, (x + uvX) / CLOTH_TILE, (z + uvZ) / CLOTH_TILE);
  }
  stripe.computeVertexNormals();
  return stripe;
}

function createValance({ depth, stripeWidth, uvX, uvZ }, middleX) {
  const valance = new THREE.PlaneGeometry(stripeWidth, VALANCE, 2, 1);
  const { position, uv } = valance.attributes;
  for (let index = 0; index < position.count; index++) {
    const isPoint = position.getY(index) < 0 && Math.abs(position.getX(index)) < 1e-4;
    const x = position.getX(index) + middleX;
    const y = position.getY(index) - VALANCE / 2 - (isPoint ? POINT : 0);
    position.setXYZ(index, x, y, depth / 2);
    uv.setXY(index, (x + uvX) / CLOTH_TILE, (y + uvZ) / CLOTH_TILE);
  }
  valance.computeVertexNormals();
  return valance;
}
