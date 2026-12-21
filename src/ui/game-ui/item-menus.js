// The menus of a clicked item: in the bag, worn, in the stash, a Sealstone's choice of affix, and selling by dropping.
import { isLocked } from '../../../shared/item-lock.js';
import {
  AFFIXES,
  RARITY,
  STONES,
  affixTier,
  canEquip,
  isStack,
  itemName,
  randomAffixes,
  sellPrice,
} from '../../../shared/items.js';
import { CLASSES } from '../../../shared/skills.js';
import { lockMenuButton, lockMessage } from '../item-lock.js';
import { bindDropButton, dropButtonHtml, openMenu, unpin } from './click-menu.js';
import { esc } from './dom.js';
import { GLYPHS, glyph, icon } from './icons.js';
import { tierTag } from './item-tip.js';
import { flashItem } from './stone-aim.js';
import { hideTip, placeTip, setPinned, showItemTip, tip, tip2 } from './tips.js';
import { send, uiState } from './ui-state.js';
import { vendorWindow } from './windows.js';

// a comparison with what you wear that stays open beside the cell
function pinComparison(item, mode, cell) {
  const bounds = cell.getBoundingClientRect();
  const corner = { clientX: bounds.right - 10, clientY: bounds.top - 6 };
  unpin();
  showItemTip(item, corner, mode, true);
  tip.insertAdjacentHTML('beforeend', '<div class="thint">Click anywhere or press Esc to close</div>');
  placeTip(corner);
  setPinned(true);
  tip.classList.add('pinned');
  tip2.classList.add('pinned');
}

// the Sealstone's picker: which of the item's affixes to keep while the rest are rolled anew
export function sealPicker(from, to, item, event) {
  const keys = randomAffixes(item);
  // the server says why not
  if (!keys.length) {
    send({ t: 'inv', op: 'move', a: from, b: to });
    return;
  }
  const buttons = keys.map(
    key =>
      `<button data-a="${key}">${tierTag(affixTier(item, key))}${esc(AFFIXES[key].label(item.mods[key]))}</button>`,
  );
  const keep = key => {
    send({ t: 'inv', op: 'stone', a: from, b: to, key });
    flashItem(to, 'seal');
  };
  const actions = Object.fromEntries(keys.map(key => [key, () => keep(key)]));
  const title = `<div class="imhead" style="color:${STONES.seal.col}">Keep which affix?</div>`;
  openMenu(title + buttons.join(''), actions, event);
}

function whyNotWorn(item, me) {
  if (item.cls !== 'any' && item.cls !== me.cls) return `${CLASSES[item.cls]?.name || 'Another class'} only`;
  return item.lvl > me.level ? `Requires level ${item.lvl}` : "Can't be worn";
}

function equipButtonHtml(item, me) {
  const canWear = canEquip(item, me.cls, me.level);
  const isSwap = !!me.equip?.[item.slot];
  const label = isSwap ? 'Equip (swap with worn)' : 'Equip';
  return `<button data-a="eq"${canWear ? '' : ' disabled'}>${glyph(GLYPHS.helm)}${
    canWear ? label : whyNotWorn(item, me)
  }</button>`;
}

function compareButtonHtml(canCompare) {
  const label = canCompare ? 'Compare with current' : 'Nothing worn to compare';
  return `<button data-a="cmp"${canCompare ? '' : ' disabled'}>${glyph(GLYPHS.swords)}${label}</button>`;
}

// a piece of gear in the bag; `cell` is its element, where the comparison opens
export function itemMenu(item, { mode, cell, from }, event) {
  const me = uiState.me || {};
  const worn = me.equip?.[item.slot];
  const canCompare = !!worn && worn.uid !== item.uid;
  const locked = isLocked(item);
  const html =
    (shopIsOpen() ? sellButtonHtml(item) : '') +
    equipButtonHtml(item, me) +
    compareButtonHtml(canCompare) +
    lockMenuButton(item) +
    dropButtonHtml(locked ? 'Locked: unlock to drop' : undefined, locked);
  const actions = {
    sell: () => send({ t: 'inv', op: 'sell', v: uiState.vendor.id, i: from.i }),
    eq: () => send({ t: 'inv', op: 'equip', i: from.i }),
    cmp: () => pinComparison(item, mode, cell),
    lock: () => send(lockMessage(item, from)),
  };
  openMenu(html, actions, event);
  bindDropButton(item, from);
}

// Oswin's and Mira's shops (and the outposts' traders) buy from the bag; the server checks the player is beside them.
const shopIsOpen = () => uiState.vendor?.kind === 'gear' || uiState.vendor?.kind === 'potions';

function sellButtonHtml(item) {
  if (isLocked(item)) {
    return `<button data-a="sell" disabled>${icon('gold')}Locked: unlock to sell</button>`;
  }
  return `<button data-a="sell">${icon('gold')}Sell for ${sellPrice(item).toLocaleString('en-US')} gold</button>`;
}

// An item dropped on a shop's window: anywhere on it while its Shop tab shows (the forge and salvage tabs take drops
// of their own).
export const droppedOnShop = target =>
  shopIsOpen() && uiState.venTab !== 'forge' && uiState.venTab !== 'salvage' && vendorWindow.contains(target);

function whyNotSold(item) {
  if (isLocked(item)) return 'It is locked: unlock it to sell it';
  return item.slot === 'stone' || item.slot === 'socket' ? "This can't be sold" : '';
}

// "Sell X for N gold?" with Yes and No, by the pointer, before a dropped item is sold.
export function askToSell(item, from, event) {
  const color = RARITY[item.rarity | 0]?.color || '#e8dcc0';
  const name = `<span style="color:${color}">${esc(itemName(item))}</span>`;
  const price = `<b class="imprice">${sellPrice(item).toLocaleString('en-US')}</b>`;
  const why = whyNotSold(item);
  const refusal = `<div class="imhead">${name}</div><div class="imnote">${why}</div><button data-a="no">OK</button>`;
  const question = `<div class="imhead">Sell ${name} for ${price} gold?</div><button data-a="yes">${icon(
    'gold',
  )}Yes, sell it</button><button data-a="no">No</button>`;
  const actions = {
    yes: () => send({ t: 'inv', op: 'sell', v: uiState.vendor.id, i: from.i, uid: item.uid }),
    no: () => {},
  };
  hideTip();
  openMenu(why ? refusal : question, actions, event);
}

// A worn item: take it off, or put the padlock on or off without taking it off first.
export function wornMenu(item, event, from) {
  const actions = {
    off: () => send({ t: 'inv', op: 'unequip', slot: from.i }),
    lock: () => send(lockMessage(item, from)),
  };
  openMenu(`<button data-a="off">${glyph(GLYPHS.helm)}Take off</button>${lockMenuButton(item)}`, actions, event);
}

// An item in the stash: take it to the bag, or put the padlock on or off where it lies.
export function stashMenu(item, event, from) {
  const actions = {
    take: () => send({ t: 'inv', op: 'withdraw', tab: from.t, i: from.i }),
    lock: () => send(lockMessage(item, from)),
  };
  openMenu(`<button data-a="take">${glyph(GLYPHS.up)}Take to your bag</button>${lockMenuButton(item)}`, actions, event);
}
