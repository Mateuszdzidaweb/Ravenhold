// How fast a figure must move for its walk to look right, read from the walk itself. Worked out once for each model.
import * as THREE from 'three';
import { findFeet, findHips } from './bones.js';

const TRAVELS = 0.5; // metres: a clip that moves less only shifts its weight
const SAMPLES = 60; // a second
const FEWEST_SAMPLES = 20;
const PLANTED = 0.02; // metres above the lowest the foot goes
const SLOWEST = 0.2; // metres a second: anything else is a mistake in the measuring
const FASTEST = 4;

const travelSpeeds = new WeakMap(); // model → { clip name: metres a second }
const strideSpeeds = new WeakMap(); // the same

// Some clips walk away from where they started and jump back when they begin again. Takes the way they go out of them,
// so that the figure walks on the spot.
export function keepWalksInPlace(model) {
  if (travelSpeeds.has(model)) return;
  const speeds = {};
  travelSpeeds.set(model, speeds);
  const { scene, animations } = model.gltf;
  const hips = findHips(scene);
  if (!hips) return;
  scene.updateMatrixWorld(true);
  const scale = hips.parent.getWorldScale(new THREE.Vector3()).x * model.scale;
  for (const clip of animations) {
    const track = clip.tracks.find(({ name }) => name === `${hips.name}.position`);
    const speed = track && takeOutTravel(track, scale);
    if (speed) speeds[clip.name] = speed;
  }
}

// How fast it went, in metres a second; 0 if it stayed.
function takeOutTravel({ values, times }, scale) {
  const last = times.length - 1;
  const duration = times[last] - times[0];
  if (duration <= 0) return 0;
  const alongX = values[last * 3] - values[0];
  const alongZ = values[last * 3 + 2] - values[2];
  const distance = Math.hypot(alongX, alongZ) * scale;
  if (distance < TRAVELS) return 0;
  for (let index = 0; index <= last; index++) {
    const share = (times[index] - times[0]) / duration;
    values[index * 3] -= alongX * share;
    values[index * 3 + 2] -= alongZ * share;
  }
  return distance / duration;
}

// The speed at which the feet don't slide, in metres a second, for a model of its own size; 0 if it can't be told.
export function walkSpeedOf(model, clipName) {
  return strideSpeedOf(model, clipName) || travelSpeeds.get(model)[clipName] || 0;
}

// By how fast a planted foot moves back under the body.
export function strideSpeedOf(model, clipName) {
  if (!strideSpeeds.has(model)) strideSpeeds.set(model, {});
  const speeds = strideSpeeds.get(model);
  speeds[clipName] ??= measureStride(model, clipName);
  return speeds[clipName];
}

function measureStride(model, clipName) {
  const clip = model.gltf.animations.find(({ name }) => name === clipName);
  if (!clip) return 0;
  const samples = Math.max(FEWEST_SAMPLES, Math.round(clip.duration * SAMPLES));
  const step = clip.duration / samples; // seconds
  let distance = 0;
  let time = 0;
  for (const path of traceFeet(model, clip, samples)) {
    const planted = Math.min(...path.map(({ y }) => y)) + PLANTED;
    for (let index = 1; index < path.length; index++) {
      const before = path[index - 1];
      const now = path[index];
      if (now.y >= planted || before.y >= planted) continue;
      distance += Math.hypot(now.x - before.x, now.z - before.z);
      time += step;
    }
  }
  const speed = time > 0 ? distance / time : 0;
  return speed > SLOWEST && speed < FASTEST ? speed : 0;
}

// Where each foot goes through the clip, in metres.
function traceFeet(model, clip, samples) {
  const { scene } = model.gltf;
  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(clip).play();
  const feet = findFeet(scene);
  const paths = feet.map(() => []);
  for (let index = 0; index <= samples; index++) {
    mixer.setTime((index * clip.duration) / samples);
    scene.updateMatrixWorld(true);
    feet.forEach((foot, side) => {
      paths[side].push(foot.getWorldPosition(new THREE.Vector3()).multiplyScalar(model.scale));
    });
  }
  // back as it was: every figure is copied from it
  action.stop();
  mixer.uncacheRoot(scene);
  scene.updateMatrixWorld(true);
  return paths;
}
