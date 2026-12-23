// What lies on the ground, by kind, and its label. A `drop` is as the server describes it (describeLoot,
// shared/sim/snapshots.js): `g` gold, `m` a material and `mn` how many, `qi` a quest item, or an item with its base
// `b`, name `n`, rarity `r`, level `lv` and quantity `q`.
import { GEMS, SOCKETS } from '../../../shared/gems.js';
import { MATS, RARITY, STONES } from '../../../shared/items.js';

const GOLD_COLOUR = '#f2d24a';
const BOOK_COLOUR = '#ffcf7a';
const QUEST_COLOUR = '#ffd27a';
const RUNE_COLOUR = '#9fdcff';
const POTIONS = ['hp_potion', 'mp_potion'];

export const getGem = base => (base.startsWith('gem_') ? GEMS[base.slice('gem_'.length)] : null);

export function getKind({ g: gold, m: material, qi: questItem, b: base }) {
  if (gold) return 'gold';
  if (material) return 'material';
  if (questItem) return questItem === 'Frost Rune' ? 'rune' : 'quest';
  if (STONES[base]) return 'stone';
  if (SOCKETS[base]) return 'socket';
  if (getGem(base)) return 'gem';
  if (base.startsWith('book_')) return 'book';
  return POTIONS.includes(base) ? 'potion' : 'gear';
}

export function getColour(kind, { m: material, b: base, r: rarity }) {
  if (kind === 'gold') return GOLD_COLOUR;
  if (kind === 'material') return MATS[material].col;
  if (kind === 'rune') return RUNE_COLOUR;
  if (kind === 'quest') return QUEST_COLOUR;
  if (kind === 'stone') return STONES[base].col;
  if (kind === 'socket') return SOCKETS[base].col;
  if (kind === 'gem') return getGem(base).col;
  if (kind === 'book') return BOOK_COLOUR;
  return RARITY[rarity].color;
}

export function getLabelText({ g: gold, m: material, mn: count, qi: questItem, n: name, q: quantity }) {
  if (gold) return `${gold} Gold`;
  if (material) return `${MATS[material].name} ×${count}`;
  if (questItem) return `◆ ${questItem}`;
  return quantity > 1 ? `${name} ×${quantity}` : name;
}

export function getLabelClass({ m: material, qi: questItem, r: rarity = 0 }) {
  if (questItem) return 'loot qitem';
  return material ? `loot mat ${material}` : `loot r${rarity}`;
}
