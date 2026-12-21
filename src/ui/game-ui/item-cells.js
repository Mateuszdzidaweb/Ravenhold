// An item in a cell of the bag, the equipment or the stash: its picture and marks, and what the mouse does with it.
import { bookSkill } from '../../../shared/books.js';
import { GEMS, SOCKETS, gemGradeName, gemId, isGem, isSocketItem } from '../../../shared/gems.js';
import { STONES, isStack, itemQuality, potionTier, qualityTier, upOf } from '../../../shared/items.js';
import { itemPictureUrl } from '../../render/item-models.js';
import { lockBadgeHtml } from '../item-lock.js';
import { closeMenu, unpin } from './click-menu.js';
import { startDrag } from './drag.js';
import { bookMenu, gemMenu } from './gem-menus.js';
import { BOOK_COLOR, icon, skillIcon } from './icons.js';
import { itemMenu, stashMenu, wornMenu } from './item-menus.js';
import { ALWAYS_COMPARES } from './item-tip.js';
import { sellOnMarket } from './market-window.js';
import { render } from './redraw.js';
import { stoneMenu } from './stone-aim.js';
import { hideTip, placeTip, showItemTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { glamour } from './windows.js';

export const SLOT_LABEL = {
  weapon: 'Weapon',
  offhand: 'Shield',
  helmet: 'Helmet',
  body: 'Body',
  gloves: 'Gloves',
  boots: 'Boots',
  legs: 'Legs',
  amulet: 'Necklace',
  ring: 'Ring',
  belt: 'Belt',
};

// A cell's place, as the server knows it: { c: 'inv' | 'eq' | 'st', i: its index or slot, t: the stash tab }.
export function cellPlace({ dataset }) {
  if (dataset.c === 'st') return { c: 'st', t: +dataset.t, i: +dataset.i };
  return { c: dataset.c, i: dataset.c === 'inv' ? +dataset.i : dataset.i };
}

export function cellItem(cell) {
  const { c, i, t } = cellPlace(cell);
  const me = uiState.me;
  if (c === 'eq') return me.equip[i];
  return c === 'st' ? me.stash?.[t]?.[i] : me.inv[i];
}

// bottle sizes: small, medium, large
export const potionIcon = (base, tier) => icon(base + (tier > 1 ? tier : ''));

const pictureHtml = url => `<img src="${url}" alt="" draggable="false">`;

// weapons and shields show a picture rendered from their Blender model (the look follows the item tier); the rest keep
// drawn icons
export function art(item) {
  if (item.slot === 'book') return `<span class="bookic"><i>${skillIcon(bookSkill(item))}</i></span>`;
  if (item.slot === 'potion') return potionIcon(item.base, potionTier(item));
  if (item.slot === 'stone') return pictureHtml(`/img/items/${item.base}stone.png`);
  if (isGem(item)) return `${pictureHtml(`/img/items/${item.base}.png`)}<i class="grade">${gemGradeName(item)}</i>`;
  if (isSocketItem(item)) return pictureHtml(`/img/items/${item.base}.png`);
  const url = itemPictureUrl(item, uiState.me?.cls);
  return url ? pictureHtml(url) : icon(item.base);
}

// the item's quality, bottom right
function qualityBadgeHtml(item) {
  const quality = itemQuality(item);
  return quality == null ? '' : `<i class="iq q-${qualityTier(quality)}">${quality}%</i>`;
}

// stones, sockets, books and gems have their own colour round the cell: [class, colour]
function specialLook(item) {
  if (item.slot === 'stone') return ['stone', STONES[item.base]?.col];
  if (item.slot === 'socket') return ['stone', SOCKETS[item.base]?.col];
  if (item.slot === 'book') return ['stone', BOOK_COLOR];
  return isGem(item) ? ['gem', GEMS[gemId(item)].col] : null;
}

export function cellHtml(item) {
  if (!item) return '';
  const look = specialLook(item);
  const attributes = look ? ` ${look[0]}" style="--sc:${look[1]}"` : '"';
  const badge = item.qty > 1 ? `<b>${item.qty}</b>` : qualityBadgeHtml(item);
  const upgrade = upOf(item) ? `<u class="up">+${upOf(item)}</u>` : '';
  return `<div class="it r${item.rarity}${attributes}>${art(item)}${badge}${upgrade}${lockBadgeHtml(item)}</div>`;
}

// `from` is the cell's place (cellPlace), `mode` where the tooltip says the item is
export function bindItemCell(cell, item, from, mode) {
  if (!item) return;
  cell.addEventListener('pointerenter', event => showItemTip(item, event, wouldSell(from) ? 'sell' : mode));
  cell.addEventListener('pointermove', placeTip);
  cell.addEventListener('pointerleave', hideTip);
  const openMenu = menuFor(item, { mode, cell, from });
  const onClick = event => {
    hideTip();
    openMenu(event);
  };
  cell.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    startDrag(event, { from, item, onClick: openMenu ? onClick : null }, cellHtml(item));
  });
  cell.addEventListener('contextmenu', event => {
    event.preventDefault();
    closeMenu();
    unpin();
    hideTip();
    sendAcross(item, from);
  });
}

const wouldSell = from =>
  uiState.vendor && uiState.vendor.kind !== 'stash' && uiState.venTab !== 'forge' && from.c === 'inv';

// the menu a click on the item opens (Dark fantasy), or null
function menuFor(item, { mode, cell, from }) {
  if (ALWAYS_COMPARES) return null;
  if (from.c === 'eq') return event => wornMenu(item, event, from);
  if (from.c === 'st') return isStack(item) ? null : event => stashMenu(item, event, from);
  if (isGem(item) || isSocketItem(item)) return event => gemMenu(item, event, from);
  if (item.slot === 'book') return event => bookMenu(item, event, from);
  if (item.slot === 'stone') return event => stoneMenu(item, event, from);
  return isStack(item) ? null : event => itemMenu(item, { mode, cell, from }, event);
}

// a right-click sends the item to whatever is open: a trade, the market, the anvil, the glamourer, the stash, a shop
function sendAcross(item, from) {
  const { vendor } = uiState;
  const isInBag = from.c === 'inv';
  if (uiState.trade && isInBag) return send({ t: 'trade', op: 'put', i: from.i });
  if (uiState.mk && isInBag) return sellOnMarket(from.i);
  if (vendor && uiState.venTab === 'forge') return putOnAnvil(item);
  if (vendor?.kind === 'looks') {
    if (glamour.pick(item)) render();
    return;
  }
  if (from.c === 'eq') return send({ t: 'inv', op: 'unequip', slot: from.i });
  if (from.c === 'st') return send({ t: 'inv', op: 'withdraw', tab: from.t, i: from.i });
  if (vendor?.kind === 'stash') return send({ t: 'inv', op: 'deposit', i: from.i, tab: uiState.stTab | 0 });
  if (vendor) return send({ t: 'inv', op: 'sell', v: vendor.id, i: from.i });
  return send({ t: 'inv', op: 'equip', i: from.i });
}

export function putOnAnvil(item) {
  if (item.slot === 'stone') return;
  uiState.forge = { uid: item.uid, res: null };
  render();
}
