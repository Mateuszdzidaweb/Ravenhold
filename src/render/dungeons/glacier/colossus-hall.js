// The Colossus's hall: a ring of tall pillars of ice, and two rings of light on the floor.
import * as THREE from 'three';
import { many } from '../../cave.js';
import { R, SHARD, TAU } from '../../glacier.js';

const PILLARS = 10;
const RING_WIDTH = 0.08; // metres

export function addColossusHall({ group, findPlace, isInside, makeIce }) {
  const hall = findPlace('throne');
  if (!hall) return;
  group.add(many(SHARD, makeIce(0xd8f4ff), placePillars(hall, isInside)));
  for (const share of [0.5, 0.56]) {
    group.add(createRing(hall, hall.r * share));
  }
}

function placePillars({ x: hallX, z: hallZ, r }, isInside) {
  const pillars = [];
  for (let index = 0; index < PILLARS; index++) {
    const angle = (index / PILLARS) * TAU;
    const x = hallX + Math.cos(angle) * r * 0.88;
    const z = hallZ + Math.sin(angle) * r * 0.88;
    if (isInside(x, z, 0.4)) pillars.push({ x, y: 0, z, s: R(2.8, 3.6) });
  }
  return pillars;
}

function createRing({ x, z }, radius) {
  const geometry = new THREE.RingGeometry(radius - RING_WIDTH, radius, 64).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: 0x8fd8ff,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(geometry, material);
  ring.position.set(x, 0.05, z);
  return ring;
}
