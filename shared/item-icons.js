// Which picture an item uses in the inventory (and on the dashboard). No three.js here, so any page can use it.
//   bows, and the armour and necklaces an archer carries: the painted archer set, one picture per rarity
//   weapons and shields: a render of the Blender model, one per look (crude / forged / ornate by tier)
//   armour otherwise: a render per tier
import { lookOf, setLookTier } from './looks.js';

export const MODEL_BASES = ['sword1', 'sword2', 'hammer', 'bow', 'crossbow', 'shield'];
// one Meshy look for every tier of a base (the warrior's gear in Dark fantasy): base → the icon's id under
// /models/items/icons/ (sword1 → 'sword1_m0', helmet → 'warrior/helmet'). The client fills it in
// (src/render/item-models.js), so pages without the game's theme keep the Blender renders per look or tier
export const MESHY_LOOK = {};
export const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
// the bases a warrior's set uses: their set pictures are in icons/warrior
const WARRIOR_SET_BASES = new Set([...ARMOUR_SLOTS, 'sword1', 'hammer', 'shield']);
export const ARCHER_SET = ['bow', 'helmet', 'body', 'gloves', 'boots', 'legs', 'amulet'];
const VARIANT_BY_TIER = [0, 1, 1, 2, 2];
export const tierOf = lvl => Math.min(4, Math.floor(((lvl || 1) - 1) / 4));
export const variantOf = lvl => VARIANT_BY_TIER[tierOf(lvl)];
// code = tier*4 + rarity + 1
export const variantOfCode = code => (code ? VARIANT_BY_TIER[Math.min(4, Math.floor((code - 1) / 4))] : 0);
// 5 to 8: set looks (looks.js)
export const tierOfCode = code => (code ? Math.min(8, Math.floor((code - 1) / 4)) : 0);
export const hasModel = base => MODEL_BASES.includes(base);
const slotOf = base => (base?.startsWith('a_') ? base.slice(2) : base); // the archer's leather bases are a_<slot>
export const archerIconUrl = (base, rarity = 0) =>
  `/models/items/icons/archer/${slotOf(base)}_r${Math.max(0, Math.min(3, rarity | 0))}.png`;

export const modelIconUrl = (base, lvl) => {
  if (MESHY_LOOK[base]) return `/models/items/icons/${MESHY_LOOK[base]}.png`;
  if (hasModel(base)) return `/models/items/icons/${base}_v${variantOf(lvl)}.png`;
  if (base === 'legs') return '/models/items/icons/warrior/legs_r0.png';
  return ARMOUR_SLOTS.includes(base) ? `/models/armour/icons/${base}_t${tierOf(lvl)}.png` : null;
};

// it: the item's own `leg` (a Legendary has its own picture) and `cls` (armour is by class; leather shows the painted
// archer pieces and plate the plate renders, whoever looks; armour from before, for both, follows the viewer)
export const legendIconUrl = id => `/models/items/icons/legend/${id}.png`;

// Legendaries with their own picture in public/models/items/icons/legend/ (tools/legend_icons.py); a new one shows its
// base item's picture until it gets one (add the id here then). The glacier bosses' four and the belt got theirs 17 Nov
// 2026
export const LEGEND_ART = new Set([
  'emberheart',
  'sorrowmaker',
  'widow',
  'blacktide',
  'pilgrim',
  'nightfall',
  'wolfsbane',
  'oathbreaker',
  'hangman',
  'saintsruin',
  'prism',
  'wardenstride',
  'heraldveil',
  'glacierbreaker',
  'remedy',
  'ouroboros',
]);

// An item's picture as it looks now: its own, or the look the glamourer gave it (shared/looks.js).
export function itemPictureUrl(item, viewerCls) {
  const shown = lookOf(item);
  return itemIconUrl(shown.base, shown.lvl, shown.rarity, viewerCls, shown);
}

export const itemIconUrl = (base, lvl, rarity = 0, cls, item = {}) => {
  if (item.leg && LEGEND_ART.has(item.leg)) return legendIconUrl(item.leg);
  if (setLookTier(base, item.appearance)) {
    const folder = WARRIOR_SET_BASES.has(base) ? 'warrior' : 'archer';
    return `/models/items/icons/${folder}/${item.appearance}.png`;
  }
  if (base === 'a_body' && tierOf(lvl) === 4) {
    return '/models/items/icons/archer/runebound_aegis.png';
  }
  if (base === 'bow' || base?.startsWith('a_')) return archerIconUrl(base, rarity);
  // painted by tools/paint-belt-icons.py, for both classes
  if (base === 'belt') return archerIconUrl(base, rarity);
  // painted by tools/paint-ring-icons.py, for both classes
  if (base === 'ring') return archerIconUrl(base, rarity);
  if (item.cls === 'warrior' && ARMOUR_SLOTS.includes(base)) return modelIconUrl(base, lvl);
  return cls === 'archer' && ARCHER_SET.includes(base) ? archerIconUrl(base, rarity) : modelIconUrl(base, lvl);
};
