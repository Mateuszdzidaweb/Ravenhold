// The stash: a chest that all of an account's characters share. Its first tab is free.
import { migrateGem } from '../gems.js';
import { RUNEBOUND } from '../looks.js';
import { SETS } from './sets.js';

export const STASH_SIZE = 48; // cells in a tab
export const STASH_TABS = 6;
export const STASH_TAB_COST = [0, 250, 1000, 3000, 8000, 20000]; // gold, for each tab

// Potions stay on the belt, and quest items with whoever carries them.
export const canStash = item => !!item && item.slot !== 'potion' && !item.qi;

// A stash as it was saved, or a new one: tabs of cells, each an item or null.
export function cleanStash(saved) {
  const savedTabs = Array.isArray(saved?.tabs) ? saved.tabs : [];
  const count = Math.max(1, Math.min(STASH_TABS, savedTabs.length));
  const tabs = Array.from({ length: count }, (_, tab) =>
    Array.from({ length: STASH_SIZE }, (__, cell) => {
      const item = savedTabs[tab]?.[cell];
      return item?.uid ? restoreItem(item) : null;
    }),
  );
  return { tabs, ver: 1 };
}

// An item from a save, brought up to date: the Runebound were Unique before they were a Legendary set, and gems had
// other names.
export function restoreItem(item) {
  const piece = item.rarity === 2 && RUNEBOUND[item.base];
  if (!piece || item.appearance !== piece.appearance) return migrateGem(item);
  if (item.set && item.set !== 'runebound') return item;
  if (item.name !== piece.name && !item.name?.startsWith(`${piece.name} of `)) return item;
  const { name, appearance } = piece;
  return { ...item, name, rarity: SETS.runebound.rarity, set: 'runebound', leg: appearance };
}
