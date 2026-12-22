// Patches of other ground (Dark fantasy; Poly Haven's forest_leaves_02, aerial_grass_rock and burned_ground_01, CC0):
// fallen leaves, stony ground with moss on it, and scorched earth. Soft at the edges, one mesh for each kind.
import * as THREE from 'three';
import { MODELS } from '../../models.js';
import { scanned } from '../materials.js';
import { tonedMaterialFor } from '../scans.js';

const FULL_TURN = Math.PI * 2;
const HEIGHT = 0.025; // metres above the ground
const TILE = 3; // metres to one repeat
const SPOKES = 22;

// How far out each ring is, 0 to 1, and how much its ground covers what is under it.
const RINGS = [
  { reach: 0.45, cover: 1 },
  { reach: 0.75, cover: 0.85 },
  { reach: 1, cover: 0 },
];

const MOSS_SPACE = 14; // square metres of stony ground for each tuft of moss

export function addGroundPatches(tools, patches) {
  const { textures, world } = tools;
  const kinds = [
    { kind: 'leaves', scan: textures.leavesP, colour: 0xb8b0a4 },
    { kind: 'rocky', scan: textures.rockyP, colour: 0xb8b0a4 },
    { kind: 'burnt', scan: textures.burntP, colour: 0xb4aea6 },
  ];
  for (const { kind, scan, colour } of kinds) {
    const ofKind = patches.filter(patch => patch.kind === kind);
    if (!ofKind.length || !scan) continue;
    const mesh = new THREE.Mesh(createPatchShapes(ofKind), createPatchMaterial(scan, colour));
    mesh.renderOrder = 1;
    mesh.receiveShadow = true;
    world.town.add(mesh);
  }
  addMoss(tools, patches);
}

function createPatchMaterial(scan, colour) {
  return scanned(scan, {
    relief: 1,
    shade: 0.6,
    colour,
    vertexColors: true, // their alpha is the cover
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
}

function createPatchShapes(patches) {
  const shapes = { positions: [], colours: [], uvs: [], indices: [] };
  patches.forEach((patch, index) => addPatchShape(shapes, patch, index * 1.7));
  const normals = shapes.positions.map((_, index) => (index % 3 === 1 ? 1 : 0)); // straight up
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shapes.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shapes.colours, 4));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(shapes.uvs, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(shapes.indices);
  return geometry;
}

// A ragged oval of rings round its middle; `phase` makes each one's edge different.
function addPatchShape(shapes, { x, z, w: width, d: depth, a: strength = 1 }, phase) {
  const { indices } = shapes;
  const middle = addCorner(shapes, x, z, strength);
  for (const { reach, cover } of RINGS) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const angle = (spoke / SPOKES) * FULL_TURN;
      const raggedness = 1 + 0.2 * Math.sin(angle * 3 + phase) + 0.12 * Math.sin(angle * 5 + phase * 2);
      const cornerX = x + ((Math.cos(angle) * width) / 2) * reach * raggedness;
      const cornerZ = z + ((Math.sin(angle) * depth) / 2) * reach * raggedness;
      addCorner(shapes, cornerX, cornerZ, cover * strength);
    }
  }
  const firstRing = middle + 1;
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    indices.push(middle, firstRing + ((spoke + 1) % SPOKES), firstRing + spoke);
  }
  for (let ring = 0; ring < RINGS.length - 1; ring++) {
    const inner = firstRing + ring * SPOKES;
    const outer = inner + SPOKES;
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const next = (spoke + 1) % SPOKES;
      indices.push(inner + spoke, inner + next, outer + spoke);
      indices.push(inner + next, outer + next, outer + spoke);
    }
  }
}

// Returns its number among the corners.
function addCorner({ positions, colours, uvs }, x, z, cover) {
  positions.push(x, HEIGHT, z);
  uvs.push(x / TILE, -z / TILE);
  colours.push(1, 1, 1, cover);
  return positions.length / 3 - 1;
}

function addMoss({ cells, random, randomBetween }, patches) {
  const moss = MODELS.ph.moss_01?.[0];
  if (!moss) return;
  const material = tonedMaterialFor('moss_01', moss.mat);
  for (const { x, z, w: width, d: depth } of patches.filter(patch => patch.kind === 'rocky')) {
    const count = Math.round((width * depth) / MOSS_SPACE);
    for (let index = 0; index < count; index++) {
      const scale = (randomBetween(0.5, 0.9) / moss.size.y) * 0.35 * 2.2;
      const angle = random() * FULL_TURN;
      const reach = Math.sqrt(random()) * 0.4;
      const mossX = x + Math.cos(angle) * width * reach;
      const mossZ = z + Math.sin(angle) * depth * reach;
      const turn = random() * FULL_TURN;
      cells.at(x, z).add(material, moss.geo, mossX, 0, mossZ, 0, turn, 0, scale, scale, scale);
    }
  }
}
