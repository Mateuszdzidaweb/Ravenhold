// Plays the archer's moves over the loop beneath: each piece fades in as the last one fades out.
import * as THREE from 'three';
import { createSequence } from '../meshy/sequence.js';

// three.js averages overlapping clips by weight: a heavy one overrides the loop beneath on the bones it moves.
const WEIGHT = 40;
const FADE_IN = 0.1; // seconds
const FADE_BETWEEN = 0.06;
const FADE_OUT = 0.08;

// Returns the sequence that he plays (meshy/sequence.js).
export function createMovePlayer(mixer, cutClip) {
  let current = null;

  function startPiece() {
    const { piece, index, isUpperBody } = sequence;
    const clip = cutClip(piece, isUpperBody);
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = clip.duration / piece.seconds;
    action
      .setEffectiveWeight(WEIGHT)
      .fadeIn(index > 0 ? FADE_BETWEEN : FADE_IN)
      .play();
    if (current !== action) current?.fadeOut(FADE_OUT);
    current = action;
  }

  function fadeOut(seconds) {
    current.fadeOut(seconds);
    current = null;
  }

  const sequence = createSequence({ startPiece, fadeOut });
  return sequence;
}
