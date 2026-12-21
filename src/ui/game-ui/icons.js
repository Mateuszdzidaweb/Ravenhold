// The interface's icons: drawn ones as inline SVG, and the painted ones for potions, skills and the bottom bar.
import { ACTIVE } from '../../../shared/skills.js';
import { isDark } from './theme.js';

export const BOOK_COLOR = '#ffcf7a'; // a skill book's name

const ICON = {
  sword1:
    '<path d="M12 40 L34 14 L38 10 L36 16 L14 42Z" fill="#cfd4da" stroke="#222"/><path d="M10 34 L18 42" stroke="#b08a3a" stroke-width="4"/><path d="M8 44 L13 39" stroke="#5a3a22" stroke-width="5"/>',
  sword2:
    '<path d="M10 42 L36 10 L41 6 L39 12 L13 44Z" fill="#cfd4da" stroke="#222"/><path d="M6 32 L20 46" stroke="#b08a3a" stroke-width="5"/><path d="M4 47 L11 40" stroke="#5a3a22" stroke-width="6"/>',
  hammer:
    '<path d="M10 42 L30 20" stroke="#6a4a2a" stroke-width="5"/><rect x="24" y="6" width="18" height="16" rx="2" transform="rotate(45 33 14)" fill="#5a5c60" stroke="#222"/>',
  bow: '<path d="M14 6 Q40 24 14 42" fill="none" stroke="#8a5a2a" stroke-width="4"/><path d="M14 6 L14 42" stroke="#ddd" stroke-width="1"/><path d="M8 24 L40 24" stroke="#c9b18a" stroke-width="2"/><path d="M40 24 L34 20 L34 28Z" fill="#999"/>',
  crossbow:
    '<rect x="21" y="10" width="6" height="32" fill="#6a4a2a"/><path d="M6 16 Q24 6 42 16" fill="none" stroke="#555" stroke-width="4"/><path d="M6 16 L24 22 L42 16" stroke="#ddd" stroke-width="1" fill="none"/>',
  shield:
    '<path d="M24 5 L41 11 Q41 32 24 44 Q7 32 7 11Z" fill="#6a3a24" stroke="#aab" stroke-width="3"/><path d="M24 12 L24 36 M14 20 L34 20" stroke="#c9a24a" stroke-width="3"/>',
  body: '<path d="M14 8 L20 6 Q24 12 28 6 L34 8 L42 16 L36 22 L34 42 L14 42 L12 22 L6 16Z" fill="#6a6058" stroke="#222"/><path d="M14 26 L34 26" stroke="#3a3430" stroke-width="3"/>',
  helmet:
    '<path d="M10 30 Q10 8 24 8 Q38 8 38 30 L32 30 L32 40 L16 40 L16 30Z" fill="#7a7e84" stroke="#222"/><path d="M24 14 L24 34" stroke="#3a3c40" stroke-width="3"/>',
  boots:
    '<path d="M14 6 L26 6 L26 30 L40 34 L40 42 L12 42Z" fill="#4a3424" stroke="#222"/><path d="M14 18 L26 18" stroke="#2a1a10" stroke-width="3"/>',
  legs: '<path d="M12 6 L36 6 L38 43 L27 43 L24 20 L21 43 L10 43Z" fill="#4a3424" stroke="#222"/><path d="M12 11 L36 11 M24 11 L24 20" stroke="#2a1a10" stroke-width="2.5"/>',
  gloves:
    '<path d="M14 42 L14 20 Q14 14 18 14 L18 10 Q20 6 23 10 L24 8 Q27 5 29 9 L30 9 Q33 7 34 12 L34 22 L38 18 Q42 20 38 26 L32 42Z" fill="#5a4030" stroke="#222"/>',
  belt: '<path d="M4 20 Q24 15 44 20 L44 30 Q24 25 4 30Z" fill="#5a3a22" stroke="#1a0e06" stroke-width="1.5"/><path d="M6 23 Q24 18.5 42 23" fill="none" stroke="#8a6040" stroke-dasharray="2 2"/><rect x="17" y="15" width="14" height="16" rx="2" fill="none" stroke="#c9a24a" stroke-width="3"/><path d="M24 17 V29" stroke="#e8cf80" stroke-width="2"/><rect x="34" y="26" width="7" height="12" rx="1.5" fill="#4a2e1a" stroke="#1a0e06"/>',
  amulet:
    '<path d="M10 6 Q24 30 38 6" fill="none" stroke="#c9a24a" stroke-width="2"/><path d="M24 26 L32 34 L24 44 L16 34Z" fill="#b8323a" stroke="#f0d080" stroke-width="2"/>',
  ring: '<ellipse cx="24" cy="30" rx="15" ry="10" fill="none" stroke="#c9a24a" stroke-width="4"/><ellipse cx="24" cy="30" rx="15" ry="10" fill="none" stroke="#f0d080" stroke-width="1" stroke-dasharray="10 40"/><path d="M18 18 L24 12 L30 18 L24 24Z" fill="#b8323a" stroke="#f0d080" stroke-width="1.5"/>',
  hp_potion:
    '<g transform="translate(24 28) scale(.78) translate(-24 -26)"><path d="M20 6 H28 V14 Q38 19 38 29 Q38 42 24 42 Q10 42 10 29 Q10 19 20 14Z" fill="#5a0a0a" stroke="#222"/><path d="M13 29 Q24 25 35 29 Q35 39 24 39 Q13 39 13 29Z" fill="#e0302a"/><rect x="20" y="3" width="8" height="5" rx="1" fill="#7a5230"/></g>',
  hp_potion2:
    '<path d="M19 6 H29 V12 Q36 13 36 20 V38 Q36 44 30 44 H18 Q12 44 12 38 V20 Q12 13 19 12Z" fill="#5a0a0a" stroke="#222"/><path d="M14 25 H34 V38 Q34 42 30 42 H18 Q14 42 14 38Z" fill="#e0302a"/><rect x="18.5" y="2" width="11" height="6" rx="1.5" fill="#7a5230"/><path d="M16 17 V36" stroke="#fff6" stroke-width="2"/>',
  hp_potion3:
    '<path d="M18 7 H30 V12 Q45 18 45 31 Q45 47 24 47 Q3 47 3 31 Q3 18 18 12Z" fill="#5a0a0a" stroke="#222"/><path d="M6 30 Q24 24 42 30 Q42 44 24 44 Q6 44 6 30Z" fill="#e0302a"/><rect x="17" y="2" width="14" height="7" rx="2" fill="#7a5230"/><rect x="17" y="10" width="14" height="3" fill="#c9a24a"/><path d="M10 22 Q8 30 11 37" stroke="#fff6" stroke-width="2.5" fill="none"/>',
  mp_potion:
    '<g transform="translate(24 28) scale(.78) translate(-24 -26)"><path d="M20 6 H28 V14 Q38 19 38 29 Q38 42 24 42 Q10 42 10 29 Q10 19 20 14Z" fill="#0a1a4a" stroke="#222"/><path d="M13 29 Q24 25 35 29 Q35 39 24 39 Q13 39 13 29Z" fill="#3a6aff"/><rect x="20" y="3" width="8" height="5" rx="1" fill="#7a5230"/></g>',
  mp_potion2:
    '<path d="M19 6 H29 V12 Q36 13 36 20 V38 Q36 44 30 44 H18 Q12 44 12 38 V20 Q12 13 19 12Z" fill="#0a1a4a" stroke="#222"/><path d="M14 25 H34 V38 Q34 42 30 42 H18 Q14 42 14 38Z" fill="#3a6aff"/><rect x="18.5" y="2" width="11" height="6" rx="1.5" fill="#7a5230"/><path d="M16 17 V36" stroke="#fff6" stroke-width="2"/>',
  mp_potion3:
    '<path d="M18 7 H30 V12 Q45 18 45 31 Q45 47 24 47 Q3 47 3 31 Q3 18 18 12Z" fill="#0a1a4a" stroke="#222"/><path d="M6 30 Q24 24 42 30 Q42 44 24 44 Q6 44 6 30Z" fill="#3a6aff"/><rect x="17" y="2" width="14" height="7" rx="2" fill="#7a5230"/><rect x="17" y="10" width="14" height="3" fill="#c9a24a"/><path d="M10 22 Q8 30 11 37" stroke="#fff6" stroke-width="2.5" fill="none"/>',
  scrap:
    '<path d="M8 32 L20 26 L30 30 L18 36Z" fill="#8a847a" stroke="#222"/><path d="M8 32 L18 36 L18 41 L8 37Z" fill="#5a554e" stroke="#222"/><path d="M18 36 L30 30 L30 35 L18 41Z" fill="#6e6860" stroke="#222"/><path d="M22 20 L34 15 L42 19 L30 24Z" fill="#a8a296" stroke="#222"/><path d="M30 24 L42 19 L42 24 L30 29Z" fill="#7a746a" stroke="#222"/><path d="M14 14 L22 10 L27 14 L20 18Z" fill="#9a948a" stroke="#222"/>',
  gstone:
    '<path d="M24 4 L38 18 L24 44 L10 18Z" fill="#c8901a" stroke="#3a2600" stroke-width="1.5"/><path d="M24 4 L30 18 L24 44 L18 18Z" fill="#f2c84a"/><path d="M10 18 H38" stroke="#7a5208" stroke-width="1.5"/><path d="M24 8 L20 17" stroke="#fff6c0" stroke-width="2"/>',
  gold: '<ellipse cx="22" cy="30" rx="12" ry="6" fill="#a8801a"/><ellipse cx="22" cy="27" rx="12" ry="6" fill="#e0b84a"/><ellipse cx="28" cy="21" rx="11" ry="5.5" fill="#f0c860" stroke="#a8801a"/>',
  // skills
  attack:
    '<path d="M8 40 L34 10 M40 40 L14 10" stroke="#ddd" stroke-width="4"/><path d="M8 32 L16 40 M40 32 L32 40" stroke="#c9a24a" stroke-width="4"/>',
  heavy:
    '<path d="M10 38 L34 12" stroke="#ddd" stroke-width="6"/><path d="M30 8 L40 4 M38 16 L46 14 M34 10 L42 8" stroke="#ffb040" stroke-width="3"/>',
  cleave:
    '<path d="M6 30 Q24 2 42 30" fill="none" stroke="#ffd8a0" stroke-width="6"/><path d="M14 40 L30 18" stroke="#ccc" stroke-width="4"/>',
  slam: '<path d="M24 4 L24 26" stroke="#7a5a3a" stroke-width="5"/><rect x="14" y="20" width="20" height="10" fill="#666"/><path d="M4 42 L14 36 L22 42 L30 34 L44 42" stroke="#ffb060" stroke-width="3" fill="none"/>',
  leap: '<path d="M6 40 Q24 -4 40 32" fill="none" stroke="#ddd" stroke-width="3" stroke-dasharray="4 3"/><path d="M34 34 L42 32 L40 42 Z" fill="#ffb060"/><path d="M30 44 L46 44" stroke="#ffb060" stroke-width="3"/>',
  warcry:
    '<circle cx="24" cy="24" r="8" fill="#b8323a"/><path d="M24 4 L24 12 M24 36 L24 44 M4 24 L12 24 M36 24 L44 24 M10 10 L15 15 M38 38 L33 33 M38 10 L33 15 M10 38 L15 33" stroke="#ff6a4a" stroke-width="3"/>',
  whirl:
    '<path d="M24 24 m-16 0 a16 16 0 1 0 32 0 a12 12 0 1 0 -24 0 a8 8 0 1 0 16 0" fill="none" stroke="#ddd" stroke-width="3"/>',
  // the warrior's tree skills
  bash: '<path d="M14 8 L32 12 V26 Q32 38 23 42 Q14 38 14 26 Z" fill="#7a8ea0" stroke="#dde" stroke-width="2"/><path d="M34 18 L44 14 M36 26 L46 26 M34 34 L44 38" stroke="#ffe08a" stroke-width="3"/>',
  wall: '<path d="M6 10 L18 13 V24 Q18 33 12 36 Q6 33 6 24 Z M18 10 L30 13 V24 Q30 33 24 36 Q18 33 18 24 Z M30 10 L42 13 V24 Q42 33 36 36 Q30 33 30 24 Z" fill="#8ab0d0" stroke="#1a2a3a" stroke-width="1.5"/><path d="M4 42 L44 42" stroke="#ccc" stroke-width="3"/>',
  riposte:
    '<path d="M8 40 L36 12" stroke="#ddd" stroke-width="5"/><path d="M40 40 L12 12" stroke="#b8c8d8" stroke-width="5"/><circle cx="24" cy="26" r="5" fill="#ffe08a"/>',
  charge:
    '<path d="M4 26 L30 26" stroke="#ddd" stroke-width="4"/><path d="M26 16 L40 26 L26 36 Z" fill="#8ab0d0"/><path d="M4 14 L14 14 M4 38 L14 38 M2 20 L10 20 M2 32 L10 32" stroke="#c8b8a0" stroke-width="2"/>',
  unbreakable:
    '<path d="M24 4 L42 10 V24 Q42 38 24 44 Q6 38 6 24 V10 Z" fill="#f0d890" stroke="#5a4010" stroke-width="2"/><path d="M24 12 V36 M14 24 H34" stroke="#5a4010" stroke-width="3"/>',
  execute:
    '<path d="M10 40 L34 8" stroke="#ddd" stroke-width="6"/><path d="M26 8 L44 8 L40 20 Z" fill="#c04040"/><path d="M8 42 L16 36" stroke="#7a5a3a" stroke-width="4"/>',
  berserk:
    '<circle cx="24" cy="24" r="9" fill="#ff3a2a"/><path d="M24 2 L27 12 L21 12 Z M24 46 L21 36 L27 36 Z M2 24 L12 21 L12 27 Z M46 24 L36 27 L36 21 Z M8 8 L16 14 L12 18 Z M40 8 L36 18 L32 14 Z M8 40 L12 30 L16 34 Z M40 40 L32 34 L36 30 Z" fill="#ffb060"/>',
  // Earthbreaker: stone and molten gold
  fault:
    '<path d="M14 4 L14 18" stroke="#7a5a3a" stroke-width="4"/><rect x="7" y="14" width="14" height="8" fill="#777"/><path d="M14 24 L18 30 L15 34 L22 38 L20 42 L30 44 L44 46" stroke="#ff9a3a" stroke-width="3" fill="none"/><path d="M18 30 L24 28 M22 38 L28 36" stroke="#c86a20" stroke-width="1.6"/>',
  tremor:
    '<path d="M24 22 L18 30 L22 34 L16 42 M24 22 L30 30 L27 35 L33 42 M24 22 L24 44" stroke="#ffa040" stroke-width="2.4" fill="none"/><path d="M6 22 Q12 18 18 22 M30 22 Q36 18 42 22 M10 14 Q24 4 38 14" stroke="#c89a4a" stroke-width="2.4" fill="none"/>',
  roar: '<path d="M14 18 Q24 8 34 18 L32 30 Q24 36 16 30 Z" fill="#8a7458" stroke="#1a140c"/><path d="M19 22 L22 24 M29 22 L26 24 M20 29 Q24 26 28 29" stroke="#ffc060" stroke-width="2"/><path d="M6 12 Q2 24 6 36 M42 12 Q46 24 42 36 M10 16 Q7 24 10 32 M38 16 Q41 24 38 32" stroke="#e0b060" stroke-width="2" fill="none"/>',
  rift: '<ellipse cx="24" cy="34" rx="18" ry="8" fill="#3a2418"/><path d="M10 34 L18 31 L24 36 L31 31 L38 34" stroke="#ffb040" stroke-width="3" fill="none"/><path d="M18 28 Q16 18 22 12 Q22 20 26 22 Q28 14 32 16 Q30 24 28 30" fill="#ff6a1a"/><path d="M22 28 Q22 22 25 20 Q26 25 26 29" fill="#ffd27a"/>',
  spires:
    '<path d="M4 44 L10 22 L14 44 Z M14 44 L20 14 L26 44 Z M24 44 L30 8 L36 44 Z M34 44 L40 24 L44 44 Z" fill="#7a6a58" stroke="#1a140c"/><path d="M20 14 L22 26 M30 8 L32 22" stroke="#c8b090" stroke-width="1.2"/><path d="M2 45 L46 45" stroke="#ffa040" stroke-width="2"/>',
  titan:
    '<rect x="8" y="6" width="32" height="14" rx="2" fill="#c89a4a" stroke="#4a3418" stroke-width="1.5" opacity="0.9"/><path d="M24 20 L24 34" stroke="#e0c080" stroke-width="4"/><path d="M4 44 L12 38 L18 44 L24 36 L30 44 L36 38 L44 44" stroke="#ffb050" stroke-width="3" fill="none"/><path d="M12 2 L14 5 M24 0 L24 4 M36 2 L34 5" stroke="#ffd27a" stroke-width="1.6"/>',
  power:
    '<path d="M6 42 L38 10" stroke="#c9b18a" stroke-width="4"/><path d="M38 10 L30 12 L36 18Z" fill="#fff"/><circle cx="38" cy="10" r="7" fill="none" stroke="#ffd060" stroke-width="2"/>',
  multi:
    '<path d="M8 40 L40 8 M8 40 L44 24 M8 40 L24 4" stroke="#c9b18a" stroke-width="3"/><path d="M40 8 L34 10 L38 14Z M44 24 L38 22 L38 28Z M24 4 L20 10 L26 10Z" fill="#ddd"/>',
  explode:
    '<path d="M6 42 L26 22" stroke="#c9b18a" stroke-width="3"/><circle cx="32" cy="16" r="10" fill="#ff7a2a"/><circle cx="32" cy="16" r="5" fill="#ffe08a"/>',
  rain: '<path d="M10 4 L10 30 M20 8 L20 36 M30 2 L30 28 M40 10 L40 38" stroke="#c9b18a" stroke-width="2"/><path d="M6 30 L10 38 L14 30Z M16 36 L20 44 L24 36Z M26 28 L30 36 L34 28Z M36 38 L40 46 L44 38Z" fill="#ddd"/>',
  focus:
    '<path d="M4 24 Q24 6 44 24 Q24 42 4 24Z" fill="none" stroke="#9fdc7a" stroke-width="3"/><circle cx="24" cy="24" r="7" fill="#9fdc7a"/><circle cx="24" cy="24" r="3" fill="#123"/>',
  barrage:
    '<path d="M6 14 L40 14 M6 22 L40 22 M6 30 L40 30 M6 38 L40 38" stroke="#c9b18a" stroke-width="2"/><path d="M40 10 L46 14 L40 18Z M40 18 L46 22 L40 26Z M40 26 L46 30 L40 34Z M40 34 L46 38 L40 42Z" fill="#ddd"/>',
  roll: '<path d="M10 34 A14 14 0 1 1 34 34" fill="none" stroke="#ddd" stroke-width="4"/><path d="M34 34 L28 30 L36 26Z" fill="#ddd"/>',
};

