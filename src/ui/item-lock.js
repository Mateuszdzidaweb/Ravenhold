// The padlock on locked items (rules in shared/item-lock.js): the small badge on the item's picture, the tooltip line,
// and the Lock / Unlock entry in the bag's item menu.
import { canLock, isLocked } from '../../shared/item-lock.js';
import { isStack } from '../../shared/items.js';

const PADLOCK = '<svg viewBox="0 0 16 16" aria-hidden="true">'
  + '<path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/>'
  + '<rect x="2.5" y="7" width="11" height="8" rx="1.5" fill="currentColor"/></svg>';

export const lockBadgeHtml = item => isLocked(item) ? `<i class="ilock" title="Locked">${PADLOCK}</i>` : '';

export const lockTipHtml = item => isLocked(item)
  ? `<div class="tlock">${PADLOCK}Locked: can't be sold, salvaged or dropped</div>`
  : '';

// The menu button, or nothing for stacks (they can't be locked).
export function lockMenuButton(item) {
  if (!canLock(item, isStack)) return '';
  return `<button data-a="lock">${PADLOCK}${isLocked(item) ? 'Unlock' : 'Lock (can\'t be sold or salvaged)'}</button>`;
}

// `place`: where the item is, as the bag's moves name it ({c:'inv', i}; worn, {c:'eq', i: slot};
// in the stash, {c:'st', t: tab, i}).
export function lockMessage(item, place) {
  return { t: 'inv', op: 'lock', a: place, uid: item.uid, on: !isLocked(item) };
}
