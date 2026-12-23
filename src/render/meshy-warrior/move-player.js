// Plays the warrior's moves: which piece he is in, how far through it, and when its blow lands.
import * as THREE from 'three';
import { createSequence } from '../meshy/sequence.js';
import { createMoveLayer } from './move-layer.js';
import { paceOf } from './pace.js';

const CROSS_SECONDS = 0.1; // from one piece to the next
const EARTH_CROSS_SECONDS = 0.065;
const SHORTEST_FADE = 0.28;

// `onPiece` is called as a piece begins and `onBlow` as its blow lands, both with the sequence (meshy/sequence.js).
export function createMovePlayer(mixer, cutClip, { onPiece, onBlow }) {
  const layer = createMoveLayer();
  let action = null;
  let clipSeconds = 0;
  let toClipShare = null; // see paceOf
  let playedSeconds = 0; // of the piece; behind the sequence's while a blow holds the clips

  function startPiece() {
    const { move, piece, index, isUpperBody } = sequence;
    const clip = cutClip(piece, isUpperBody);
    action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = 0;
    action.play();
    clipSeconds = clip.duration;
    toClipShare = paceOf(move, index, clipSeconds);
    playedSeconds = 0;
    layer.start(action, {
      share: move.share ?? 1,
      outgoingSeconds: (move.pieces[index - 1] ?? piece).seconds,
      crossSeconds: move.rest ? EARTH_CROSS_SECONDS : CROSS_SECONDS,
    });
    onPiece(sequence);
  }

  function finishPiece() {
    if (sequence.piece.isBlow) onBlow(sequence);
  }

  function fadeOut(seconds) {
    layer.end(sequence.piece.seconds, Math.max(SHORTEST_FADE, seconds));
  }

  const sequence = createSequence({ startPiece, finishPiece, fadeOut });

  const getProgress = () => toClipShare(Math.min(1, playedSeconds / sequence.piece.seconds));

  return {
    sequence,

    // How far he is through the piece's clip, 0 to 1.
    get progress() {
      return getProgress();
    },

    // `rate`: how fast the clips run, 1 but for a blow's stop.
    pose(seconds, rate) {
      layer.update(seconds);
      if (!sequence.move) return;
      playedSeconds = sequence.move.rest ? sequence.seconds : playedSeconds + seconds * rate;
      action.time = clipSeconds * getProgress();
    },
  };
}
