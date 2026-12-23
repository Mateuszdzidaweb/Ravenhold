// What both figures do outside a fight, and the dodge roll.
import { piece } from './clips.js';

const ROLL_SECONDS = 0.42;
const ROLL_MARGIN = 1.12; // the figure on screen gets there a little after the server's

const casual = (kind, pieces, more) => ({ kind, pieces, isEveryday: true, isCasual: true, ...more });

const MOMENTS = {
  // The server stops him as he takes the item, so it is the whole body, with time to come to a halt before a step cuts
  // it short (`settleSeconds`).
  pickup: casual('pickup', [piece('pickup', 0.5, 2.6, 1.15)], { isWholeBody: true, settleSeconds: 0.45 }),
  cheer: casual('cheer', [piece('cheer', 0, 1.5, 1.5)]),
  talk: casual('talk', [piece('talk', 0.2, 2.8, 2.6)]),
};

// Breathing and looking round.
export const FIDGETS = {
  long: casual('fidget', [piece('fidget', 0, 5.5, 5.5)]),
  short: casual('fidget', [piece('fidget2', 0, 4.5, 4.5)]),
};

// A flinch. `share`: how much of his pose it takes, for figures that blend by share.
export const FLINCH = { kind: 'hit', share: 0.45, pieces: [piece('hit', 0, 1.25, 0.6)] };

// `seconds`: how long the game takes to roll him. Returns null for a move there is none of.
export function everydayMove(name, seconds) {
  if (name === 'roll') return rollMove(seconds || ROLL_SECONDS);
  return MOMENTS[name] ?? null;
}

// From the dive (what comes before is a run-up, which looked like gliding) to the bottom of the roll, as long as the
// roll's own movement; then up to one knee, which is cut short if he runs off.
const rollMove = seconds => ({
  kind: 'roll',
  isWholeBody: true,
  isEveryday: true,
  pieces: [piece('roll', 0.45, 1.05, seconds * ROLL_MARGIN), piece('roll', 1.05, 1.5, 0.26)],
});
