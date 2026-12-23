// An item's stats as the lines of its tooltip: { t: the text, and what the tooltip colours it by }.
import { AFFIXES } from './affixes.js';
import { BASES } from './bases.js';
import { LEGENDARIES } from './legendaries.js';
import { potionDesc } from './potions.js';
import { affixMax, affixQuality, affixTier } from './quality.js';
import { forged } from './stats.js';
import { STONES } from './stones.js';

export function itemLines(item) {
  if (item.slot === 'potion') return [{ t: potionDesc(item) }];
  if (item.slot === 'book') return []; // the tooltip says what it does
  if (item.slot === 'stone') return [{ t: STONES[item.base]?.desc || '' }];
  const numbers = forged(item);
  const affixes = Object.keys(item.mods).filter(key => AFFIXES[key]);
  const lines = [
    ...describeBase(item, numbers).map(text => ({ t: text, base: true })),
    ...affixes.map(key => describeAffix(item, key, numbers.mods[key])),
  ];
  const power = LEGENDARIES[item.leg]?.desc;
  if (power) lines.push({ t: power, special: true });
  return lines;
}

function describeBase({ base, stats }, { dmgMin, dmgMax, armor, imp }) {
  const lines = [];
  if (stats.dmgMin != null) {
    lines.push(`Damage: ${dmgMin}–${dmgMax}`);
    lines.push(`Attacks per second: ${stats.aps.toFixed(2)}`);
    lines.push(`Range: ${stats.range} m`);
  }
  if (armor != null) lines.push(`Armour: ${armor}`);
  if (BASES[base]?.block) lines.push(`Chance to Block: ${BASES[base].block}%`);
  if (imp) lines.push(`Maximum Life: +${imp.life}`, `Maximum Mana: +${imp.mana}`);
  return lines;
}

function describeAffix(item, key, value) {
  const { label, el } = AFFIXES[key];
  const quality = affixQuality(item, key);
  return {
    t: label(value),
    el,
    max: quality == null ? null : affixMax(item, key),
    q: quality,
    tier: affixTier(item, key),
  };
}
