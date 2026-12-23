// Jagged stone spikes that burst up in widening rings, each ring later than the last, and sink back. One mesh a cast.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { STONE } from './stone.js';

const { clamp, smoothstep } = THREE.MathUtils;
const FULL_TURN = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const RISE_TIME = 0.16; // seconds
const SINK_TIME = 0.45;
const SMALLEST = 1e-4; // a size of nothing would break its shading

// Its base at height 0, a metre high.
export const SPIKE_SHAPE = createSpikeShape();

// Out to `radius` metres in `duration` seconds, all gone after `lifetime`.
export function raiseSpikes(earth, place, { radius, duration, rings = 4, lifetime = 1.5 }) {
  const spikes = [];
  for (let ring = 0; ring < rings; ring++) {
    const ringRadius = radius * (0.3 + (0.7 * ring) / (rings - 1));
    const count = Math.round(6 + ringRadius * 2.2);
    for (let index = 0; index < count; index++) {
      const angle = ((index + ring * 0.5) / count) * FULL_TURN + randomBetween(-0.15, 0.15);
      const distance = ringRadius * randomBetween(0.92, 1.05);
      spikes.push(createSpike(place, angle, distance, distance / radius, duration));
    }
  }
  const mesh = new THREE.InstancedMesh(SPIKE_SHAPE, STONE, spikes.length);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const step = progress => {
    const age = progress * lifetime;
    const sunk = smoothstep(age, lifetime - SINK_TIME, lifetime);
    for (let index = 0; index < spikes.length; index++) {
      moveSpike(earth, mesh, index, spikes[index], age, sunk);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  earth._run(mesh, lifetime, step, [mesh]);
}

// `share`: how far out it is, 0 to 1. The outer ones are taller and come later.
function createSpike(place, angle, distance, share, duration) {
  const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const lean = outward
    .clone()
    .multiplyScalar(randomBetween(0.2, 0.55))
    .add(new THREE.Vector3(randomBetween(-0.15, 0.15), 1, randomBetween(-0.15, 0.15)))
    .normalize();
  return {
    x: place.x + outward.x * distance,
    z: place.z + outward.z * distance,
    turn: new THREE.Quaternion().setFromUnitVectors(UP, lean),
    height: randomBetween(0.8, 1.5) * (0.8 + 0.4 * share),
    width: randomBetween(0.35, 0.55),
    delay: share * duration,
    hasBrokenOut: false,
  };
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const size = new THREE.Vector3();

function moveSpike(earth, mesh, index, spike, age, sunk) {
  const rise = clamp((age - spike.delay) / RISE_TIME, 0, 1);
  const grown = overshoot(rise);
  const width = spike.width * grown + SMALLEST;
  position.set(spike.x, -sunk * spike.height, spike.z);
  size.set(width, spike.height * grown + SMALLEST, width);
  mesh.setMatrixAt(index, matrix.compose(position, spike.turn, size));
  if (rise === 0 || spike.hasBrokenOut) return;
  spike.hasBrokenOut = true;
  puffDust(earth.fx, spike);
}

// From 0 to 1, going a little past it on the way.
const overshoot = share => 1 + (share - 1) ** 2 * (2 * share - 1);

function puffDust(fx, { x, z }) {
  fx.norm.spawn(
    x,
    0.15,
    z,
    randomBetween(-0.8, 0.8),
    randomBetween(1, 2.4),
    randomBetween(-0.8, 0.8),
    randomBetween(0.5, 0.9),
    randomBetween(0.25, 0.4),
    randomBetween(0.6, 0.9),
    [0.4, 0.36, 0.3, 0.55],
    [0.34, 0.3, 0.25, 0],
    2,
    2,
  );
}

// A cone with its corners pushed about. Corners in one place move together, so that it doesn't tear.
function createSpikeShape() {
  const shape = new THREE.ConeGeometry(0.5, 1, 5, 2).translate(0, 0.5, 0);
  const corners = shape.attributes.position;
  const shifts = new Map();
  for (let index = 0; index < corners.count; index++) {
    const x = corners.getX(index);
    const y = corners.getY(index);
    const z = corners.getZ(index);
    const isTip = y > 0.99;
    if (isTip) continue;
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!shifts.has(key)) shifts.set(key, { spread: randomBetween(0.75, 1.2), lift: randomBetween(-0.06, 0.06) });
    const { spread, lift } = shifts.get(key);
    const isBase = y <= 0.01;
    corners.setXYZ(index, x * spread, isBase ? y : y + lift, z * spread);
  }
  shape.computeVertexNormals();
  return shape;
}
