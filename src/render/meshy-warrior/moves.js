// The warrior's moves: pieces of the library's clips. A blow lands at the end of a piece marked `isBlow`: the moment
// the blade, or the maul's head, crosses in front of him or reaches the ground, measured on the model with the weapon
// in hand. That is when the server's hit lands too (`windup` in shared/skills.js; 0.25 s for plain attacks).
//
// On a blow: `stop`, how many seconds the clips are held almost still as it lands, and `lunge`, how far he comes
// forward with it, in metres (small, as his feet don't step with it). On a move: `rest`, seconds the weapon stays in
// the ground (Earthbreaker's), and `trail`, the light behind the weapon (swing-trail.js).
import { piece } from '../meshy/clips.js';
import { TWO_HAND_COMBO, TWO_HAND_SKILLS, twoHandWhirl } from '../two-hand-moves.js';

const CUT = { isBlow: true, stop: 0.06, lunge: 0.12 };
const LAST_CUT = { isBlow: true, stop: 0.09, lunge: 0.18 };
const SLAM = { isBlow: true, stop: 0.13, lunge: 0 };

const PLAIN_TRAIL = { style: null };
const FURY_TRAIL = { style: 'fury' };
const STEEL_TRAIL = { style: 'steel' };
// through the blow and just after it, not the whole swing
const MOLTEN_SLAM = { style: 'hot', isSlam: true };
const FURY_SLAM = { style: 'fury', isSlam: true };

// Two strings of three cuts for a sword, taken in turn; the second is for a sword and shield: a rising cut, a diagonal
// one down over the shield, a wide sweep.
const SWORD_STRINGS = [
  [
    [piece('slash', 0.3, 0.61, 0.25, CUT), piece('slash', 0.61, 1, 0.3)],
    [piece('slash2', 0.5, 0.79, 0.25, CUT), piece('slash2', 0.79, 1.15, 0.3)],
    [piece('combo', 1.25, 1.57, 0.25, LAST_CUT), piece('combo', 1.57, 2, 0.38)],
  ],
  [
    [piece('wcombo', 0.4, 0.69, 0.25, CUT), piece('wcombo', 0.69, 1.05, 0.32)],
    [piece('wcombo', 1.08, 1.35, 0.25, CUT), piece('wcombo', 1.35, 1.75, 0.32)],
    [piece('wcombo', 1.92, 2.27, 0.25, LAST_CUT), piece('wcombo', 2.27, 2.75, 0.4)],
  ],
];
const COMBO_BLOWS = 3;
const COMBO_BREAK = 1.4; // seconds without a swing before the combo starts over

// a fist raised and driven into the ground; the clip's long hold is skipped
const groundSlam = [
  piece('slam', 0.25, 0.45, 0.15),
  piece('slam', 1.22, 1.78, 0.3, SLAM),
  piece('slam', 1.78, 2.5, 0.5),
];
const stamp = piece('stomp', 0, 0.27, 0.3, { isBlow: true, stop: 0.08 });
const shoutOut = piece('rage', 0.87, 2.1, 0.8);
const fightingRun = piece('frunr', 0, 0.54, 0.25);

