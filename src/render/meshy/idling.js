// Standing about: now and then he breathes and looks round. And he drops what he was doing as he walks off, or his legs
// would stand still under him.
import { FIDGETS } from './everyday-moves.js';

const SHORTEST_WAIT = 9; // seconds out of a fight before a fidget
const LONGEST_WAIT = 16;
const WALK_OFF_SPEED = 0.8; // metres a second
const WALK_OFF_FADE = 0.15; // seconds
const SETTLE_SECONDS = 0.1; // how long a move runs before walking on ends it
const ROLL_SECONDS = 0.3; // before running on may cut the rise that follows it
const ROLL_FADE = 0.1;

const nextWait = () => SHORTEST_WAIT + Math.random() * (LONGEST_WAIT - SHORTEST_WAIT);

export function createIdling({ state, gait, sequence, start }) {
  let standingSeconds = 0;
  let wait = nextWait();

  function dropAsHeWalksOff() {
    const { move } = sequence;
    if (!move?.isCasual || sequence.isUpperBody || gait.speed <= WALK_OFF_SPEED) return;
    if (sequence.age > (move.settleSeconds ?? SETTLE_SECONDS)) sequence.end(WALK_OFF_FADE);
  }

  function isStandingAbout() {
    return !sequence.move && !state.dead && gait.name === 'idle' && state.combat <= 0 && !state.sit;
  }

  function update(seconds) {
    dropAsHeWalksOff();
    if (!isStandingAbout()) {
      standingSeconds = 0;
      return;
    }
    standingSeconds += seconds;
    if (standingSeconds <= wait) return;
    standingSeconds = 0;
    wait = nextWait();
    start(Math.random() < 0.5 ? FIDGETS.short : FIDGETS.long);
  }

  // The server says he is running again: the rise after a roll is dropped at once.
  function cutRoll() {
    if (sequence.move?.kind === 'roll' && sequence.age > ROLL_SECONDS) sequence.end(ROLL_FADE);
  }

  return { update, cutRoll };
}
