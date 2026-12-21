// What the market board looks like: its three tabs as HTML. What the buttons do is in market-window.js.
import { RARITY, canStash, itemQuality, qualityTier, sellPrice } from '../../../shared/items.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { cellHtml } from './item-cells.js';
import { SLOT_NAME } from './shop-item.js';
import { isDark } from './theme.js';

// the category buttons' little pictures (Dark fantasy): a laurel, crossed swords, a shield, a pendant, a pouch
const CATEGORY_ICONS = {
  all: '<path d="M10 20 C4 17 3 9 7.5 4 M14 20 C20 17 21 9 16.5 4"/><ellipse class="lf" cx="5.2" cy="7" rx="1.3" ry="2.6" transform="rotate(-35 5.2 7)"/><ellipse class="lf" cx="4" cy="11.5" rx="1.3" ry="2.6" transform="rotate(-70 4 11.5)"/><ellipse class="lf" cx="5.2" cy="16" rx="1.3" ry="2.6" transform="rotate(-110 5.2 16)"/><ellipse class="lf" cx="18.8" cy="7" rx="1.3" ry="2.6" transform="rotate(35 18.8 7)"/><ellipse class="lf" cx="20" cy="11.5" rx="1.3" ry="2.6" transform="rotate(70 20 11.5)"/><ellipse class="lf" cx="18.8" cy="16" rx="1.3" ry="2.6" transform="rotate(110 18.8 16)"/>',
  weapon: '<path d="M4 4 L17 17 M20 4 L7 17 M15 19 L19 15 M5 15 L9 19"/>',
  armour: '<path d="M12 3 L19 6 Q19 15 12 21 Q5 15 5 6 Z M12 7 V17 M8.5 10 H15.5"/>',
  jewel: '<path d="M5 3 Q12 12 19 3"/><path d="M12 11 L15 15 L12 20 L9 15 Z"/>',
  other: '<path d="M9 5 H15 L13.5 8 Q20 11 19 17 Q18 21 12 21 Q6 21 5 17 Q4 11 10.5 8 Z"/>',
};

const MARKET_CATEGORIES = [
  ['all', 'All'],
  ['weapon', 'Weapons'],
  ['armour', 'Armour'],
  ['jewel', 'Jewellery'],
  ['other', 'Other'],
];

const SORTS = [
  ['new', 'Newest'],
  ['cheap', 'Cheapest'],
  ['dear', 'Dearest'],
];

const LIST_HEAD =
  '<div class="mk-th"><span>Item</span><span>Quality</span><span>Seller</span><span>Price</span><span></span></div>';

const MAGNIFIER =
  '<i class="mk-mag"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="M15 15 L21 21"/></svg></i>';

const KIND_NAMES = { gem: 'Skill gem', book: 'Skill book', stone: 'Stone' };

export const marketGold = amount => `<i class="gold-ic">${icon('gold')}</i>${(+amount).toLocaleString('en')}`;

// what a seller receives for a price, after Hesper Vane's share
export const sellerShare = (price, cut) => Math.floor(price * (1 - cut));

// the item you chose to sell, if it's still in the same bag cell
const itemToSell = (market, me) => {
  const item = market.sel && me.inv[market.sel.i];
  return item?.uid === market.sel?.uid ? item : null;
};

const nameHtml = item => `<b style="color:${RARITY[item.rarity || 0]?.color || '#ddd'}">${esc(item.name)}</b>`;

const kindHtml = item => {
  const level = item.lvl ? `Level ${item.lvl} · ` : '';
  return level + (SLOT_NAME[item.slot] || KIND_NAMES[item.slot] || 'Item');
};

function buyButtonHtml(listing, market, me) {
  const isAsking = market.confirm === listing.id;
  const label = isAsking ? 'Confirm' : 'Buy';
  const tooDear = me.gold < listing.price;
  if (!isDark) return `<button class="mk-b"${listing.mine || tooDear ? ' disabled' : ''}>${label}</button>`;
  if (listing.mine) return '<button class="mk-b mng">Manage listing</button>';
  return `<button class="mk-b${isAsking ? ' ask' : ''}"${tooDear ? ' disabled' : ''}>${label}</button>`;
}

