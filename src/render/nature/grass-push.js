// Grass, bushes and ferns leaning away from whoever walks through them (Dark fantasy).
import * as THREE from 'three';

const STEPS = 5; // the hero's last steps, still springing back up
const STEP_LENGTH = 0.35; // metres
const STEP_TIME = 0.09; // seconds
const STEP_LIFE = 1.8; // seconds
const OTHER_WALKERS = 2;
const OTHER_PUSH = 0.8;
const PUSHERS = 1 + STEPS + OTHER_WALKERS;
const FAR_AWAY = -9999;

// Each: x, nothing, z and how hard it pushes. The hero, then their steps, then the others.
const pushers = Array.from({ length: PUSHERS }, () => new THREE.Vector4(0, 0, FAR_AWAY, 0));
const steps = []; // { x, z, age }, the newest first
let untilNextStep = 0; // seconds

// A uniform.
export const GRASS_PUSH = { value: pushers };

// For a vertex shader whose `uPush` is GRASS_PUSH. pushAt gives which way a plant is pushed (x, y: along the ground, 1
// at most) and how hard it is pressed down (z). `near`, `far`: metres within which the push is full, and gone.
export const PUSH_GLSL = `
uniform vec4 uPush[${PUSHERS}];
vec3 pushAt(vec2 place, float near, float far) {
  vec2 push = vec2(0.0);
  float press = 0.0;
  for (int i = 0; i < ${PUSHERS}; i++) {
    vec2 away = place - uPush[i].xz;
    float distance = length(away) + 1e-4;
    float strength = uPush[i].w * (1.0 - smoothstep(near, far, distance));
    push += away / distance * strength;
    press = max(press, strength);
  }
  // the hero and their last steps overlap: never more than one push
  return vec3(push / max(1.0, length(push)), press);
}`;

// Called each frame. `hero`: null while they are not in the grass. `others`: the nearest walkers, or null.
export function pushGrass(dt, hero, others) {
  ageSteps(dt);
  if (hero) takeStep(hero);
  forgetOldSteps();
  setPusher(0, hero, 1);
  for (let index = 0; index < STEPS; index++) {
    const step = steps[index];
    setPusher(1 + index, step, step ? springBack(step.age) : 0);
  }
  for (let index = 0; index < OTHER_WALKERS; index++) {
    setPusher(1 + STEPS + index, others[index], OTHER_PUSH);
  }
}

function ageSteps(dt) {
  untilNextStep -= dt;
  for (const step of steps) step.age += dt;
}

function takeStep({ x, z }) {
  const last = steps[0];
  const hasMoved = !last || Math.hypot(last.x - x, last.z - z) > STEP_LENGTH;
  if (untilNextStep > 0 || !hasMoved) return;
  steps.unshift({ x, z, age: 0 });
  untilNextStep = STEP_TIME;
}

function forgetOldSteps() {
  while (steps.length > STEPS || steps.at(-1)?.age > STEP_LIFE) steps.pop();
}

function setPusher(index, place, strength) {
  if (place) pushers[index].set(place.x, 0, place.z, strength);
  else pushers[index].w = 0;
}

// Back up, a little too far, and still again.
function springBack(age) {
  const time = age + 0.12;
  return Math.max(-0.12, Math.exp(-2.3 * time) * Math.cos(4.2 * time));
}
