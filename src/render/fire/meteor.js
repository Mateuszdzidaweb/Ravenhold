// Meteor Arrow: a burning circle marks the spot, then a flaming rock comes down on it.
import * as THREE from 'three';
import { fallingCinders } from '../flame-path.js';
import { randomBetween } from '../random.js';
import { createBurningRockMaterial, ROCK } from './burning-rock.js';
import { lightUp } from './embers.js';
import { createSigil } from './sigil.js';

const TAIL_FLAMES = 3; // a frame
const TAIL_LENGTH = 0.18; // of the whole fall
const SMOKE = [0.12, 0.1, 0.09, 0.5];
const SMOKE_END = [0.3, 0.3, 0.3, 0];

// It lands after `fallTime` seconds. `style`: flameStyle's (flame-path.js).
export function dropBurningMeteor(fire, target, { fallTime, radius, style }) {
  markTarget(fire, target, radius, fallTime);
  const material = createBurningRockMaterial(0xff5a10, 1.6);
  const rock = new THREE.Mesh(ROCK, material);
  rock.scale.setScalar(1.1);
  const from = new THREE.Vector3(target.x - 5, 16, target.z + 3.5);
  const to = new THREE.Vector3(target.x, 0.6, target.z);
  const fall = to.clone().sub(from);
  const step = progress => {
    rock.position.lerpVectors(from, to, progress * progress);
    rock.rotation.x += 0.25;
    rock.rotation.z += 0.15;
    fallingCinders(fire, style, rock.position, progress);
    burnFallingRock(fire, rock.position, fall);
  };
  fire._run(rock, fallTime, step, [material]);
}

function markTarget(fire, { x, z }, radius, seconds) {
  const sigil = createSigil(fire.uTime, 0);
  const { material } = sigil;
  sigil.position.set(x, 0.045, z);
  const step = progress => {
    sigil.scale.setScalar(2 * radius * (0.4 + 0.6 * progress));
    sigil.rotation.y = progress * 2;
    material.uniforms.uOpacity.value = 0.5 + 0.5 * progress;
  };
  fire._run(sigil, seconds, step, [material]);
}

// The burning shell, its tail back along the way it came, and smoke.
function burnFallingRock(fire, place, fall) {
  const { x, y, z } = place;
  fire.flame(x, y - 0.6, z, 1.3, 1.6, 0.14, 0, 1, 0, 0.8);
  for (let count = 0; count < TAIL_FLAMES; count++) {
    const share = randomBetween(0.2, 1);
    const back = share * TAIL_LENGTH;
    const size = 1.2 - share;
    fire.flame(
      x - fall.x * back,
      y - fall.y * back - 0.5,
      z - fall.z * back,
      0.8 * size,
      1.1 * size,
      0.28,
      0,
      0.5,
      0,
      0.3,
    );
  }
  fire.fx.norm.spawn(x, y, z, 0, 0.3, 0, randomBetween(1, 1.6), 0.45, 1.3, SMOKE, SMOKE_END);
  lightUp(fire.fx, place, 22);
}
