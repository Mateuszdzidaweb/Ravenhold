// Where a figure stands: eased from place to place between the server's updates, held still by a heavy blow, thrown
// back by a killing one, and sunk into the ground some time after it died.
import { lerp, lerpAngle } from '../easing.js';
import { isInView } from '../picture/camera.js';

const MOVE_EASING = 14; // higher keeps closer to where the server says it is
const TURN_EASING = 16;
const THROW_TIME = 0.4; // seconds
const SINKS_AFTER = 3000; // ms after death
const SINK_TIME = 850; // ms
const SINK_DEPTH = 2.5; // metres
const SHORTEST_FRAME = 1e-4; // seconds, so a speed is never a division by zero

const thrown = { x: 0, y: 0, z: 0 }; // scratch: how far a killing blow has thrown the body

let game; // src/main.js's shared state

export function initMovement(sharedState) {
  game = sharedState;
}

// Returns its speed, in metres a second. `isHeld`: a critical or killing blow just landed (src/game/events/ sets stopT,
// the seconds left); it catches up afterwards.
export function moveFigure(view, dt, isHeld) {
  const fromX = view.x;
  const fromZ = view.z;
  if (isHeld) view.stopT -= dt;
  else easeToTarget(view, dt);
  throwBack(view, isHeld ? 0 : dt);

  const sunk = sunkShare(view);
  const { root } = view.c;
  root.position.set(view.x + thrown.x, thrown.y - sunk * SINK_DEPTH, view.z + thrown.z);
  root.rotation.y = view.rot;
  root.visible = isShown(view, sunk);
  return Math.hypot(view.x - fromX, view.z - fromZ) / Math.max(dt, SHORTEST_FRAME);
}

function easeToTarget(view, dt) {
  const share = 1 - Math.exp(-MOVE_EASING * dt);
  view.x = lerp(view.x, view.tx, share);
  view.z = lerp(view.z, view.tz, share);
  view.rot = lerpAngle(view.rot, view.trot, 1 - Math.exp(-TURN_EASING * dt));
}

// Sets `thrown`. kb, from events/deaths.js: the direction (dx, dz), how far (d), how high (hop), and how much of the
// way is done (t, 0 to 1). The corpse stays where it lands; the creature is back in its place when it lives again.
function throwBack(view, dt) {
  thrown.x = 0;
  thrown.y = 0;
  thrown.z = 0;
  if (!view.kb) return;
  if (view.d.hp > 0) {
    view.kb = null;
    return;
  }
  const blow = view.kb;
  blow.t = Math.min(1, blow.t + dt / THROW_TIME);
  const distance = blow.d * (1 - (1 - blow.t) ** 3);
  thrown.x = blow.dx * distance;
  thrown.y = blow.hop * 4 * blow.t * (1 - blow.t);
  thrown.z = blow.dz * distance;
}

function sunkShare(view) {
  if (view.deathAt == null) return 0;
  const sinkingFor = performance.now() - view.deathAt - SINKS_AFTER;
  return Math.min(1, Math.max(0, sinkingFor / SINK_TIME));
}

// Creatures off screen are neither drawn nor animated: their models never cull themselves, and the wilds hold about 90.
function isShown(view, sunk) {
  const isBroken = view.gone && view.d.hp <= 0; // shattered: there is no body left
  if (view.zone !== game.myZone || sunk >= 1 || isBroken) return false;
  return view.d.k === 'player' || isInView(view.x, view.z);
}
