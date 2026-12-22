// Moving a figure's limbs. Creatures far from the camera's focus move every other frame, with twice the step: the wilds
// show about 50 at once, and at that distance 30 poses a second look the same.
import { cameraTarget } from '../picture/camera.js';
import { pace } from '../picture/frame-pace.js';
import { isFrozenSolid } from './shells.js';

const FULL_RATE_DISTANCE = 15; // metres
const SLOWEST_WALK = 0.5; // metres a second, so the legs move as soon as the server says it walks
const DRIFT_SHARE = 0.3; // of its speed, when it slides without walking

let game; // src/main.js's shared state

export function initAnimation(sharedState) {
  game = sharedState;
}

// `dt`: 0 while a blow holds it still.
export function animate(view, dt, speed) {
  const { c: figure, d: details } = view;
  if (figure.rift) figure.setLife(details.hp / (details.mhp || 1));
  // running again after a roll: no getting up while moving
  if (details.st === 'run') figure.cutRoll?.();
  const step = stepFor(view, dt);
  if (step < 0 || !figure.root.visible || isFrozenSolid(view)) return;
  figure.update(step, walkingSpeed(details, speed), details.st === 'fight');
}

// The seconds to move on by, or -1 to leave it as it is this frame.
function stepFor(view, dt) {
  if (view.d.k === 'player' || isNearFocus(view)) {
    view.animAcc = 0;
    return dt;
  }
  view.animAcc = (view.animAcc || 0) + dt;
  // half of them on even frames, half on odd
  view.animPar ??= Math.floor(Math.random() * 2);
  if ((pace.frameNumber + view.animPar) % 2 === 1) return -1;
  const step = view.animAcc;
  view.animAcc = 0;
  return step;
}

function isNearFocus(view) {
  const { x, z } = cameraTarget;
  return (view.x - x) ** 2 + (view.z - z) ** 2 <= FULL_RATE_DISTANCE ** 2;
}

function walkingSpeed({ hp, st: state }, speed) {
  if (hp <= 0) return 0;
  return state === 'run' || state === 'walk' ? Math.max(speed, SLOWEST_WALK) : speed * DRIFT_SHARE;
}