// Dark fantasy: a listing's quality and seller in columns of their own
function darkRowHtml(listing, button) {
  const { item } = listing;
  const quality = itemQuality(item);
  const qualityClass = quality == null ? '' : 'q-' + qualityTier(quality);
  return `<div class="mk-row mk-t${listing.mine ? ' mine' : ''}" data-id="${listing.id}">
    <div class="mk-c">${cellHtml(item)}</div>
    <div class="mk-n">${nameHtml(item)}<small>${kindHtml(item)}</small></div>
    <div class="mk-q2 ${qualityClass}">${quality == null ? '–' : quality + '%'}</div>
    <div class="mk-w">${listing.mine ? '<i class="mk-you">You</i>' : esc(listing.who)}</div>
    <div class="mk-p">${marketGold(listing.price)}</div>${button}</div>`;
}

function classicRowHtml(listing, button, isOnBoard) {
  const { item } = listing;
  const seller = isOnBoard ? ` · ${listing.mine ? 'yours' : esc(listing.who)}` : '';
  return `<div class="mk-row${listing.mine ? ' mine' : ''}" data-id="${listing.id}">
    <div class="mk-c">${cellHtml(item)}</div>
    <div class="mk-n">${nameHtml(item)}<small>${kindHtml(item)}${seller}</small></div>
    <div class="mk-p">${marketGold(listing.price)}</div>${button}</div>`;
}

const boardRowHtml = (listing, market, me) => {
  const button = buyButtonHtml(listing, market, me);
  return isDark ? darkRowHtml(listing, button) : classicRowHtml(listing, button, true);
};

const ownRowHtml = listing => {
  const button = '<button class="mk-b down">Take down</button>';
  return isDark ? darkRowHtml(listing, button) : classicRowHtml(listing, button, false);
};

const optionHtml = (value, label, isSelected) =>
  `<option value="${value}"${isSelected ? ' selected' : ''}>${label}</option>`;

function filtersHtml(search) {
  const categories = MARKET_CATEGORIES.map(([id, label]) => {
    const picture = isDark ? `<svg viewBox="0 0 24 24">${CATEGORY_ICONS[id]}</svg>` : '';
    return `<button data-cat="${id}" class="${search.cat === id ? 'on' : ''}">${picture}${label}</button>`;
  });
  const rarities = RARITY.map((rarity, index) =>
    optionHtml(index, index ? rarity.name + ' and better' : 'Any rarity', search.r === index),
  );
  const sorts = SORTS.map(([id, label]) => optionHtml(id, label, search.sort === id));
  const hint = isDark ? 'Search items or sellers' : 'Search names or sellers';
  return `<div class="mk-f"><div class="mk-cats">${categories.join('')}</div>
    <div class="mk-f2">${isDark ? MAGNIFIER : ''}<input class="mk-q" placeholder="${hint}" value="${esc(
    search.q,
  )}" maxlength="40"><select class="mk-r">${rarities.join('')}</select>
    <select class="mk-s">${sorts.join('')}</select></div></div>`;
}

function pagerHtml(search, view) {
  const back = `<button data-pg="-1"${search.pg <= 0 ? ' disabled' : ''}>‹</button>`;
  const next = `<button data-pg="1"${search.pg >= view.pages - 1 ? ' disabled' : ''}>›</button>`;
  const page = `Page ${search.pg + 1} of ${view.pages}`;
  if (!isDark) return `<div class="mk-pg">${back}<span>${page} · ${view.n} for sale</span>${next}</div>`;
  const count = `${view.n} listing${view.n === 1 ? '' : 's'}`;
  return `<div class="mk-pg mk-foot"><span>${count}</span><span class="mk-pn">${back}${page}${next}</span></div>`;
}

function emptyBoardText(search, view) {
  if (view.n) return '';
  const isFiltered = search.q || search.r || search.cat !== 'all';
  return isFiltered ? 'Nothing on the board matches.' : 'The board is empty. Be the first to sell something.';
}

