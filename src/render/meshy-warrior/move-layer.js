// The layer his moves play on, over the loop beneath. three.js averages clips by weight, and a move needs a heavy one
// to override the loop. Fading that weight straight down made the whole change land in the last frame or two, so it is
// the share of his pose that runs smoothly, and the weight follows from it. The pieces of a move cross within that
// share, or the guard beneath would take a part of the pose at every change of piece.
import { smooth } from '../easing.js';

const FULL_WEIGHT = 40;
const FULL_SHARE = 0.975;
const FADE_IN = 0.15; // seconds, from the loop
const FADE_ON = 0.1; // from another move

export function createMoveLayer() {
  let current = null;
  let previous = null; // the piece going out
  let crossed = 1; // 0 to 1, from the previous piece to the current one
  let crossSeconds = 0;
  const share = { now: 0, from: 0, to: 0, elapsed: 0, seconds: 1 };

  function fadeTo(to, seconds) {
    Object.assign(share, { from: share.now, to, elapsed: 0, seconds });
  }

  // `next`: the `share` of his pose the move takes, the `crossSeconds` from piece to piece, and `outgoingSeconds`, how
  // long the piece going out was to last.
  function start(action, next) {
    if (current && current !== action) {
      if (previous !== action) previous?.stop();
      previous = current;
      playOn(previous, next.outgoingSeconds);
    } else if (previous === action) {
      previous = null;
    }
    current = action;
    crossed = previous ? 0 : 1;
    crossSeconds = next.crossSeconds;
    fadeTo(next.share, share.now > 0.5 ? FADE_ON : FADE_IN);
    update(0);
  }

  // `pieceSeconds`: how long the piece was to last.
  function end(pieceSeconds, seconds) {
    playOn(current, pieceSeconds);
    fadeTo(0, seconds);
  }

  function update(seconds) {
    if (!current) return;
    share.elapsed += seconds;
    const faded = Math.min(1, share.elapsed / share.seconds);
    share.now = share.from + (share.to - share.from) * smooth(faded);
    if (previous) cross(seconds);
    const weight = weightOf(share.now);
    const own = previous ? smooth(crossed) : 1;
    current.setEffectiveWeight(weight * own);
    previous?.setEffectiveWeight(weight * (1 - own));
    if (faded >= 1 && !share.to) clear();
  }

  function cross(seconds) {
    crossed = Math.min(1, crossed + seconds / crossSeconds);
    if (crossed < 1) return;
    previous.stop();
    previous = null;
  }

  function clear() {
    current.stop();
    previous?.stop();
    current = null;
    previous = null;
    share.now = 0;
  }

  return { start, end, update };
}

// While it plays its time is set each frame; going out it runs by itself.
function playOn(action, seconds) {
  action.timeScale = action.getClip().duration / seconds;
}

// against the loop's 1
const weightOf = share => (share >= FULL_SHARE ? FULL_WEIGHT : share / (1 - share));
