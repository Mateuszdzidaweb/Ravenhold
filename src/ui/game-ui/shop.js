// The shops, Dark fantasy (Oswin's gear, Mira's potions and, on a dev server, the scribe's books): the stock on the left
// (filters, cards with a price), a sell area under it (drop an item from the bag to sell it),
// and the chosen item on the right (shop-item.js).
import { bookSkill, bookStock } from '../../../shared/books.js';
import { DEV_PRICE, devStock, liveGems } from '../../../shared/gems.js';
import { POTION_TIERS, RARITY, buyPrice, genPotion } from '../../../shared/items.js';
import { ACTIVE, CLASSES } from '../../../shared/skills.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { art } from './item-cells.js';
import { render } from './redraw.js';
import { cannotUse, chosenItemHtml, isTooHigh, shopName } from './shop-item.js';
import { bindItemTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bindVendorTabs, goldLine, vendorTabs } from './vendor.js';

export const shopView = { filter: 'all', sel: null };

const GEAR_FILTERS = [
  ['all', 'All', null],
  ['weapon', 'Weapons', 'sword1'],
  ['armour', 'Armour', 'shield'],
  ['acc', 'Accessories', 'amulet'],
];
const POTION_FILTERS = [
  ['all', 'All', null],
  ['hp', 'Healing', 'hp_potion'],
  ['mp', 'Mana', 'mp_potion'],
];
const BOOK_FILTERS = [
  ['all', 'All', null],
  ['warrior', 'Warrior', null],
  ['archer', 'Archer', null],
];
const ACCESSORIES = ['amulet', 'ring', 'belt'];
const POTION_COLOR = '#e8dcc0';

const sellsPotions = () => uiState.vendor.kind === 'potions';
const sellsBooks = () => uiState.vendor.kind === 'books';

export function renderShopDark(page, me) {
  const scroll = rememberScroll(page);
  const list = shopStock(me);
  const shown = list
    .map((item, index) => ({ item, index }))
    .filter(entry => shopView.filter === 'all' || shopKind(entry.item) === shopView.filter);
  const chosen = shown.find(entry => entryKey(entry) === shopView.sel) || shown[0] || null;
  shopView.sel = chosen ? entryKey(chosen) : null;
  page.innerHTML = shopHtml(me, { list, shown, chosen });
  if (uiState.vendor.id === 'smith') bindVendorTabs(page);
  restoreScroll(page, scroll);
  bindStock(page, list);
  bindBuy(page, chosen);
}

const stockKey = () => uiState.vendor.id + ':' + shopView.filter;

// a redraw of the same stock keeps how far the list and the chosen item's text were scrolled
function rememberScroll(page) {
  const grid = page.querySelector('.sh-grid');
  if (grid?.dataset.stock !== stockKey()) return { list: 0, details: 0 };
  const isSameItem = grid.dataset.selected === String(shopView.sel);
  return { list: grid.scrollTop, details: isSameItem ? page.querySelector('.sh-det')?.scrollTop || 0 : 0 };
}

function restoreScroll(page, scroll) {
  const grid = page.querySelector('.sh-grid');
  grid.dataset.stock = stockKey();
  grid.dataset.selected = String(shopView.sel);
  grid.scrollTop = scroll.list;
  const details = page.querySelector('.sh-det');
  if (details) details.scrollTop = scroll.details;
}

export const potionStock = () =>
  POTION_TIERS.flatMap((potionTier, index) => ['hp_potion', 'mp_potion'].map(base => genPotion(base, 1, index + 1)));

// On a dev server (uiState.dev, from the welcome message) Mira also has a test stock of gem sockets and skill gems,
// DEV_PRICE gold each, and the scribe one of every skill book.
function shopStock(me) {
  if (sellsBooks()) return bookStock();
  if (sellsPotions()) return [...potionStock(), ...(uiState.dev ? devStock() : [])];
  return me.vendor || [];
}

function shopKind(item) {
  if (item.slot === 'book') return ACTIVE[bookSkill(item)]?.cls;
  if (item.slot === 'potion') return item.base === 'hp_potion' ? 'hp' : 'mp';
  if (item.slot === 'gem' || item.slot === 'socket') return 'gem';
  if (item.slot === 'weapon') return 'weapon';
  return ACCESSORIES.includes(item.slot) ? 'acc' : 'armour';
}

// potions and books are chosen by place (they're made fresh), gear by uid (the stock changes)
const entryKey = ({ item, index }) => (sellsPotions() || sellsBooks() ? index : item.uid);

