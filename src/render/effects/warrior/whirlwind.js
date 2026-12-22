// Whirlwind: three blades of light spinning round the warrior at chest height, a haze on the ground under him, sparks
// flung off the rim and dust at his feet.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { toParticleColor } from '../particles.js';
import { addFootDust } from '../small-bursts.js';
import { createLightMesh, LIGHT_SHAPES } from './light-mesh.js';

const FULL_TURN = 6.28; // radians
const BLADE_ANGLES = [0, 2.094, 4.189]; // radians
const BLADE_OPACITY = 0.85;
const HAZE_OPACITY = 0.07;
const SPIN_SPEED = 22; // radians a second
const APPEAR_TIME = 0.1; // seconds
const FADE_START = 0.75; // the part of its time after which it fades

// `place` is the figure's own position, read every frame, so that the blades ride along with him.
export function spinWhirlwind(fx, place, { radius, color, duration }) {
  const group = new THREE.Group();
  const blades = BLADE_ANGLES.map(angle => createBlade(angle, radius, color));
  const haze = createLightMesh(LIGHT_SHAPES.disc, { color, brightness: 0.7, opacity: HAZE_OPACITY });
  haze.position.y = 0.07;
  haze.scale.setScalar(radius * 0.95);
  group.add(...blades, haze);
  fx.scene.add(group);
  const tint = new THREE.Color(color);
  fx.transients.push({
    obj: group,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      group.position.set(place.x, 0, place.z);
      group.rotation.y = -progress * duration * SPIN_SPEED;
      const strength = strengthAt(progress, duration);
      for (const blade of blades) blade.material.opacity = BLADE_OPACITY * strength;
      haze.material.opacity = HAZE_OPACITY * strength;
      if (Math.random() < 0.7) addRimSpark(fx, place, { radius, spin: -group.rotation.y, tint });
      if (Math.random() < 0.5) addFootDust(fx, place);
    },
  });
}

function createBlade(angle, radius, color) {
  const blade = createLightMesh(LIGHT_SHAPES.blade, { color, brightness: 1.3, opacity: BLADE_OPACITY });
  blade.position.y = 1;
  blade.scale.setScalar(radius);
  blade.rotation.y = angle;
  return blade;
}

function strengthAt(progress, duration) {
  const appeared = Math.min(1, (progress * duration) / APPEAR_TIME);
  const faded = Math.max(0, (progress - FADE_START) / (1 - FADE_START));
  return appeared * (1 - faded);
}

function addRimSpark(fx, { x, z }, { radius, spin, tint }) {
  const angle = spin + randomBetween(0, FULL_TURN);
  fx.add.spawn(
    x + Math.sin(angle) * radius,
    1 + randomBetween(-0.3, 0.3),
    z + Math.cos(angle) * radius,
    Math.cos(angle) * 3,
    randomBetween(0, 1.5),
    -Math.sin(angle) * 3,
    randomBetween(0.2, 0.4),
    0.08,
    0.02,
    [tint.r * 1.3, tint.g * 1.3, tint.b, 1],
    toParticleColor(tint, 0),
    4,
    1,
  );
}
