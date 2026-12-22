// The camera: it follows your hero, eased, from the direction and distance the mouse has set
// (src/game/input/camera-control.js), and is shaken by heavy blows. Also what it can see, and where a spot in the world
// is on the screen.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { enteringWorld } from '../../ui/journey.js';
import { uiHeight, uiWidth } from '../../ui/ui-scale.js';
import { damp, lerp } from '../easing.js';

const VIEW = THEME.camera; // yaw and pitch, in radians, are changed by setCameraView; the minimap turns by yaw
export const HAS_PERSPECTIVE = VIEW.type === 'persp';
const FLAT_DISTANCE = 90; // metres; without perspective it changes nothing you see
const ZOOM_SPEED = 8;
const FOLLOW_SPEED = 6;
const JUMP_DISTANCE = 20; // metres: farther than this it goes straight there
const LOOK_HEIGHT = HAS_PERSPECTIVE ? 0.6 : 0; // metres above the ground
const SHAKE_SIZE = HAS_PERSPECTIVE ? 0.6 : 1.2;
const KICK_FADE = 5; // a second
const KICK_SHARE = 0.07; // of the distance, thrown in
const KICK_DROP = 0.35; // metres
// Room round a body, in metres, so the shadow of one just off screen still shows.
const BODY_MARGIN = 6;

export const camera = HAS_PERSPECTIVE
  ? new THREE.PerspectiveCamera(VIEW.fov, windowShape(), 1, 300)
  : new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
export const cameraTarget = new THREE.Vector3(2, 0, 4); // the spot on the ground it follows
export const cameraDirection = new THREE.Vector3(); // from there to the camera
// Heavy blows. shake: seconds of it left; kick: how hard the camera is thrown towards the ground, 0 to 1.
export const jolt = { shake: 0, kick: 0 };
// What the camera sees, and the space to test against it for a body: for the crowds that test each of their own.
export const viewFrustum = new THREE.Frustum();
export const bodySphere = new THREE.Sphere(new THREE.Vector3(), BODY_MARGIN);

const viewMatrix = new THREE.Matrix4(); // scratch, as are the next two
const shakeOffset = new THREE.Vector3();
const screenPoint = new THREE.Vector3();
let zoom = 1;

pointCamera();

export function setCameraView(yaw, pitch) {
  if (yaw === VIEW.yaw && pitch === VIEW.pitch) return;
  VIEW.yaw = yaw;
  VIEW.pitch = pitch;
  pointCamera();
}

// Every frame. `hero`: your own figure, once you are in the world.
export function updateCamera(dt, hero, wantedZoom) {
  zoom = damp(zoom, wantedZoom, ZOOM_SPEED, dt);
  fitLens();
  if (hero) follow(hero, dt);
  jolt.shake = Math.max(0, jolt.shake - dt);
  jolt.kick = Math.max(0, jolt.kick - dt * KICK_FADE);
  placeCamera();
  camera.updateMatrixWorld();
  viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  viewFrustum.setFromProjectionMatrix(viewMatrix);
}

// Is a body standing here on screen, or nearly? `height`: of its middle, in metres.
export function isInView(x, z, height = 1) {
  bodySphere.center.set(x, height, z);
  return viewFrustum.intersectsSphere(bodySphere);
}

// Where a label for this spot in the world goes, in the interface's pixels: [left, top, depth].
export function toScreen(point) {
  screenPoint.copy(point).project(camera);
  return [(screenPoint.x * 0.5 + 0.5) * uiWidth(), (-screenPoint.y * 0.5 + 0.5) * uiHeight(), screenPoint.z];
}

// How many pixels tall a metre is drawn; with perspective, a metre that is one metre away.
export function pixelsPerMetre(pixelRatio) {
  const pictureHeight = pixelRatio * innerHeight;
  if (!HAS_PERSPECTIVE) return pictureHeight / (camera.top - camera.bottom);
  return pictureHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}

function windowShape() {
  return innerWidth / innerHeight;
}

function pointCamera() {
  const { yaw, pitch } = VIEW;
  cameraDirection
    .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .normalize();
}

function fitLens() {
  if (HAS_PERSPECTIVE) {
    camera.aspect = windowShape();
  } else {
    const height = VIEW.viewH / zoom;
    const width = height * windowShape();
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
  }
  camera.updateProjectionMatrix();
}

function follow(hero, dt) {
  const isFar = Math.hypot(hero.x - cameraTarget.x, hero.z - cameraTarget.z) > JUMP_DISTANCE;
  const share = enteringWorld() || isFar ? 1 : 1 - Math.exp(-FOLLOW_SPEED * dt);
  cameraTarget.x = lerp(cameraTarget.x, hero.x, share);
  cameraTarget.z = lerp(cameraTarget.z, hero.z, share);
}

// Both jolts are squared, so they end softly.
function placeCamera() {
  const shake = jolt.shake * jolt.shake * SHAKE_SIZE;
  const kick = jolt.kick * jolt.kick;
  const distance = HAS_PERSPECTIVE ? VIEW.dist / zoom : FLAT_DISTANCE;
  shakeOffset.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake - KICK_DROP * kick, 0);
  camera.position
    .copy(cameraTarget)
    .addScaledVector(cameraDirection, distance * (1 - KICK_SHARE * kick))
    .add(shakeOffset);
  camera.lookAt(cameraTarget.x, cameraTarget.y + LOOK_HEIGHT, cameraTarget.z);
}
