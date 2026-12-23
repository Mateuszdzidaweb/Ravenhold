// A Frost Trap going off: its rune flares, ice shoots up, and a moment later splinters fly.
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { raiseColumn } from './column.js';
import { getRunePicture } from './pictures.js';
import { spreadRime } from './rime.js';
import { throwSplinters } from './splinters.js';
import { raiseSpikes } from './spikes.js';

const FLARE_TIME = 0.76; // seconds
const SPLINTER_DELAY = 0.44; // seconds

export function springTrap(frost, center, radius) {
  flareRune(frost, center, radius);
  raiseColumn(frost, center, radius * 0.68);
  raiseSpikes(frost, center, { radius: radius * 0.78, count: 10 });
  spreadRime(frost, center, radius, 3.5);
  frost._run(null, SPLINTER_DELAY, progress => {
    if (progress === 1) throwSplinters(frost, center.clone().setY(0.65), [{ count: 30, reach: radius }]);
  });
}

function flareRune(frost, { x, z }, radius) {
  const geometry = new THREE.PlaneGeometry(2 * radius, 2 * radius).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    map: getRunePicture(),
    color: 0x83dfff,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rune = new THREE.Mesh(geometry, material);
  rune.position.set(x, 0.065, z);
  rune.scale.setScalar(0.25);
  rune.renderOrder = 3;
  const step = progress => {
    rune.scale.setScalar(0.25 + 0.75 * easeOut(Math.min(1, progress * 3)));
    material.opacity = 1 - THREE.MathUtils.smoothstep(progress, 0.34, 1);
  };
  frost._run(rune, FLARE_TIME, step, [geometry, material]);
}