// archer tree skills: the icon of their kind of shot, with the element's mark in the corner
export const WAY_MARKS = {
  fire: '<path d="M37 28 Q46 35 42 42 Q39 47 34 45 Q29 42 33 36 Q34 39 36 39 Q34 34 37 28Z" fill="#ff8a3a" stroke="#2a1208"/>',
  lightning: '<path d="M39 27 L32 38 L37 38 L34 47 L43 34 L38 34 L42 27Z" fill="#c8d4ff" stroke="#141a30"/>',
  poison: '<path d="M38 28 Q45 37 45 41 Q45 46 38 46 Q31 46 31 41 Q31 37 38 28Z" fill="#a6b04a" stroke="#1a1c08"/>',
  frost:
    '<path d="M38 28 V46 M30 32 L46 42 M30 42 L46 32" stroke="#dce8ee" stroke-width="2.5"/><circle cx="38" cy="37" r="2.5" fill="#dce8ee"/>',
  // the warrior's ways: a shield for Bulwark, crossed blades for Fury, a cracked stone for Earthbreaker
  bulwark:
    '<path d="M38 27 L46 30 V38 Q46 44 38 47 Q30 44 30 38 V30 Z" fill="#8ab0d0" stroke="#101820"/><path d="M38 31 V43" stroke="#1c2a38" stroke-width="1.6"/>',
  fury: '<path d="M30 28 L46 46 M46 28 L30 46" stroke="#e8703a" stroke-width="3"/><path d="M30 28 L46 46 M46 28 L30 46" stroke="#fff1d0" stroke-width="1.2"/>',
  quake:
    '<path d="M31 30 L45 29 L47 40 L40 47 L30 43 Z" fill="#8a7458" stroke="#1a140c"/><path d="M38 29 L36 35 L40 38 L37 45 M36 35 L32 37 M40 38 L45 37" stroke="#ffb050" stroke-width="1.4" fill="none"/>',
};

