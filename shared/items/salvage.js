// What breaking gear down gives: Iron Scrap, and Golden Stones from Unique and Legendary gear.
import { isLocked } from '../item-lock.js';
import { upOf } from './forge.js';
import { isStack } from './kinds.js';

// By rarity, at item level 1. Of the Golden Stones the whole part is certain, the rest a chance.
const SCRAP = [2, 4, 8, 14];
const GOLDEN_STONES = [0, 0, 0.35, 1.35];

// Skill gems are sold, not salvaged.
export const canSalvage = item => !!item && !isStack(item) && !item.qi && item.slot !== 'gem' && !isLocked(item);

// `chance`: of one more Golden Stone.
export function salvageYield(item) {
  const rarity = Math.max(0, Math.min(3, item.rarity | 0));
  const stones = GOLDEN_STONES[rarity];
  return {
    scrap: Math.round(SCRAP[rarity] * (1 + (item.lvl || 1) / 15)) + 2 * upOf(item),
    gstone: Math.floor(stones),
    chance: +(stones % 1).toFixed(2),
  };
}
