// A frost arrow's flight: straight for Ice Shot, on a swinging arc for each arrow of a hail, with a ribbon of ice light
// behind it.
import * as THREE from 'three';
import { traceFrostArrow } from '../frost-mastery.js';
import { puffFromBow } from './bow.js';
import { trailIceRibbon } from './ice-ribbon.js';

const SPEED = 32; // metres a second
const SHORTEST_FLIGHT = 0.08; // seconds
const FULL_BEND_FROM = 7; // metres; closer than that, a hail arrow swings out less
const COLOUR = 0x69dfff;
const FINISHER_COLOUR = 0xbafaff;

// `hailIndex`: which arrow of a hail it is, or null for a single one. `isFinisher`: the hail's last, which goes high
// and hits harder. `accent`: what mastery adds (frost-mastery.js), or null.
export function flyFrostArrow(frost, from, to, { onImpact, hailIndex, isFinisher, accent }) {
  const { fx } = frost;
  const isSingle = hailIndex === null;
  const distance = from.distanceTo(to);
  const flight = Math.max(SHORTEST_FLIGHT, distance / SPEED);
  const direction = to.clone().sub(from).setY(0).normalize();
  const side = new THREE.Vector3(-direction.z, 0, direction.x);
  const via = from.clone().lerp(to, 0.5);
  if (isSingle) {
    via.y += distance * 0.06;
    fx.pierceRing(from, direction, 0x68dfff, 0.48, 0.19);
  } else {
    bendHailArrow(via, side, { distance, hailIndex, isFinisher });
  }
  puffFromBow(fx, from, direction, isSingle ? 14 : 4);
  fx.arrow(from, to, isSingle, isFinisher ? FINISHER_COLOUR : COLOUR, 'frost', { via, speed: SPEED });
  const curve = new THREE.QuadraticBezierCurve3(from, via, to);
  trailIceRibbon(frost, { curve, side, flight, isBright: isSingle || isFinisher });
  traceFrostArrow(frost, accent, { curve, side, flight, isBarrage: !isSingle, finisher: isFinisher });
  frost._run(null, flight, progress => {
    if (progress === 1) onImpact();
  });
}

// Left and right in turn, at three heights.
function bendHailArrow(via, side, { distance, hailIndex, isFinisher }) {
  const bend = Math.min(1, distance / FULL_BEND_FROM);
  const swing = isFinisher ? 0.45 : 1.65;
  const rise = isFinisher ? 3.6 : 1.1 + (hailIndex % 3) * 0.55;
  via.addScaledVector(side, (hailIndex % 2 ? -1 : 1) * bend * swing);
  via.y += bend * rise;
}
