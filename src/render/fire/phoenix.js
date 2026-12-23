// Phoenix Arrow: a bird of flame, its wings beating, and the ground behind it bursting into fire.
import * as THREE from 'three';
import { plumage } from '../flame-path.js';
import { randomBetween } from '../random.js';
import { lightUp } from './embers.js';
import { burnLine } from './fire-lines.js';

const SPEED = 30; // metres a second
const TAIL_FLAMES = 3; // a frame

// `style`: flameStyle's (flame-path.js). `width`: of its wings, in metres.
export function flyPhoenix(fire, from, to, { style, width }) {
  const ahead = to.clone().sub(from).normalize();
  const side = new THREE.Vector3(-ahead.z, 0, ahead.x);
  const place = new THREE.Vector3();
  fire._run(null, from.distanceTo(to) / SPEED, progress => {
    place.lerpVectors(from, to, progress);
    fire.flame(place.x, place.y - 0.25, place.z, 0.55, 0.8, 0.16, ahead.x * 4, 0.5, ahead.z * 4, 0.9);
    plumage(fire, style, place, side, ahead, width, progress);
    for (let count = 0; count < TAIL_FLAMES; count++) {
      addTailFlame(fire, place, ahead);
    }
    lightUp(fire.fx, place, 26);
  });
  burnLine(fire, from, to, { isBig: true, speed: SPEED, density: 0.55 });
}

function addTailFlame(fire, { x, y, z }, ahead) {
  const behind = randomBetween(0.3, 1.6) * 1.4;
  fire.flame(
    x - ahead.x * behind + randomBetween(-0.15, 0.15),
    y - 0.3,
    z - ahead.z * behind + randomBetween(-0.15, 0.15),
    0.35,
    0.55,
    0.3,
    -ahead.x,
    0.6,
    -ahead.z,
    0.2,
  );
}
