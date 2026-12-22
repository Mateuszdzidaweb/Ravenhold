// The sun (the moon at night): where it stands, and its shadows. They cover only the ground the camera shows, so few
// objects are drawn into them and they stay sharp.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { lerp } from '../easing.js';
import { camera, cameraTarget } from './camera.js';
import { daylight, HAS_DAY_CYCLE } from './day-cycle.js';
import { getDungeon } from '../places/where.js';

const SUNRISE = 5; // o'clock
const DAY_LENGTH = 15; // hours, until it sets
const PATH_WIDTH = 1.7; // radians from east to west
const NOON = new THREE.Vector3(...THEME.sunDir);
const MOON = new THREE.Vector3(...(THEME.id === 'classic' ? [26, 50, -18] : [24, 40, 14]));
// The glacier's: low and on the far side, so the shadows stretch towards the camera instead of hiding behind what
// casts them.
const GLACIER_SUN = new THREE.Vector3(-36, 23, -5);

const MARGIN = 3; // metres round what the camera shows
const STEP = 2; // metres: the box grows in whole steps, as changing it makes the edges of shadows crawl
const LARGEST = 40; // metres from the middle to a side
const GRID = 2048; // the shadow map's pixels across, for moving it by whole ones
const SCREEN_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const CASTER_HEIGHTS = [0, 5]; // metres: the ground, and the tops of what stands on it
const ORIGIN = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export const sun = new THREE.DirectionalLight(THEME.day.sun, THEME.day.sunI);

const direction = new THREE.Vector3(); // from the ground to the sun
// The sun's own axes: across and up its view.
const across = new THREE.Vector3();
const upward = new THREE.Vector3();
const forward = new THREE.Vector3();
const axes = new THREE.Matrix4();
const near = new THREE.Vector3(); // scratch: where a corner of the screen starts and ends
const far = new THREE.Vector3();
const shown = { left: 0, right: 0, bottom: 0, top: 0 }; // scratch: what the camera shows, along the sun's axes

let game; // src/main.js's shared state

export function initSun(sharedState, shadowSize) {
  game = sharedState;
  const { shadow } = sun;
  sun.castShadow = true;
  shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });
  shadow.bias = -0.0003;
  shadow.normalBias = 0.04;
  shadow.radius = THEME.shadowRadius;
  game.scene.add(sun, sun.target);
}

export function setShadowSize(size) {
  const { shadow } = sun;
  if (shadow.mapSize.x === size) return;
  shadow.mapSize.set(size, size);
  shadow.map?.dispose();
  shadow.map = null;
  game.renderer.shadowMap.needsUpdate = true;
}

// Every frame, once the camera has moved.
export function updateSun() {
  pointSun();
  axes.lookAt(direction, ORIGIN, UP).extractBasis(across, upward, forward);
  measureShown();
  fitShadowBox();
  followCamera();
}

function pointSun() {
  if (getDungeon(game.myZone)?.theme === 'ice') direction.copy(GLACIER_SUN);
  else pointByDaylight();
}

function pointByDaylight() {
  direction.copy(NOON);
  if (HAS_DAY_CYCLE) moveAlongPath(daylight.hour);
  direction.lerp(MOON, daylight.night);
}

// It rises in the east, is highest at noon and sets in the west.
function moveAlongPath(hour) {
  const progress = THREE.MathUtils.clamp((hour - SUNRISE) / DAY_LENGTH, 0, 1);
  const turn = (progress - 0.5) * PATH_WIDTH;
  const height = 0.5 + 0.65 * Math.sin(Math.PI * progress);
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  direction.set(NOON.x * cosine - NOON.z * sine, NOON.y * height, NOON.x * sine + NOON.z * cosine);
}

// Shadows fall along the light, so along the sun's own axes whatever casts one is at the spot it shades: it is enough
// to cover the ground on screen, and what stands on it.
function measureShown() {
  shown.left = Infinity;
  shown.right = -Infinity;
  shown.bottom = Infinity;
  shown.top = -Infinity;
  for (const [x, y] of SCREEN_CORNERS) {
    near.set(x, y, -1).unproject(camera);
    far.set(x, y, 1).unproject(camera);
    for (const height of CASTER_HEIGHTS) {
      includeCorner(height);
    }
  }
}

// Where the line from `near` to `far` is this high.
function includeCorner(height) {
  const drop = near.y - far.y;
  const share = drop > 1e-4 ? Math.min(1, Math.max(0, (near.y - height) / drop)) : 1;
  const x = lerp(near.x, far.x, share) - cameraTarget.x;
  const y = lerp(near.y, far.y, share);
  const z = lerp(near.z, far.z, share) - cameraTarget.z;
  const right = x * across.x + y * across.y + z * across.z;
  const up = x * upward.x + y * upward.y + z * upward.z;
  shown.left = Math.min(shown.left, right);
  shown.right = Math.max(shown.right, right);
  shown.bottom = Math.min(shown.bottom, up);
  shown.top = Math.max(shown.top, up);
}

function fitShadowBox() {
  const box = sun.shadow.camera;
  const left = clampSide(Math.floor((shown.left - MARGIN) / STEP) * STEP);
  const right = clampSide(Math.ceil((shown.right + MARGIN) / STEP) * STEP);
  const bottom = clampSide(Math.floor((shown.bottom - MARGIN) / STEP) * STEP);
  const top = clampSide(Math.ceil((shown.top + MARGIN) / STEP) * STEP);
  if (box.left === left && box.right === right && box.bottom === bottom && box.top === top) return;
  Object.assign(box, { left, right, bottom, top });
  box.updateProjectionMatrix();
}

function clampSide(side) {
  return Math.max(-LARGEST, Math.min(LARGEST, side));
}

// By whole pixels of the shadow map, so the edges of shadows stay still while the hero walks.
function followCamera() {
  const { left, right, bottom, top } = sun.shadow.camera;
  const { x, z } = cameraTarget;
  sun.target.position
    .set(x, 0, z)
    .addScaledVector(across, toWholePixel(x * across.x + z * across.z, (right - left) / GRID))
    .addScaledVector(upward, toWholePixel(x * upward.x + z * upward.z, (top - bottom) / GRID));
  sun.position.copy(sun.target.position).add(direction);
}

// How far the nearest whole pixel is.
function toWholePixel(place, pixel) {
  return Math.round(place / pixel) * pixel - place;
}
