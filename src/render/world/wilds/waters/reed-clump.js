// One clump of reeds: bent blades, and a few bulrushes with their brown heads.
import * as THREE from 'three';
import { createSequence } from '../../../random.js';
import { FULL_TURN } from './shores.js';

const BLADES = 11;
const BULRUSHES = 3;
const HEAD = new THREE.CylinderGeometry(0.028, 0.028, 0.16, 6);
const HEAD_COLOUR = [0.22, 0.13, 0.07];

const FOOT_COLOUR = [0.16, 0.15, 0.08];
const BEND_COLOUR = [0.34, 0.36, 0.17];
const TIP_COLOUR = [0.62, 0.56, 0.32];

export function createReedClump() {
  const random = createSequence(91);
  const shape = { positions: [], colours: [], indices: [] };
  for (let blade = 0; blade < BLADES; blade++) {
    const [x, z] = pickPlace(random, 0.22);
    const height = 0.75 + random() * 0.75;
    const lean = (random() - 0.3) * 0.28;
    addBlade(shape, { x, z, height, lean, turn: random() * Math.PI, halfWidth: 0.022 });
  }
  for (let bulrush = 0; bulrush < BULRUSHES; bulrush++) {
    const [x, z] = pickPlace(random, 0.12);
    const height = 1.15 + random() * 0.35;
    addBlade(shape, { x, z, height, lean: 0.02, turn: random() * Math.PI, halfWidth: 0.008 });
    addHead(shape, x, height * 0.82, z);
  }
  return createGeometry(shape);
}

function pickPlace(random, radius) {
  const angle = random() * FULL_TURN;
  const distance = random() * radius;
  return [Math.cos(angle) * distance, Math.sin(angle) * distance];
}

// Wide at the foot, narrow at the bend halfway up, and a tip that leans further the same way.
function addBlade({ positions, colours, indices }, { x, z, height, lean, turn, halfWidth }) {
  const first = positions.length / 3;
  const acrossX = Math.cos(turn) * halfWidth;
  const acrossZ = Math.sin(turn) * halfWidth;
  const bendX = x + Math.cos(turn + Math.PI / 2) * lean;
  const bendZ = z + Math.sin(turn + Math.PI / 2) * lean;
  const bendY = height * 0.55;
  positions.push(x - acrossX, 0, z - acrossZ);
  positions.push(x + acrossX, 0, z + acrossZ);
  positions.push(bendX + acrossX * 0.15, bendY, bendZ + acrossZ * 0.15);
  positions.push(bendX - acrossX * 0.15, bendY, bendZ - acrossZ * 0.15);
  positions.push(bendX * 1.6 - x * 0.6, height, bendZ * 1.6 - z * 0.6);
  colours.push(...FOOT_COLOUR, ...FOOT_COLOUR, ...BEND_COLOUR, ...BEND_COLOUR, ...TIP_COLOUR);
  const corners = [0, 1, 2, 0, 2, 3, 3, 2, 4];
  indices.push(...corners.map(corner => first + corner));
}

function addHead({ positions, colours, indices }, x, y, z) {
  const first = positions.length / 3;
  const points = HEAD.attributes.position;
  for (let index = 0; index < points.count; index++) {
    positions.push(points.getX(index) + x, points.getY(index) + y, points.getZ(index) + z);
    colours.push(...HEAD_COLOUR);
  }
  indices.push(...Array.from(HEAD.index.array, corner => first + corner));
}

function createGeometry({ positions, colours, indices }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  lightFromAbove(geometry.attributes.normal);
  return geometry;
}

// Like the grass, so the blades don't flash dark as they turn.
function lightFromAbove(normals) {
  for (let index = 0; index < normals.count; index++) {
    normals.setXYZ(index, normals.getX(index) * 0.3, 0.9, normals.getZ(index) * 0.3);
  }
}
