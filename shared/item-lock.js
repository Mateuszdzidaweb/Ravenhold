// Locked items: a padlock the player puts on an item so it can't be sold, salvaged, dropped, listed on the market or
// given up at the glamourer by accident. The server refuses those (shared/sim/items.js, server/market.js,
// shared/looks.js); trading and the stash still work, since those keep the item. Unlocking is one click in the bag.

export const isLocked = item => !!item?.locked;

// Stacks (potions, stones) merge and split, so a lock on them would not mean one thing: only single items lock.
// `isStack` comes from shared/items.js, passed in because items.js imports this file.
export const canLock = (item, isStack) => !!item && !isStack(item) && !item.qi;

export function setLocked(item, on) {
  if (on) item.locked = true;
  else delete item.locked;
}

// `action`: what the player tried, as a verb ("sell", "salvage", "drop").
export const lockedMessage = action => `That item is locked. Unlock it first to ${action} it`;
