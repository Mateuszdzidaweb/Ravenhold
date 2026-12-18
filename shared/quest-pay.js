// The experience and gold a quest pays, from its level and its size (1 is a large quest).

// All of Act 1's quests together give about 40% of the experience from level 1 to 19: most of it comes from fighting.
const XP_SHARE = 0.2;
const GOLD_PER_LEVEL = 14;
const LEAST_GOLD = 10;

const roundToFive = amount => Math.round(amount / 5) * 5;

export function questXp(level, size = 0.3) {
  return roundToFive(xpForLevel(level) * size * XP_SHARE);
}

export function questGold(level, size = 1) {
  return Math.max(LEAST_GOLD, roundToFive(level * GOLD_PER_LEVEL * size));
}

// The same curve as xpNeed in shared/sim/common.js, which can't be imported here: it loads the quests.
function xpForLevel(level) {
  return Math.round(100 * Math.pow(level, 1.25) * (1 + Math.pow((level - 1) / 18, 1.7)));
}
