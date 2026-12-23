// Gems and gem sockets as things in a bag. A gem lies one to a cell; sockets stack. A Gem Socket I opens a skill's
// first socket and a II its second; an open socket belongs to the skill, and stays when the skill is reset.
import { GEMS } from './all.js';
import { clampGrade, GRADES } from './grades.js';

export const MAX_SOCKETS = 2; // a skill
export const SOCKET_STACK = 50;

const GEM_VALUE = [120, 400, 1200]; // gold, by grade

export const SOCKETS = {
  socket1: {
    name: 'Gem Socket I',
    col: '#c8ccd4',
    glow: 0x8090a0,
    desc: "Opens a skill's first gem socket. Use it in the Skills window.",
  },
  socket2: {
    name: 'Gem Socket II',
    col: '#d8b060',
    glow: 0xa07820,
    desc: "Opens a skill's second gem socket (it needs the first). Use it in the Skills window.",
  },
};

let count = 0;
const newUid = () => `g${Date.now().toString(36)}${(count++).toString(36)}`;

export function genGem(id, grade = 1) {
  if (!GEMS[id]) return null;
  const g = clampGrade(grade);
  return {
    uid: newUid(),
    base: `gem_${id}`,
    slot: 'gem',
    cls: 'any',
    name: `${GEMS[id].name} Gem`,
    rarity: g,
    lvl: 1,
    g,
    qty: 1,
    stats: {},
    mods: {},
    value: GEM_VALUE[g - 1],
  };
}

export const genSocket = (number, qty = 1) => ({
  uid: newUid(),
  base: `socket${number}`,
  slot: 'socket',
  cls: 'any',
  name: SOCKETS[`socket${number}`].name,
  rarity: 0,
  lvl: 1,
  qty: Math.max(1, Math.min(qty | 0, SOCKET_STACK)),
  stats: {},
  mods: {},
  value: 0,
});

export const gemId = item => (item?.slot === 'gem' && item.base?.startsWith('gem_') ? item.base.slice(4) : null);
export const isGem = item => !!GEMS[gemId(item)];
export const isSocketItem = item => item?.slot === 'socket' && !!SOCKETS[item.base];

export const gemGradeName = item => GRADES[clampGrade(item?.g) - 1];
export const gemDesc = item => GEMS[gemId(item)]?.desc(item.g || 1) ?? '';

// What it does on this skill, for the gems that read the one they sit in.
export function gemDescFor(item, skill, skillId) {
  const gem = GEMS[gemId(item)];
  return gem?.descFor && skill ? gem.descFor(item.g || 1, skill, skillId) : gemDesc(item);
}

// Gems that are gone, and what replaced them in old saves and stashes.
const RENAMED = {
  ember: 'potency',
  rime: 'potency',
  spark: 'potency',
  blight: 'potency',
  crystal: 'charge',
};

export function migrateGem(item) {
  const id = RENAMED[gemId(item)];
  return id ? { ...genGem(id, item.g || 1), uid: item.uid } : item;
}
