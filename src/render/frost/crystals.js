// Clusters of ice crystals standing in the ground: what they are made of and how they grow and sink back.
// A crystal is { x, z, turn, height, width, delay }: `turn` a quaternion, `height` in metres, `width` a share of the
// height, `delay` the seconds before it comes up.
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { CRYSTAL, createIceMaterial } from './ice.js';

const OPACITY = 0.95;
const SINK_TIME = 0.5; // seconds
const FADE = 0.2; // the last part of its life in which it fades
const THINNEST = 1e-4; // metres; at none at all it couldn't be drawn

const UP = new THREE.Vector3(0, 1, 0);

// Used again for every crystal drawn.
const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const size = new THREE.Vector3();

export function createCrystalMesh(count) {
  const mesh = new THREE.InstancedMesh(CRYSTAL, createIceMaterial(OPACITY), count);
  mesh.frustumCulled = false;
  return mesh;
}

// The turn that points a crystal along `direction` (of length 1).
export function pointAlong(direction) {
  return new THREE.Quaternion().setFromUnitVectors(UP, direction);
}

// Leaning out from the middle of its cluster.
export function leanOut(angle, amount) {
  return pointAlong(new THREE.Vector3(Math.cos(angle) * amount, 1, Math.sin(angle) * amount).normalize());
}

export function drawCrystal(mesh, index, { x, y, z }, { turn, height, width }) {
  place.set(x, y, z);
  size.set(width + THINNEST, height + THINNEST, width + THINNEST);
  matrix.compose(place, turn, size);
  mesh.setMatrixAt(index, matrix);
}

// They shoot up, stand, and sink back into the ground at the end of `life` seconds.
// `growTime`: seconds. `sinkDepth`: how far they sink, as a share of their height.
export function raiseCrystals(frost, crystals, { life, growTime, sinkDepth }) {
  const mesh = createCrystalMesh(crystals.length);
  const { material } = mesh;
  mesh.castShadow = true;
  const at = { x: 0, y: 0, z: 0 };
  const shown = { turn: null, height: 0, width: 0 };
  const step = progress => {
    const time = progress * life;
    const sunk = Math.max(0, (time - (life - SINK_TIME)) / SINK_TIME);
    for (let index = 0; index < crystals.length; index++) {
      const { x, z, turn, height, width, delay } = crystals[index];
      const grown = easeOut(THREE.MathUtils.clamp((time - delay) / growTime, 0, 1));
      at.x = x;
      at.y = -sunk * height * sinkDepth;
      at.z = z;
      shown.turn = turn;
      shown.height = height * grown;
      shown.width = width * height * grown;
      drawCrystal(mesh, index, at, shown);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = OPACITY * Math.min(1, (1 - progress) / FADE);
  };
  frost._run(mesh, life, step, [material, mesh]);
}
