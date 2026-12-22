// Lightning leaping between two points and striking from the sky. The Dark theme draws real bolts (lightning.js); the
// others a few jagged lines, gone in a blink.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';
import { setFlash } from './flash.js';

const IS_DARK = THEME.id === 'dark';
const BENDS = 7;
const COLOR = 0x8aa4ff;
const BRIGHT_COLOR = 0xe8eeff;

export function addArc(fx, from, to, isSmall = false) {
  if (IS_DARK) {
    fx.light.arc(from, to, isSmall);
    return;
  }
  if (!isSmall) addArcGlow(fx, from, to);
  for (let index = 0; index < (isSmall ? 1 : 3); index++) addJaggedLine(fx, from, to, index);
  if (isSmall) return;
  addArcSparks(fx, to);
  setFlash(fx, to, COLOR, 18);
}

export function strikeFromSky(fx, place) {
  if (IS_DARK) {
    fx.light.strike(place);
    return;
  }
  const top = new THREE.Vector3(place.x + randomBetween(-0.6, 0.6), 9, place.z + randomBetween(-0.6, 0.6));
  const ground = new THREE.Vector3(place.x, 0.1, place.z);
  addArc(fx, top, ground);
  fx.shock(ground, 2.2, COLOR);
}

function addArcGlow(fx, from, to) {
  const point = new THREE.Vector3();
  for (let index = 0; index <= 6; index++) {
    const { x, y, z } = point.lerpVectors(from, to, index / 6);
    fx.add.spawn(x, y, z, 0, 0, 0, 0.16, 0.32, 0.1, [0.75, 0.82, 1, 0.55], [0.5, 0.6, 1, 0]);
  }
}

// The first is the brightest and goes first.
function addJaggedLine(fx, from, to, index) {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(jaggedPath(from, to)),
    new THREE.LineBasicMaterial({
      color: index ? COLOR : BRIGHT_COLOR,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  fx.scene.add(line);
  fx.transients.push({ obj: line, t: 0, dur: 0.14 + index * 0.05 });
}

function jaggedPath(from, to) {
  const points = [from.clone()];
  for (let bend = 1; bend < BENDS; bend++) {
    const point = from.clone().lerp(to, bend / BENDS);
    point.x += randomBetween(-0.25, 0.25);
    point.y += randomBetween(-0.2, 0.3);
    point.z += randomBetween(-0.25, 0.25);
    points.push(point);
  }
  points.push(to.clone());
  return points;
}

function addArcSparks(fx, { x, y, z }) {
  for (let count = 0; count < 10; count++) {
    fx.add.spawn(
      x,
      y,
      z,
      randomBetween(-3, 3),
      randomBetween(-1, 3),
      randomBetween(-3, 3),
      randomBetween(0.1, 0.25),
      0.1,
      0.02,
      [0.85, 0.9, 1, 1],
      [0.5, 0.6, 1, 0],
      6,
    );
  }
}
