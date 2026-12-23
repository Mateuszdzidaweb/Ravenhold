// The weight of his blows. As one lands the clips all but stop for a few frames; he comes forward with it and back; and
// his chest draws back as it winds up, is thrown forward through the contact and settles. A hit jolts it back.
import * as THREE from 'three';
import { smooth } from '../easing.js';
import { stopOf } from './moves.js';

const STOPPED_RATE = 0.06; // how fast the clips run while a blow holds them
const STEP_BACK_SECONDS = 0.3;
const LEAN_SECONDS = 0.07; // into the lean
const SETTLE_SECONDS = 0.33;
const BENDING_BONES = 2; // the lowest of the spine
const JOLT = 0.1; // radians
const JOLT_SHARE = 4 / 9; // it takes this much of the hit flash (hit-flash.js)

// Reused every frame.
const rotation = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const sideways = new THREE.Vector3();
const axis = new THREE.Vector3();

export function createBlowWeight({ root, body, spine }) {
  const bending = spine.slice(-BENDING_BONES).reverse();
  const lunge = { distance: 0, windUp: 0, elapsed: 0 }; // metres, seconds
  const lean = { angle: 0, elapsed: Infinity };
  let stopLeft = 0; // seconds

  function startPiece({ piece, isUpperBody }) {
    if (piece.lunge && !isUpperBody) Object.assign(lunge, { distance: piece.lunge, windUp: piece.seconds, elapsed: 0 });
  }

  function land({ move, piece, index }) {
    stopLeft = stopOf(move, piece);
    const isMidWhirl = move.kind === 'whirl' && index !== move.pieces.length - 2;
    if (isMidWhirl) return;
    lean.elapsed = 0;
    lean.angle = 0.06 + stopLeft * 0.9;
  }

  // Forward over the wind-up, held through the stop, then back. The game keeps his real place.
  function step(seconds) {
    if (!lunge.distance) return;
    lunge.elapsed += seconds;
    const sinceBlow = lunge.elapsed - lunge.windUp;
    if (sinceBlow > stopLeft + STEP_BACK_SECONDS) lunge.distance = 0;
    const back = Math.max(0, (sinceBlow - stopLeft) / STEP_BACK_SECONDS);
    const out = sinceBlow < 0 ? smooth(lunge.elapsed / lunge.windUp) : 1 - back;
    body.position.z = lunge.distance * out;
  }

  // Returns how fast the clips run this frame.
  function takeRate(seconds) {
    if (stopLeft <= 0) return 1;
    stopLeft -= seconds;
    return STOPPED_RATE;
  }

  // After the clips have set the spine. `hit`: the strength of the hit flash.
  function bend(seconds, sequence, { hit, isDead }) {
    lean.elapsed += seconds;
    if (isDead) return;
    const angle = leanAngle(sequence, hit);
    if (Math.abs(angle) > 1e-3) bendForward(angle);
  }

  // Radians forward.
  function leanAngle({ move, piece, seconds }, hit) {
    const jolt = (1 - hit) / JOLT_SHARE;
    if (jolt < 1) return -JOLT * Math.sin(Math.PI * jolt);
    const thrown = lean.angle * thrownForward(lean.elapsed);
    const isWindingUp = piece?.isBlow && move.kind !== 'whirl';
    return isWindingUp ? thrown - drawnBack(move, piece, seconds / piece.seconds) : thrown;
  }

  function bendForward(angle) {
    sideways.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(rotation));
    for (const bone of bending) {
      axis.copy(sideways).applyQuaternion(bone.parent.getWorldQuaternion(rotation).invert());
      bone.quaternion.premultiply(turn.setFromAxisAngle(axis, angle / BENDING_BONES));
    }
  }

  return { startPiece, land, step, takeRate, bend };
}

function thrownForward(elapsed) {
  if (elapsed < LEAN_SECONDS) return elapsed / LEAN_SECONDS;
  return Math.max(0, 1 - (elapsed - LEAN_SECONDS) / SETTLE_SECONDS) ** 2;
}

// `share`: how far he is into the piece.
function drawnBack(move, piece, share) {
  return (0.03 + stopOf(move, piece) * 0.3) * Math.sin(Math.PI * Math.min(1, share * 1.25));
}
