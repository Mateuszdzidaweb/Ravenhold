// What sort of thing an item is, and who can wear it.
import { SLOTS } from './bases.js';

const STACKING = new Set(['potion', 'stone', 'socket', 'book']);

// Counted, not gear.
export const isStack = item => STACKING.has(item?.slot);

// Can be worn.
export const isGear = item => !!item && SLOTS.includes(item.slot);

// The jewellery: its bonuses grow with the forge, and its base stats are Life and Mana.
export const isJewel = item => item?.slot === 'amulet' || item?.slot === 'ring';

export const canEquip = (item, cls, level) =>
  item && !isStack(item) && (item.cls === 'any' || item.cls === cls) && level >= item.lvl;
