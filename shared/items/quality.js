// How good an item's rolls are: 0% is the lowest an affix could be at the item's level and rarity, 100% the highest.
// Ones that can only be one number ("+1 to Fire skills") don't count. The forge changes nothing here.
import { affixBounds } from './affix-rolls.js';
import { fixedAffixes, openAffixSlots } from './affix-room.js';
import { AFFIXES, roundAffix } from './affixes.js';
import { jewelGrowth, upOf } from './forge.js';
import { isStack } from './kinds.js';
import { NAME_BONUS_SIZE, nameBonusOf } from './names.js';
import { RARITY } from './rarity.js';

// [lowest, highest]: kept since it dropped, or worked out for items from before that was done.
export function affixRange(item, key) {
  if (item.rng?.[key]) return item.rng[key];
  const affix = AFFIXES[key];
  if (!affix) return null;
  const fixed = fixedAffixes(item)[key];
  if (fixed) return affixBounds(key, item.lvl, fixed, 1);
  const range = affixBounds(key, item.lvl, affix.r, RARITY[item.rarity]?.affMul || 1);
  if (nameBonusOf(item) !== key || item.mods[key] <= range[1]) return range;
  const bonus = affixBounds(key, item.lvl, affix.r, NAME_BONUS_SIZE);
  return [range[0] + bonus[0], range[1] + bonus[1]];
}

// 0 to 1, or null when it can only be one number.
export function affixQuality(item, key) {
  const range = affixRange(item, key);
  if (!range || range[1] <= range[0]) return null;
  return Math.max(0, Math.min(1, (item.mods[key] - range[0]) / (range[1] - range[0])));
}

// In %, or null when it has nothing to roll. Room left for an affix counts as the lowest roll: only a full item can be
// perfect.
export function itemQuality(item) {
  if (!item || isStack(item)) return null;
  const qualities = Object.keys(item.mods || {})
    .map(key => affixQuality(item, key))
    .filter(quality => quality != null);
  const count = qualities.length + openAffixSlots(item);
  if (!count) return null;
  return Math.round((qualities.reduce((sum, quality) => sum + quality, 0) / count) * 100);
}

// The most an affix could be on this item as it is forged.
export function affixMax(item, key, up = upOf(item)) {
  const range = affixRange(item, key);
  if (!range) return null;
  const growth = jewelGrowth(item, up);
  return growth === 1 ? range[1] : roundAffix(AFFIXES[key], range[1] * growth);
}

// ---------------------------------------------------------------- how it is shown

// T1 is the top fifth of the range, T5 the lowest.
export const AFFIX_TIERS = 5;
export const TIER_COL = ['', '#ff9a4a', '#f2d24a', '#8fd47a', '#c8c2b4', '#8a8270']; // from T1

export function affixTier(item, key) {
  const quality = affixQuality(item, key);
  if (quality == null) return null;
  return AFFIX_TIERS - Math.min(AFFIX_TIERS - 1, Math.floor(quality * AFFIX_TIERS));
}

export function qualityTier(quality) {
  if (quality == null) return '';
  if (quality >= 100) return 'perfect';
  if (quality >= 95) return 'gold';
  if (quality >= 80) return 'good';
  return quality >= 50 ? 'fair' : 'poor';
}
