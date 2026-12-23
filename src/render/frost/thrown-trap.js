// A Frost Trap thrown: its iron ring tumbles through the air to where it lands, shedding glints.
import * as THREE from 'three';
import { CRYSTAL, createIceMaterial } from './ice.js';
import { createIronRing } from './trap.js';

const CRYSTALS = 3;
const GLINTS = 30;
const GLINT_TURN = 2.4; // radians from one glint to the next, round the ring
const GLINT = [0.54, 0.94, 1, 1];
const GLINT_END = [0.15, 0.42, 1, 0];

export function throwTrap(frost, from, to, seconds) {
  const ring = createIronRing(20);
  const ice = createIceMaterial(0.9);
  const trap = new THREE.Group();
  trap.add(ring, ...createCrystals(ice));
  trap.position.copy(from);
  trap.scale.setScalar(0.85);
  const arcHeight = 0.6 + from.distanceTo(to) * 0.08;
  let glints = 0;
  const step = progress => {
    trap.position.lerpVectors(from, to, progress);
    trap.position.y += Math.sin(progress * Math.PI) * arcHeight;
    trap.rotation.set(progress * Math.PI * 2, progress * Math.PI, 0);
    while (glints < progress * GLINTS) {
      shedGlint(frost.fx, trap.position, glints * GLINT_TURN);
      glints++;
    }
  };
  frost._run(trap, seconds, step, [ring.geometry, ring.material, ice]);
}

function createCrystals(ice) {
  return Array.from({ length: CRYSTALS }, (_, index) => {
    const angle = (index / CRYSTALS) * Math.PI * 2;
    const crystal = new THREE.Mesh(CRYSTAL, ice);
    crystal.position.set(Math.cos(angle) * 0.5, 0.05, Math.sin(angle) * 0.5);
    crystal.scale.set(0.16, 0.32, 0.16);
    crystal.rotation.set(Math.cos(angle) * 0.5, 0, -Math.sin(angle) * 0.5);
    return crystal;
  });
}

function shedGlint(fx, { x, y, z }, angle) {
  const glintX = x + Math.cos(angle) * 0.38;
  const glintZ = z + Math.sin(angle) * 0.38;
  fx.add.spawn(glintX, y, glintZ, 0, -0.45, 0, 0.26, 0.13, 0.01, GLINT, GLINT_END);
}