// each tree skill has its own picture; the element's mark sits in the corner
const TREE_ICON = {
  larrow:
    '<path d="M6 42 L26 22" stroke="#c9b18a" stroke-width="3"/><path d="M26 22 L32 14 L28 16 L36 6 M32 14 L40 16 M30 18 L36 26" stroke="#c8d4ff" stroke-width="2.5" fill="none"/>',
  venom:
    '<path d="M6 42 L32 16" stroke="#c9b18a" stroke-width="3"/><path d="M32 16 L36 6 L40 12 L46 10 L38 20Z" fill="#a6b04a" stroke="#1a1c08"/><circle cx="34" cy="26" r="2.5" fill="#a6b04a"/><circle cx="30" cy="31" r="2" fill="#a6b04a"/>',
  iceshot:
    '<path d="M6 42 L22 26" stroke="#c9b18a" stroke-width="3"/><path d="M22 26 L30 18 L26 18Z" fill="#dce8ee"/><path d="M30 18 L42 8 M31 19 L45 16 M29 17 L36 4 M32 21 L44 24" stroke="#dce8ee" stroke-width="2"/>',
  incend:
    '<path d="M4 30 L44 18" stroke="#c9b18a" stroke-width="3"/><path d="M44 18 L36 15 L38 22Z" fill="#fff"/><path d="M10 34 Q12 26 16 30 Q18 24 22 28 Q24 20 28 26 Q32 18 34 24" fill="none" stroke="#ff8a3a" stroke-width="3"/>',
  vault:
    '<path d="M8 40 Q20 6 40 20" fill="none" stroke="#d9c08a" stroke-width="3" stroke-dasharray="4 3"/><path d="M40 20 L34 18 L38 25Z" fill="#d9c08a"/><path d="M4 44 Q6 36 10 40 Q12 32 16 38 Q18 34 20 44Z" fill="#ff8a3a"/>',
  rod: '<path d="M24 44 V10" stroke="#c9b18a" stroke-width="3"/><path d="M24 10 L20 18 L28 18Z" fill="#ddd"/><path d="M24 14 L12 8 L16 16 L6 14 M24 14 L36 8 L32 16 L42 14" stroke="#c8d4ff" stroke-width="2" fill="none"/><ellipse cx="24" cy="44" rx="10" ry="2.5" fill="#556"/>',
  gas: '<circle cx="16" cy="28" r="9" fill="#7a8030"/><circle cx="28" cy="22" r="11" fill="#8a9038"/><circle cx="32" cy="32" r="8" fill="#6a7028"/><path d="M6 8 L18 20" stroke="#c9b18a" stroke-width="2.5"/>',
  trap: '<ellipse cx="24" cy="32" rx="18" ry="7" fill="#3a4448" stroke="#dce8ee" stroke-width="2"/><path d="M10 30 L13 20 L16 30 M18 31 L22 18 L26 31 M28 31 L32 19 L35 30" fill="#dce8ee" stroke="#9fb4be"/>',
  kindle:
    '<path d="M24 44 Q8 34 16 18 Q18 28 22 24 Q20 12 30 4 Q28 16 36 22 Q40 32 34 40 Q30 44 24 44Z" fill="#e8823a"/><path d="M24 42 Q16 34 22 26 Q24 32 28 30 Q32 36 24 42Z" fill="#ffd27a"/>',
  mark: '<circle cx="22" cy="24" r="16" fill="none" stroke="#c8d4ff" stroke-width="2.5"/><circle cx="22" cy="24" r="8" fill="none" stroke="#c8d4ff" stroke-width="2"/><path d="M22 4 V14 M22 34 V44 M2 24 H12 M32 24 H42" stroke="#c8d4ff" stroke-width="2.5"/>',
  leech:
    '<path d="M24 6 C32 18 36 23 36 30 C36 38 30 43 24 43 C18 43 12 38 12 30 C12 23 16 18 24 6Z" fill="#a6b04a"/><path d="M24 22 C27 26 30 28 30 31 C30 35 27 37 24 37 C21 37 18 35 18 31 C18 28 21 26 24 22Z" fill="#9a0606"/>',
  ward: '<path d="M24 4 L40 10 Q40 30 24 44 Q8 30 8 10Z" fill="#46545a" stroke="#dce8ee" stroke-width="2.5"/><path d="M24 14 V34 M16 19 L32 29 M16 29 L32 19" stroke="#dce8ee" stroke-width="2"/>',
  meteor:
    '<circle cx="30" cy="30" r="10" fill="#c85a20"/><circle cx="30" cy="30" r="5" fill="#ffd27a"/><path d="M4 4 L22 22 M10 2 L24 16 M2 12 L18 26" stroke="#ff8a3a" stroke-width="3"/>',
  orb: '<circle cx="24" cy="24" r="11" fill="#2a3466" stroke="#c8d4ff" stroke-width="2.5"/><path d="M24 13 L20 22 L26 22 L22 33" stroke="#e8eeff" stroke-width="2.5" fill="none"/><path d="M8 8 L14 14 M40 8 L34 14 M8 40 L14 34 M40 40 L34 34" stroke="#8aa4ff" stroke-width="2"/>',
  contagion:
    '<circle cx="24" cy="24" r="7" fill="#8a9038"/><circle cx="10" cy="12" r="4" fill="#6a7028"/><circle cx="38" cy="12" r="4" fill="#6a7028"/><circle cx="10" cy="38" r="4" fill="#6a7028"/><circle cx="38" cy="38" r="4" fill="#6a7028"/><path d="M18 18 L13 15 M30 18 L35 15 M18 30 L13 35 M30 30 L35 35" stroke="#a6b04a" stroke-width="2"/>',
  nova: '<circle cx="24" cy="24" r="6" fill="#dce8ee"/><path d="M24 2 V12 M24 36 V46 M2 24 H12 M36 24 H46 M8 8 L15 15 M40 8 L33 15 M8 40 L15 33 M40 40 L33 33" stroke="#dce8ee" stroke-width="3"/>',
  phoenix:
    '<path d="M4 40 Q16 30 24 32 Q20 22 28 14 Q30 24 36 22 Q34 12 44 6 Q42 22 34 30 Q28 36 18 38Z" fill="#e8823a"/><path d="M14 36 Q22 32 28 30" stroke="#ffd27a" stroke-width="2" fill="none"/>',
  storm:
    '<path d="M8 18 Q8 8 18 10 Q22 2 32 6 Q42 6 40 16 Q46 22 38 24 H12 Q4 24 8 18Z" fill="#3a4466"/><path d="M22 24 L16 36 L22 36 L18 46 M32 24 L28 32 L33 32 L30 40" stroke="#c8d4ff" stroke-width="2.5" fill="none"/>',
  swarm:
    // Plague Swarm: a knot of flies
    '<circle cx="24" cy="26" r="7" fill="#5a6424"/><circle cx="12" cy="14" r="3.2" fill="#3e4618"/><circle cx="36" cy="12" r="3.2" fill="#3e4618"/><circle cx="8" cy="30" r="2.6" fill="#3e4618"/><circle cx="40" cy="30" r="2.8" fill="#3e4618"/><circle cx="22" cy="42" r="2.6" fill="#3e4618"/><circle cx="34" cy="40" r="2.4" fill="#3e4618"/><path d="M14 17 L19 21 M34 15 L29 20 M11 29 L17 27 M37 29 L31 27 M23 39 L24 33 M32 38 L29 32" stroke="#a6b04a" stroke-width="1.6"/><circle cx="24" cy="26" r="2.5" fill="#c8e050"/>',
  blizzard:
    '<path d="M8 14 Q8 4 18 6 Q24 0 34 4 Q44 6 40 14Z" fill="#46545a"/><path d="M12 20 L8 30 M22 18 L18 30 M32 20 L28 32 M40 18 L36 28 M16 34 L13 42 M28 36 L25 44" stroke="#dce8ee" stroke-width="2"/>',
};

