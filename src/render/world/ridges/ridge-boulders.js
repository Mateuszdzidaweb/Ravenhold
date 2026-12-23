// Boulders on a chunk of the ridges: along its foot and a few up its lower slope, sunk into it. They are scans the wilds
// use too (Poly Haven).
import { Batch } from '../../builder.js';
import { MODELS } from '../../models.js';
import { ridgeHeight } from './ridge-height.js';
import { getChunkX, getChunkZ } from './ridge-land.js';

const SCANS = ['namaqualand_boulder_05', 'boulder_01', 'rock_moss_set_01', 'rock_moss_set_02'];
const DARKNESS = { namaqualand_boulder_05: 0.55, boulder_01: 0.8 }; // the pale ones

// How high up they lie, in metres, and how tall one is: the least, and how much more it may be.
const LOWEST = 0.1;
const FOOT = { upTo: 1.5, most: 7, size: 1, extraSize: 1.6 };
const SLOPE = { upTo: 7, most: 3, size: 1.4, extraSize: 2.2 };
const MOST_TRIES = 160;
const SUNK = 0.35; // share of its height

const darkened = new Map(); // a scan's material -> its darker copy

export function createBoulders(bounds, chunk, random) {
  const batch = new Batch();
  const scans = SCANS.filter(id => MODELS.ph?.[id]?.length);
  const counts = new Map([
    [FOOT, 0],
    [SLOPE, 0],
  ]);
  const isFull = part => counts.get(part) >= part.most;
  for (let attempt = 0; scans.length && attempt < MOST_TRIES; attempt++) {
    if (isFull(FOOT) && isFull(SLOPE)) break;
    const { x, z } = pickPlace(chunk, random);
    const y = ridgeHeight(bounds, x, z);
    if (y < LOWEST || y > SLOPE.upTo) continue;
    const part = y < FOOT.upTo ? FOOT : SLOPE;
    if (isFull(part)) continue;
    counts.set(part, counts.get(part) + 1);
    addBoulder(batch, { x, y, z, part }, scans, random);
  }
  return batch.build();
}

function pickPlace(chunk, random) {
  const minX = getChunkX(chunk, chunk.firstColumn);
  const maxX = getChunkX(chunk, chunk.lastColumn);
  const minZ = getChunkZ(chunk, chunk.firstRow);
  const maxZ = getChunkZ(chunk, chunk.lastRow);
  return { x: minX + random() * (maxX - minX), z: minZ + random() * (maxZ - minZ) };
}

function addBoulder(batch, { x, y, z, part }, scans, random) {
  const pick = list => list[Math.floor(random() * list.length)];
  const id = pick(scans);
  const variant = pick(MODELS.ph[id]);
  const height = part.size + random() * part.extraSize;
  const scale = height / variant.size.y;
  const turn = random() * Math.PI * 2;
  const squash = 0.7 + random() * 0.4;
  const material = darken(id, variant.mat);
  batch.add(material, variant.geo, x, y - SUNK * height, z, 0, turn, 0, scale, scale * squash, scale);
}

function darken(id, material) {
  const darkness = DARKNESS[id];
  if (!darkness) return material;
  if (!darkened.has(material)) {
    const copy = material.clone();
    copy.color.multiplyScalar(darkness);
    darkened.set(material, copy);
  }
  return darkened.get(material);
}
