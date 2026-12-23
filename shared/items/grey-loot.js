// Grey loot: what creatures far below a player's level drop is worth little. Bosses and Rift Stones are always at the
// player's level.

// From `from` levels above it, a share of `at`, and `step` less a level, down to `min`.
const GREY = { from: 5, at: 0.5, step: 0.08, min: 0.1 };

// The share of the usual drops, gold and items alike. 1: not grey.
export function greyMul(playerLevel, creatureLevel) {
  const above = (playerLevel || 0) - (creatureLevel || 0);
  if (!playerLevel || above < GREY.from) return 1;
  return Math.max(GREY.min, GREY.at - GREY.step * (above - GREY.from));
}

// Magic find against such a creature: at a share of 0.1, almost everything is plain.
export const greyMf = (magicFind, share) => (share < 1 ? magicFind * share - 60 * (1 - share) : magicFind);
