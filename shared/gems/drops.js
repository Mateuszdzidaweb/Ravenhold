// Which gems and sockets drop, and where.
import { GEMS } from './all.js';
import { GRADE_CAP } from './grades.js';
import { liveGems } from './in-play.js';
import { genGem, genSocket } from './items.js';

// The chances of a gem, a second gem and each socket. `boost`: grades better than the level gives.
export const GEM_DROP = {
  creature: { gem: 0.006, s1: 0.004, s2: 0 },
  elite: { gem: 0.03, s1: 0.02, s2: 0.008 },
  wood: { gem: 0.04, s1: 0.03, s2: 0 },
  iron: { gem: 0.1, s1: 0.08, s2: 0.02 },
  stone: { gem: 0.35, s1: 0.4, s2: 0.1 },
  mini: { gem: 0.6, s1: 0.5, s2: 0.2, boost: 1 },
  boss: { gem: 1, gem2: 0.35, s1: 1, s2: 0.5, boost: 1 },
};

// The class a gem is for, or null for anyone's.
export function gemCls({ cls, skills, el, kinds }) {
  if (cls) return cls;
  return skills || el || kinds ? 'archer' : null;
}

export const gemsFor = cls => liveGems().filter(id => !cls || [null, cls].includes(gemCls(GEMS[id])));

export const pickGem = (cls = null) => pickByWeight(gemsFor(cls)) || 'brutality';

export function pickByWeight(ids) {
  let left = Math.random() * ids.reduce((sum, id) => sum + GEMS[id].w, 0);
  return ids.find(id => (left -= GEMS[id].w) <= 0);
}

// By the level it drops at.
export function gemGrade(level, boost = 0) {
  const roll = Math.random();
  return Math.min(GRADE_CAP, gradeOfRoll(level, roll) + boost);
}

function gradeOfRoll(level, roll) {
  if (level < 12) return 1;
  if (level < 25) return roll < 0.35 ? 2 : 1;
  if (roll < 0.25) return 3;
  return roll < 0.7 ? 2 : 1;
}

// `source`: a key of GEM_DROP. `cls`: the finder's, so that they find gems they can use.
export function gemDrops(source, level, cls = null) {
  const chances = GEM_DROP[source];
  if (!chances) return [];
  const dropGem = () => genGem(pickGem(cls), gemGrade(level, chances.boost));
  const drops = [];
  if (Math.random() < chances.gem) drops.push({ item: dropGem() });
  if (chances.gem2 && Math.random() < chances.gem2) drops.push({ item: dropGem() });
  if (Math.random() < chances.s1) drops.push({ item: genSocket(1) });
  if (chances.s2 && Math.random() < chances.s2) drops.push({ item: genSocket(2) });
  return drops;
}