function boardHtml(market, me) {
  const { view, q: search } = market;
  const rows = view.list.map(listing => boardRowHtml(listing, market, me)).join('');
  return `${filtersHtml(search)}
    ${isDark ? LIST_HEAD : ''}<div class="mk-list">${
    rows || `<p class="mk-none">${emptyBoardText(search, view)}</p>`
  }</div>
    ${pagerHtml(search, view)}`;
}

function saleHtml(item, market) {
  const { view } = market;
  const price = Math.floor(+market.price || 0);
  const canSell = canStash(item);
  const isBlocked = !canSell || price < 1 || view.mine.length >= view.max;
  const share = marketGold(sellerShare(price, view.cut));
  const cut = Math.round(view.cut * 100);
  return `<div class="mk-si"><div class="mk-c big" data-drop="mksell">${cellHtml(item)}</div><div><b style="color:${
    RARITY[item.rarity || 0]?.color
  }">${esc(item.name)}</b><small>${item.lvl ? `Level ${item.lvl}` : ''}${
    canSell ? '' : " · can't be sold here"
  }</small></div></div>
    <label class="mk-price">Price <input type="number" min="1" step="1" value="${esc(market.price)}"> gold</label>
    <p class="mk-get">You receive <b>${share}</b> when it sells (Hesper Vane keeps ${cut}%). Oswin would pay ${marketGold(
    sellPrice(item),
  )}.</p>
    <button class="mk-list-b"${isBlocked ? ' disabled' : ''}>Put it on the board</button>`;
}

const sellHintHtml = view =>
  `<p class="mk-hint" data-drop="mksell">Right-click an item in your bag, or drag it here, to sell it.<br>It waits on the board for ${view.days} days, for players in every channel, even while you're away. The gold waits for you here.</p>`;

function sellHtml(market, me) {
  const item = itemToSell(market, me);
  return `<div class="mk-sell" data-drop="mksell">${item ? saleHtml(item, market) : sellHintHtml(market.view)}</div>`;
}

// how many kinds of things wait to be collected
const waitingCount = view => (view.owed.gold > 0 ? 1 : 0) + view.owed.items.length;

function waitingHtml(view) {
  if (!waitingCount(view)) return '<p class="mk-none">Nothing waits for you.</p>';
  const gold = view.owed.gold ? `<span class="mk-og">${marketGold(view.owed.gold)}</span>` : '';
  const items = view.owed.items.map((item, index) => `<div class="mk-c" data-ow="${index}">${cellHtml(item)}</div>`);
  return `<h4>Waiting for you</h4><div class="mk-ow">${gold}${items.join(
    '',
  )}</div><button class="mk-col">Collect</button>`;
}

function mineHtml(view) {
  const rows = view.mine.map(ownRowHtml).join('');
  return `<div class="mk-owed">${waitingHtml(view)}</div>
    <h4 class="mk-h">On the board <small>${view.mine.length} of ${view.max}</small></h4>${
    isDark && rows ? LIST_HEAD : ''
  }<div class="mk-list">${rows || '<p class="mk-none">You have nothing on the board.</p>'}</div>`;
}

function tabsHtml(market, me) {
  const { view } = market;
  const dot = waitingCount(view) ? '<i class="mk-dot"></i>' : '';
  const count = ` <small>${view.mine.length}/${view.max}</small>${dot}`;
  const tabs = [
    ['board', isDark ? 'Browse' : 'Board'],
    ['sell', 'Sell'],
    ['mine', (isDark ? 'My listings' : 'Yours') + count],
  ];
  const buttons = tabs.map(
    ([id, label]) => `<button data-tab="${id}" class="${market.tab === id ? 'on' : ''}">${label}</button>`,
  );
  const gold = marketGold(me.gold) + (isDark ? ' <small>Gold</small>' : '');
  return `<div class="mk-tabs">${buttons.join('')}<span class="mk-gold">${gold}</span></div>`;
}

export function marketHtml(market, me) {
  const tabs = tabsHtml(market, me);
  if (market.tab === 'board') return tabs + boardHtml(market, me);
  if (market.tab === 'sell') return tabs + sellHtml(market, me);
  return tabs + mineHtml(market.view);
}
