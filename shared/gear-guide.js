import { BASES, LEGENDARIES, SETS, armourCode } from './items.js';
import { ARMOUR_SLOTS, hasModel, tierOfCode, variantOf } from './item-icons.js';
import { ARCHER_TIER_MODELS, MESHY_TIERS, WARRIOR_TIER_MODELS } from './gear-models.js';

export function gearEntries(level = 15, rarity = 0) {
  const entries = [];
  for (const [id, set] of Object.entries(SETS)) {
    for (const [slot, name] of Object.entries(set.pieces)) {
      const base = set.base[slot] || slot;
      const legend = Object.values(LEGENDARIES).find(piece => piece.set === id && piece.base === base);
      entries.push({
        name, base, set: id, cls: set.cls, rarity: set.rarity ?? 2, legend,
        appearance: legend?.appearance ?? set.appearance?.[slot], lvl: Math.max(level, set.minLevel || 1),
      });
    }
  }
  for (const [leg, legend] of Object.entries(LEGENDARIES)) {
    if (legend.set) continue;
    for (const base of legend.bases || [legend.base]) {
      entries.push({ name: legend.name, base, cls: BASES[base].cls || 'any', rarity: 3, lvl: level, leg, legend });
    }
  }
  for (const [base, type] of Object.entries(BASES)) {
    type.names.forEach((name, tier) => {
      const start = 1 + tier * 4;
      const end = tier === type.names.length - 1 ? Infinity : start + 3;
      const lvl = Math.min(end, Math.max(start, level));
      entries.push({ name, base, cls: type.cls || 'any', rarity, lvl, start, end });
    });
  }
  return entries;
}

export function gearModel(item) {
  const { base, rarity, lvl } = item;
  const code = armourCode(item);
  const tier = tierOfCode(code);
  const slot = BASES[base].slot;
  const named = item.legend || item.set;
  if (hasModel(base)) {
    const key = MESHY_TIERS[base]?.[tier] || base + '_v' + variantOf(lvl);
    const dedicated = item.appearance || (!named && (base === 'bow' || (base === 'crossbow' && !tier)));
    return { id: 'items/' + key, status: dedicated ? 'dedicated' : 'shared' };
  }
  if (!ARMOUR_SLOTS.includes(slot)) return { status: 'icon' };
  if (item.cls === 'warrior') {
    const own = WARRIOR_TIER_MODELS[slot]?.[tier];
    if (own) return { id: 'warrior/' + own, status: 'dedicated' };
    if (slot === 'helmet') return { id: 'crown/' + code, status: 'generated' };
    return { id: 'warrior/' + slot + '_r0', status: 'shared' };
  }
  const fitted = ARCHER_TIER_MODELS[slot]?.[tier];
  const dedicated = item.appearance || (fitted && !named && fitted !== 'runebound_aegis');
  return {
    id: 'archer/' + (fitted || slot + '_r' + rarity),
    status: dedicated ? 'dedicated' : 'shared',
  };
}
