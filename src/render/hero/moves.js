// Which clip each swing, skill and other move uses, depending on the weapon.
import { moveClips } from './clips/moves.js';
import { oneHandedClips } from './clips/one-handed.js';
import { shootingClips } from './clips/shooting.js';
import { skillClips } from './clips/skills.js';
import { twoHandedClips } from './clips/two-handed.js';

const QUICK_SLAM = 0.45; // seconds: a shorter slam is the landing of a leap
const DRAWN_SHOT_TIME = 0.7;
const HEAVY_TWO_HANDED_TIME = 0.62;
const HAMMER_SWING_TIME = 0.6;

const { slam, spin, cry, leap, land, focus } = skillClips;
const { bow, bowUp, crossbow, pistol } = shootingClips;
const { overhead, sweep } = twoHandedClips;
const { slashDown, slashUp, heavy, cleave } = oneHandedClips;

// By the names the game's events use.
const MOVES = { slam, spin, cry, bow, xbow: crossbow, shot: pistol, ...moveClips };

// Each function returns { clip, seconds }, without `seconds` where the clip takes its own time, or null for none.
export function getSwing(gear, isSecondSwing) {
  if (gear.isRanged()) return { clip: bow };
  if (gear.weapon === 'hammer') return { clip: overhead, seconds: HAMMER_SWING_TIME };
  if (gear.isTwoHanded()) return { clip: isSecondSwing ? overhead : sweep };
  return { clip: isSecondSwing ? slashDown : slashUp };
}

export function getMove(name, seconds) {
  if (name === 'slam' && seconds < QUICK_SLAM) return { clip: land, seconds };
  return MOVES[name] ? { clip: MOVES[name], seconds } : null;
}

export function getSkillMove(name, gear) {
  const isTwoHanded = gear.isTwoHanded();
  switch (name) {
    case 'heavy':
      return isTwoHanded ? { clip: overhead, seconds: HEAVY_TWO_HANDED_TIME } : { clip: heavy };
    case 'cleave':
      return { clip: isTwoHanded ? sweep : cleave };
    case 'leap':
      return { clip: leap };
    case 'land':
      return { clip: land };
    case 'rain':
      return { clip: bowUp };
    case 'focus':
      return { clip: focus };
    case 'power':
      return { clip: gear.weapon === 'crossbow' ? crossbow : bow, seconds: DRAWN_SHOT_TIME };
    default:
      return null;
  }
}