const KIND_ICON = {
  single: 'power',
  fork: 'power',
  cone: 'power',
  pierce: 'power',
  multishot: 'multi',
  groundAoe: 'explode',
  zone: 'rain',
  buff: 'focus',
  barrage: 'barrage',
};

const BASE_ICON = { ...ICON };

// (the warrior's tree skills keep their own drawn pictures, with their way's mark)
for (const [id, skill] of Object.entries(ACTIVE)) {
  if (skill.el) {
    ICON[id] =
      (TREE_ICON[id] || (skill.cls === 'warrior' && BASE_ICON[id]) || BASE_ICON[KIND_ICON[skill.kind]] || '') +
      WAY_MARKS[skill.el];
  }
}

// painted potion bottles (the art: public/img/potions/<hp|mp>_<1|2|3>.webp, 128 px, transparent; Dark fantasy only):
// small = the pear flask, medium = the square bottle, large = the big round flask. Inside the same SVG frame as the
// drawn icons, so every place that sizes an icon (belt, bag, shop, rewards, tooltips) sizes these too.
// <base><tier>_empty: the drained bottle (the belt with none left)
const POTION_ART = /^(hp|mp)_potion([23]?)(_empty)?$/;

export function icon(name) {
  const potion = isDark && POTION_ART.exec(name);
  if (!potion) return `<svg viewBox="0 0 48 48">${ICON[name] || ''}</svg>`;
  const [, kind, tier, empty] = potion;
  const url = `/img/potions/${kind}_${tier || 1}${empty || ''}.webp`;
  return `<svg class="pot-art" viewBox="0 0 48 48"><image href="${url}" x="0" y="0" width="48" height="48"/></svg>`;
}