const SKILLS = {
  heavy: {
    trail: PLAIN_TRAIL,
    pieces: [
      piece('heavy', 0.75, 1.22, 0.4, { isBlow: true, stop: 0.11, lunge: 0.2 }),
      piece('heavy', 1.22, 1.7, 0.45),
    ],
  },
  // two sweeps
  cleave: {
    trail: FURY_TRAIL,
    pieces: [
      piece('combo2', 0.38, 0.72, 0.22, { isBlow: true, stop: 0.07, lunge: 0.12 }),
      piece('combo2', 0.72, 1.21, 0.36, { isBlow: true, stop: 0.05 }),
      piece('combo2', 1.21, 1.6, 0.35),
    ],
  },
  // a thrust
  execute: {
    trail: FURY_TRAIL,
    pieces: [
      piece('thrust', 0.4, 0.8, 0.4, { isBlow: true, stop: 0.14, lunge: 0.2 }),
      piece('thrust', 0.8, 1.3, 0.45),
    ],
  },
  warcry: { pieces: [piece('rage', 0.35, 0.87, 0.35, { isBlow: true, stop: 0.06 }), shoutOut] },
  berserk: {
    pieces: [
      piece('taunt', 1.3, 2.7, 0.75),
      piece('rage', 0.35, 0.87, 0.3, { isBlow: true, stop: 0.08 }),
      piece('rage', 0.87, 2.2, 0.8),
    ],
  },
  // Leap Slam. The take-off and the flight take as long as the server carries him; it doesn't lift him, the clip's own
  // jump is his height. The weapon is driven in on landing.
  leap: { isWholeBody: true, pieces: [piece('jumpatk', 1.5, 2.4, 0.55)] },
  land: {
    isWholeBody: true,
    trail: FURY_SLAM,
    pieces: [piece('jumpatk', 2.4, 2.5, 0.08, SLAM), piece('jumpatk', 2.5, 3.2, 0.5)],
  },
  slam: { isWholeBody: true, pieces: groundSlam },

  bash: {
    pieces: [
      piece('charge', 0, 0.25, 0.1),
      piece('bash', 0.55, 0.9, 0.2, { isBlow: true, stop: 0.1, lunge: 0.22 }),
      piece('bash', 0.9, 1.5, 0.4),
    ],
  },
  wall: {
    pieces: [piece('block', 0.15, 0.77, 0.3, { isBlow: true, stop: 0.05 }), piece('block', 0.77, 1.7, 0.75)],
  },
  riposte: {
    trail: STEEL_TRAIL,
    pieces: [
      piece('parry', 0, 0.4, 0.28),
      piece('slash', 0.38, 0.68, 0.18, CUT),
      piece('slash', 0.68, 1, 0.26),
    ],
  },
  // a stamp, then braced
  unbreakable: { pieces: [stamp, piece('block', 0.15, 0.77, 0.25), piece('block', 0.77, 1.8, 0.75)] },
  // shield first
  charge: { isWholeBody: true, pieces: [fightingRun, fightingRun] },
  chargeHit: {
    isWholeBody: true,
    pieces: [
      piece('bash', 0.75, 0.9, 0.06, { isBlow: true, stop: 0.12, lunge: 0.14 }),
      piece('bash', 0.9, 1.5, 0.4),
    ],
  },

  // Earthbreaker
  fault: {
    rest: 0.055,
    trail: MOLTEN_SLAM,
    pieces: [piece('hammer', 1.15, 1.74, 0.35, SLAM), piece('hammer', 1.74, 1.83, 0.3)],
  },
  tremor: { rest: 0.08, trail: MOLTEN_SLAM, pieces: groundSlam },
  rift: { rest: 0.065, trail: MOLTEN_SLAM, pieces: groundSlam },
  // the second stamp of the clip
  spires: { rest: 0.055, pieces: [piece('stomp', 0.48, 0.84, 0.4, SLAM), piece('stomp', 0.84, 1.33, 0.45)] },
  // a stamp, then the shout
  roar: {
    rest: 0.045,
    pieces: [stamp, piece('rage', 0.35, 0.87, 0.3, { isBlow: true, stop: 0.06 }), shoutOut],
  },
  // a leaping strike, as the maul forms above the spot
  titan: {
    rest: 0.095,
    trail: MOLTEN_SLAM,
    pieces: [
      piece('judge', 0.25, 1.08, 0.5, { isBlow: true, stop: 0.16, lunge: 0 }),
      piece('judge', 1.08, 1.8, 0.6),
    ],
  },
};

// Whirlwind: one of these for each of its hits, 0.25 s apart, each ending as the blade sweeps past in front; then a
// spinning jump to end it.
const SPIN = { isBlow: true, stop: 0.04, lunge: 0 };
const SPINS = [
  piece('bladespin', 0.05, 0.4, 0.25, SPIN),
  piece('bladespin', 0.4, 1.1, 0.25, SPIN),
  piece('bladespin', 1.1, 1.7, 0.25, SPIN),
];
const SPIN_JUMP = [
  piece('powerspin', 0.5, 0.93, 0.25, { isBlow: true, stop: 0.08 }),
  piece('powerspin', 0.93, 1.5, 0.35),
];
const WHIRL_HITS = 3;

// `hits`: how many times Whirlwind strikes. Returns null for a skill he has no move for.
export function skillMove(name, { hits, isTwoHanded }) {
  if (name === 'whirl') return whirl(Math.max(1, hits || WHIRL_HITS), isTwoHanded);
  const skill = SKILLS[name];
  if (!skill) return null;
  const pieces = (isTwoHanded && TWO_HAND_SKILLS[name]) || skill.pieces;
  return { ...skill, kind: name, pieces };
}

function whirl(hits, isTwoHanded) {
  const spins = Array.from({ length: hits }, (_, index) => SPINS[index % SPINS.length]);
  return {
    kind: 'whirl',
    trail: FURY_TRAIL,
    looksAway: true,
    pieces: isTwoHanded ? twoHandWhirl(hits) : [...spins, ...SPIN_JUMP],
  };
}

// Plain attacks: three blows that follow each other while he keeps swinging.
export function createCombo() {
  let blow = 0;
  let string = 0;
  let secondsSince = Infinity; // since his last swing

  function next(isTwoHanded) {
    blow = secondsSince > COMBO_BREAK ? 0 : (blow + 1) % COMBO_BLOWS;
    secondsSince = 0;
    if (blow === 0) string = 1 - string;
    const pieces = isTwoHanded ? TWO_HAND_COMBO[blow] : SWORD_STRINGS[string][blow];
    return { kind: 'swing', trail: PLAIN_TRAIL, pieces };
  }

  function update(seconds) {
    secondsSince += seconds;
  }

  return { next, update };
}

// Seconds the clips are held almost still as the piece's blow lands.
export const stopOf = (move, { stop = 0 }) => move.rest ?? stop;