function filtersHtml() {
  let filters = GEAR_FILTERS;
  if (sellsBooks()) filters = BOOK_FILTERS;
  else if (sellsPotions()) filters = uiState.dev ? [...POTION_FILTERS, ['gem', 'Gems', null]] : POTION_FILTERS;
  const buttons = filters.map(([id, label, picture]) => {
    const isChosen = shopView.filter === id;
    return `<button data-f="${id}" class="${isChosen ? 'sel' : ''}">${picture ? icon(picture) : ''}${label}</button>`;
  });
  return `<div class="sh-filt">${buttons.join('')}</div>`;
}

const itemColor = item => (item.slot === 'potion' ? POTION_COLOR : RARITY[item.rarity | 0].color);

// what a card says when you can't use the item
function limitHtml(item, me) {
  if (!cannotUse(item, me)) return '';
  let limit = '';
  if (item.lvl > me.level) limit = 'Level ' + item.lvl;
  else if (item.cls !== 'any') limit = CLASSES[item.cls]?.name + ' only';
  return `<em class="lv">${limit}</em>`;
}

function cardHtml(entry, me) {
  const { item, index } = entry;
  const price = buyPrice(item);
  const isChosen = shopView.sel === entryKey(entry);
  const classes = (isChosen ? ' on' : '') + (isTooHigh(item, me) ? ' locked' : '');
  return `<div class="sh-card${classes}" data-i="${index}"><div class="sh-ic">${art(item)}</div>
    <div class="sh-tx"><b style="color:${itemColor(item)}">${esc(shopName(item))}</b>
    <span class="pr${me.gold >= price ? '' : ' bad'}">${icon('gold')}${price.toLocaleString('en-US')}</span>${limitHtml(
    item,
    me,
  )}</div></div>`;
}

function sellBoxHtml() {
  const what = sellsPotions() || sellsBooks() ? 'items' : 'equipment';
  return `<div class="sh-sell" data-drop="sellzone">
    <img class="pouch" src="/img/shop/pouch.webp" alt="" draggable="false">
    <div class="sh-st"><b>Sell ${what}</b><span>Drag an item from your bag onto the shop to sell it. Right-click one to sell it at once.</span></div></div>`;
}

function stockNote() {
  if (sellsBooks()) return `Every skill book, ${DEV_PRICE} gold each · test stock`;
  if (!sellsPotions()) return 'New stock when you gain a level';
  if (!uiState.dev) return 'Small, Medium and Large bottles';
  const gems = `both sockets and the ${liveGems().length} gems in play`;
  return `Small, Medium and Large bottles · test stock: ${gems}, ${DEV_PRICE} gold each`;
}

function shopHtml(me, { list, shown, chosen }) {
  const emptyText = list.length ? 'Nothing of that kind in stock.' : 'Sold out — come back after your next level.';
  const cards = shown.map(entry => cardHtml(entry, me)).join('');
  return `${uiState.vendor.id === 'smith' ? vendorTabs() : ''}<div class="sh-main">
    <div class="sh-left">
      <div class="sh-top"><h3>Merchant stock</h3><span>${stockNote()}</span></div>
      ${filtersHtml()}
      <div class="sh-grid">${cards || `<p class="sh-empty">${emptyText}</p>`}</div>
      ${sellBoxHtml()}
    </div>
    <div class="sh-right">${chosenItemHtml(chosen?.item, me, sellsPotions())}</div></div>
    ${goldLine(me)}`;
}

function bindStock(page, list) {
  for (const button of page.querySelectorAll('.sh-filt button')) {
    button.onclick = () => {
      shopView.filter = button.dataset.f;
      shopView.sel = null;
      render();
    };
  }
  for (const card of page.querySelectorAll('.sh-card')) {
    const index = +card.dataset.i;
    const item = list[index];
    bindItemTip(card, item, 'buy');
    card.addEventListener('click', () => {
      shopView.sel = entryKey({ item, index });
      render();
    });
  }
}

// Buying gear names the item's uid as well as its place, so a stock that changed meanwhile can't sell the wrong one.
function bindBuy(page, chosen) {
  const button = page.querySelector('.sh-buy');
  if (!button) return;
  const uid = sellsPotions() || sellsBooks() ? {} : { uid: chosen.item.uid };
  button.onclick = () => send({ t: 'inv', op: 'buy', v: uiState.vendor.id, i: chosen.index, ...uid });
}