// skills with a painted icon (the art: public/img/skills/<id>.webp, 256 px, transparent); the rest keep their drawn
// one. Used wherever a skill's icon sits in HTML (the tree, the hotbar, the skill cards, loadouts, drag ghosts)
const SKILL_ART = new Set([
  'power',
  'explode',
  'incend',
  'larrow',
  'kindle',
  'vault',
  'multi',
  'meteor',
  'rod',
  'phoenix',
  'mark',
  'rain',
  'orb',
  'storm',
  'gas',
  'venom',
  'leech',
  'barrage',
  'contagion',
  'trap',
  'ward',
  'iceshot',
  'nova',
  'blizzard',
  // the warrior's, Dark fantasy only
  ...(isDark
    ? [
        'heavy',
        'bash',
        'slam',
        'wall',
        'riposte',
        'charge',
        'unbreakable',
        'cleave',
        'leap',
        'warcry',
        'whirl',
        'execute',
        'berserk',
        'fault',
        'tremor',
        'roar',
        'rift',
        'spires',
        'titan',
      ]
    : []),
]);

export const skillIcon = skill =>
  SKILL_ART.has(skill) ? `<img class="skart" src="/img/skills/${skill}.webp" alt="" draggable="false">` : icon(skill);

// small line/solid glyphs for the Dark fantasy HUD and windows (inherit currentColor)
export const GLYPHS = {
  shield: '<path d="M24 4 L41 10 Q41 32 24 44 Q7 32 7 10Z" fill="currentColor"/>',
  coin: '<circle cx="24" cy="24" r="17" fill="currentColor"/><circle cx="24" cy="24" r="9" fill="#0b0a08" opacity=".5"/>',
  flame:
    '<path d="M24 3 C31 13 37 18 37 28 A13 13 0 0 1 11 28 C11 21 16 17 18 12 C18 19 22 21 23 21 C22 15 22 9 24 3Z" fill="currentColor"/>',
  portal:
    '<ellipse cx="24" cy="24" rx="12.5" ry="19" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M24 12 Q33 17 29 26 Q25 33 19 28 Q15 23 21 20.5 Q25 19.5 25.5 23" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  helm: '<path d="M8 30 Q8 7 24 7 Q40 7 40 30 L34 30 L33 41 L15 41 L14 30Z" fill="currentColor"/><path d="M24 11 V33 M15 24 H33" stroke="#0008" stroke-width="3"/>',
  swords:
    '<path d="M9 40 L35 9 L39 8 L38 12 L12 42Z M39 40 L13 9 L9 8 L10 12 L36 42Z" fill="currentColor"/><path d="M6 33 L15 42 M42 33 L33 42" stroke="currentColor" stroke-width="4"/>',
  laurel:
    '<path d="M24 43 C11 38 6 25 10 9 M24 43 C37 38 42 25 38 9" fill="none" stroke="currentColor" stroke-width="2.5"/><g fill="currentColor"><ellipse cx="9" cy="16" rx="3" ry="6" transform="rotate(-25 9 16)"/><ellipse cx="10" cy="27" rx="3" ry="6" transform="rotate(-45 10 27)"/><ellipse cx="16" cy="36" rx="3" ry="6" transform="rotate(-65 16 36)"/><ellipse cx="39" cy="16" rx="3" ry="6" transform="rotate(25 39 16)"/><ellipse cx="38" cy="27" rx="3" ry="6" transform="rotate(45 38 27)"/><ellipse cx="32" cy="36" rx="3" ry="6" transform="rotate(65 32 36)"/></g>',
  pvp: '<path d="M24 4 L41 10 Q41 32 24 44 Q7 32 7 10Z" fill="currentColor" opacity=".35"/><path d="M14 34 L34 12 M34 34 L14 12" stroke="currentColor" stroke-width="4"/>',
  heart:
    '<path d="M24 41 C10 31 5 23 5 16 C5 9 10 5 16 5 C20 5 23 8 24 11 C25 8 28 5 32 5 C38 5 43 9 43 16 C43 23 38 31 24 41Z" fill="currentColor"/>',
  drop: '<path d="M24 4 C32 16 38 23 38 31 C38 39 32 44 24 44 C16 44 10 39 10 31 C10 23 16 16 24 4Z" fill="currentColor"/>',
  crest:
    '<path d="M24 2 L30 20 L24 46 L18 20Z" fill="currentColor"/><path d="M2 24 L20 20 L24 24 L20 28Z M46 24 L28 20 L24 24 L28 28Z" fill="currentColor" opacity=".7"/>',
  castle:
    '<path d="M6 44 V18 L10 14 L14 18 V24 H18 V12 L24 4 L30 12 V24 H34 V18 L38 14 L42 18 V44 H29 V34 Q24 28 19 34 V44Z" fill="currentColor"/>',
  help: '<circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="3"/><path d="M18 18 Q18 11 24 11 Q31 11 31 17 Q31 22 25 24 V29" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="25" cy="36" r="2.6" fill="currentColor"/>',
  chev: '<path d="M14 18 L24 28 L34 18" fill="none" stroke="currentColor" stroke-width="4"/>',
  social:
    '<circle cx="17" cy="16" r="7" fill="currentColor"/><circle cx="32" cy="18" r="6" fill="currentColor" opacity=".7"/><path d="M4 40 Q5 26 17 26 Q29 26 30 40Z" fill="currentColor"/><path d="M31 38 Q31 28 26 26 Q30 24 33 25 Q43 26 44 38Z" fill="currentColor" opacity=".7"/>',
  search:
    '<circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="4"/><path d="M29 29 L41 41" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
  user: '<circle cx="24" cy="15" r="9" fill="currentColor"/><path d="M8 44 Q8 27 24 27 Q40 27 40 44Z" fill="currentColor"/>',
  bag: '<path d="M10 18 Q10 12 16 12 H32 Q38 12 38 18 L41 42 H7Z" fill="currentColor"/><path d="M17 12 Q17 5 24 5 Q31 5 31 12" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 24 H32" stroke="#0008" stroke-width="3"/>',
  chest:
    '<path d="M6 20 Q6 8 24 8 Q42 8 42 20Z" fill="currentColor" opacity=".8"/><rect x="6" y="20" width="36" height="20" fill="currentColor"/><rect x="21" y="18" width="6" height="9" fill="#0009"/>',
  tree: '<circle cx="24" cy="10" r="5" fill="currentColor"/><circle cx="10" cy="36" r="5" fill="currentColor"/><circle cx="38" cy="36" r="5" fill="currentColor"/><path d="M24 10 L10 36 H38Z" fill="none" stroke="currentColor" stroke-width="3"/>',
  rotate:
    '<path d="M38 18 A15 15 0 1 0 39 30" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M40 8 L39 19 L28 17" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  move: '<path d="M24 4 L30 11 H26 V22 H37 V18 L44 24 L37 30 V26 H26 V37 H30 L24 44 L18 37 H22 V26 H11 V30 L4 24 L11 18 V22 H22 V11 H18Z" fill="currentColor"/>',
  lock: '<rect x="11" y="21" width="26" height="21" rx="3" fill="currentColor"/><path d="M16 21 V15 Q16 7 24 7 Q32 7 32 15 V21" fill="none" stroke="currentColor" stroke-width="4"/>',
  up: '<path d="M24 8 L38 24 H29 V40 H19 V24 H10Z" fill="currentColor"/>',
  grid: '<rect x="6" y="6" width="15" height="15" rx="2" fill="currentColor"/><rect x="27" y="6" width="15" height="15" rx="2" fill="currentColor"/><rect x="6" y="27" width="15" height="15" rx="2" fill="currentColor"/><rect x="27" y="27" width="15" height="15" rx="2" fill="currentColor"/>',
  star: '<path d="M24 4 L29 18 L44 18 L32 27 L37 42 L24 33 L11 42 L16 27 L4 18 L19 18Z" fill="currentColor"/>',
  gem: '<path d="M12 8 H36 L44 20 L24 44 L4 20Z" fill="currentColor"/><path d="M4 20 H44 M18 8 L14 20 L24 44 L34 20 L30 8" fill="none" stroke="#0007" stroke-width="2"/>',
  boot: '<path d="M14 4 H28 V28 L42 32 Q44 34 44 38 V42 H10 V30Z" fill="currentColor"/>',
  bolt: '<path d="M28 2 L10 28 H22 L18 46 L38 18 H26Z" fill="currentColor"/>',
  snow: '<g stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M24 4 V44 M6.7 14 L41.3 34 M6.7 34 L41.3 14"/><path d="M18 8 L24 13 L30 8 M18 40 L24 35 L30 40 M7 21 L12.5 18 L9.5 11 M41 27 L35.5 30 L38.5 37 M7 27 L12.5 30 L9.5 37 M41 21 L35.5 18 L38.5 11"/></g>',
  info: '<circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="14.5" r="2.6" fill="currentColor"/><path d="M24 21 V35" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
};

export const glyph = path => `<svg class="mi" viewBox="0 0 48 48">${path}</svg>`;

// the bottom bar's painted icons (the pictures; Dark fantasy only)
export const hudIcon = name => `<img class="hic" src="/img/hud/${name}.webp" alt="" draggable="false">`;

// the menu buttons' painted icons, by their drawn icon's name
export const HUD_ICONS = { helm: 'character', laurel: 'passives' };
