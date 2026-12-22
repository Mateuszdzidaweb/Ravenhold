// Turning, tilting and zooming the camera with the mouse. Hold the wheel and drag to turn it all the way round or tilt
// it; double-click the wheel for the usual view; roll it to zoom. Turning is Dark fantasy only, and only outdoors: the
// buildings and dungeons have their near walls cut away for the usual view. Your angle comes back when you step out.
import { THEME } from '../../theme.js';
import { setCameraView } from '../picture/camera.js';
import { reportControlUsed } from '../tutorial.js';

const { camera: CAMERA } = THEME;
const CAN_TURN = THEME.id === 'dark';
const WHEEL_BUTTON = 1;
const USUAL_VIEW = { yaw: CAMERA.yaw, tilt: CAMERA.pitch };
// Radians. A lower camera shows so much more of the town that a frame costs 3 ms more at 34° (0.2 ms at 41°).
const LOWEST_TILT = 0.72;
const HIGHEST_TILT = 1.3;
const TURN_SPEED = 0.006; // radians a pixel: the screen's width is about one and a half turns
const TILT_SPEED = 0.004;
const TURN_EASING = 14; // higher follows the mouse more closely
const CLOSE_ENOUGH = 1e-4; // radians
const DOUBLE_CLICK_TIME = 320; // ms
const LEARNT_AFTER = 60; // pixels of dragging that count as having learnt it, for the tutorial
const ZOOM_IN = 1.1;
const ZOOM_OUT = 0.9;

let game; // src/main.js's shared state
let wantedZoom = 1;
let drag = null; // { pointerId, x, y, yaw, tilt } where the drag began
let lastWheelPress = 0; // performance.now, in ms
let shownZone = null;
const outdoorView = { ...USUAL_VIEW };

export function initCameraControl(sharedState) {
  game = sharedState;
  game.canvas.addEventListener('wheel', zoomByWheel, { passive: true });
  if (!CAN_TURN) return;
  game.canvas.addEventListener('mousedown', stopAutoScroll);
  game.canvas.addEventListener('pointerdown', onWheelPress);
  game.canvas.addEventListener('pointermove', turnByDrag);
  game.canvas.addEventListener('pointerup', endDrag);
  game.canvas.addEventListener('pointercancel', endDrag);
}

export function getWantedZoom() {
  return wantedZoom;
}

export function setWantedZoom(zoom) {
  wantedZoom = zoom;
}

// Every frame: eases the camera towards where you dragged it, or jumps there when you change zone.
export function updateCameraTurn(dt) {
  const wanted = CAN_TURN && game.myZone === 'town' ? outdoorView : USUAL_VIEW;
  const yawLeft = wanted.yaw - CAMERA.yaw;
  const tiltLeft = wanted.tilt - CAMERA.pitch;
  const isThere = Math.abs(yawLeft) <= CLOSE_ENOUGH && Math.abs(tiltLeft) <= CLOSE_ENOUGH;
  if (game.myZone !== shownZone || isThere) {
    shownZone = game.myZone;
    setCameraView(wanted.yaw, wanted.tilt);
    return;
  }
  const share = 1 - Math.exp(-TURN_EASING * dt);
  setCameraView(CAMERA.yaw + yawLeft * share, CAMERA.pitch + tiltLeft * share);
}

function zoomByWheel(event) {
  const step = event.deltaY > 0 ? ZOOM_OUT : ZOOM_IN;
  wantedZoom = clamp(wantedZoom * step, CAMERA.zoomMin, CAMERA.zoomMax);
  reportControlUsed('zoom');
}

function stopAutoScroll(event) {
  if (event.button === WHEEL_BUTTON) event.preventDefault();
}

function onWheelPress(event) {
  if (event.button !== WHEEL_BUTTON) return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastWheelPress < DOUBLE_CLICK_TIME) {
    Object.assign(outdoorView, USUAL_VIEW);
    lastWheelPress = 0;
    return;
  }
  lastWheelPress = now;
  startDrag(event);
}

function startDrag(event) {
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ...outdoorView };
  try {
    game.canvas.setPointerCapture(event.pointerId);
  } catch {
    // The button was let go already: the drag ends at the next pointerup.
  }
  document.body.classList.add('c-turn');
}

function turnByDrag(event) {
  if (event.pointerId !== drag?.pointerId) return;
  const right = event.clientX - drag.x;
  const down = event.clientY - drag.y;
  outdoorView.yaw = drag.yaw - right * TURN_SPEED;
  outdoorView.tilt = clamp(drag.tilt + down * TILT_SPEED, LOWEST_TILT, HIGHEST_TILT);
  if (Math.hypot(right, down) > LEARNT_AFTER) reportControlUsed('turn');
}

function endDrag(event) {
  if (event.pointerId !== drag?.pointerId) return;
  drag = null;
  document.body.classList.remove('c-turn');
}

function clamp(value, lowest, highest) {
  return Math.min(highest, Math.max(lowest, value));
}
