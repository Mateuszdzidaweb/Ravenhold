// The market board (server/market.js): Hesper Vane's, in the Exchange. Three tabs: the Board (every listing, in any
// channel: a category, a lowest rarity, words, a sort, pages; Buy asks once more), Sell (right-click or drag an item
// from your bag, set a price) and Yours (your listings to take down, and the gold and items waiting for you, to
// collect). The server sends the view after every change (setMarket). Its HTML is in market-page.js.
import { sellPrice } from '../../../shared/items.js';
import { esc } from './dom.js';
import { cellItem } from './item-cells.js';
import { marketGold, marketHtml, sellerShare } from './market-page.js';
import { syncSideBar } from './stats-panel.js';
import { isDark } from './theme.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bringToFront, placeWindow } from './window-frame.js';
import { characterWindow, close, marketWindow, toggle } from './windows.js';

const SEARCH_DELAY_MS = 300;
const ASKING_FACTOR = 3; // the price offered first, times what Oswin would pay

const market = {
  tab: 'board',
  sel: null, // the item to sell: { i: its bag cell, uid }
  view: null, // what the server last sent
  confirm: null, // the listing whose Buy asks once more
  q: { cat: 'all', q: '', r: 0, sort: 'new', pg: 0 },
  price: '',
};

export function openMarket() {
  if (uiState.trade) return;
  close('w-vendor');
  uiState.mk = true;
  market.tab = 'board';
  market.sel = null;
  market.confirm = null;
  characterWindow.classList.add('fw-hold');
  syncSideBar();
  marketWindow.classList.add('open');
  placeWindow(marketWindow);
  bringToFront(marketWindow);
  if (!uiState.open.inv) toggle('inv');
  send({ t: 'market', op: 'open' });
  renderMarket();
}

export function setMarket(view) {
  market.view = view;
  market.q = { ...view.q };
  if (uiState.mk) renderMarket();
}

export function sellOnMarket(bagIndex) {
  const item = uiState.me?.inv?.[bagIndex];
  if (!item) return;
  market.tab = 'sell';
  market.sel = { i: bagIndex, uid: item.uid };
  market.price = String(Math.max(1, sellPrice(item) * ASKING_FACTOR));
  hideTip();
  renderMarket();
}

export function renderMarket() {
  const page = marketWindow.querySelector('.gwb');
  const me = uiState.me;
  if (!uiState.mk || !me) return;
  if (!market.view) {
    page.innerHTML = '<p class="mk-wait">Hesper Vane opens her ledger…</p>';
    return;
  }
  const typing = rememberTyping();
  page.innerHTML = marketHtml(market, me);
  if (typing) restoreTyping(page, typing);
  bindTabs(page);
  bindFilters(page);
  if (isDark) replaceSelects(page);
  bindListings(page);
  bindSale(page, me);
  bindCollect(page);
  dimItemForSale();
}

// a redraw mustn't eat what the player is typing
function rememberTyping() {
  const input = document.activeElement;
  if (!input?.closest?.('#w-market input')) return null;
  return { className: input.className, value: input.value, cursor: input.selectionStart };
}

// the search field has a class; the price field is found by its label
function restoreTyping(page, { className, value, cursor }) {
  const selector = className ? 'input.' + className.split(' ')[0] : '.mk-price input';
  const input = page.querySelector(selector);
  if (!input) return;
  input.value = value;
  input.focus();
  // (a number field has no cursor to set)
  try {
    input.setSelectionRange(cursor, cursor);
  } catch {}
}

function browse(change) {
  market.q = { ...market.q, ...change };
  market.confirm = null;
  send({ t: 'market', op: 'browse', q: market.q });
}

function showTab(tab) {
  market.tab = tab;
  market.confirm = null;
  renderMarket();
}

function bindTabs(page) {
  for (const button of page.querySelectorAll('.mk-tabs [data-tab]')) {
    button.onclick = () => showTab(button.dataset.tab);
  }
}

function bindFilters(page) {
  for (const button of page.querySelectorAll('[data-cat]')) {
    button.onclick = () => browse({ cat: button.dataset.cat, pg: 0 });
  }
  for (const button of page.querySelectorAll('[data-pg]')) {
    button.onclick = () => browse({ pg: market.q.pg + +button.dataset.pg });
  }
  const words = page.querySelector('.mk-q');
  if (!words) return;
  let timer = 0;
  words.onkeydown = event => event.stopPropagation();
  words.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => browse({ q: words.value, pg: 0 }), SEARCH_DELAY_MS);
  };
  const rarity = page.querySelector('.mk-r');
  rarity.onchange = () => browse({ r: +rarity.value, pg: 0 });
  const sort = page.querySelector('.mk-s');
  sort.onchange = () => browse({ sort: sort.value, pg: 0 });
}

// Dark fantasy: the rarity and sort lists as the board's own dropdowns (a gold-edged button and a dark list, the
// chosen line marked) instead of the browser's; the real select stays hidden underneath and still does the work
function replaceSelects(page) {
  for (const select of page.querySelectorAll('.mk-f2 select')) {
    const dropdown = document.createElement('div');
    dropdown.className = 'mk-dd';
    dropdown.innerHTML = dropdownHtml(select);
    select.after(dropdown);
    select.hidden = true;
    bindDropdown(page, dropdown, select);
  }
}

function dropdownHtml(select) {
  const chosen = select.options[select.selectedIndex]?.textContent || '';
  const lines = [...select.options].map((option, index) => {
    const isChosen = index === select.selectedIndex;
    return `<button type="button" data-i="${index}" class="${isChosen ? 'on' : ''}">${esc(
      option.textContent,
    )}</button>`;
  });
  const arrow = '<svg viewBox="0 0 12 12"><path d="M2.5 4.5 L6 8 L9.5 4.5"/></svg>';
  return `<button type="button" class="mk-ddb"><span>${esc(
    chosen,
  )}</span>${arrow}</button><div class="mk-ddl">${lines.join('')}</div>`;
}

function bindDropdown(page, dropdown, select) {
  dropdown.querySelector('.mk-ddb').onclick = () => {
    for (const other of page.querySelectorAll('.mk-dd.open')) {
      if (other !== dropdown) other.classList.remove('open');
    }
    dropdown.classList.toggle('open');
  };
  for (const line of dropdown.querySelectorAll('.mk-ddl button')) {
    line.onclick = () => {
      dropdown.classList.remove('open');
      if (+line.dataset.i === select.selectedIndex) return;
      select.selectedIndex = +line.dataset.i;
      select.dispatchEvent(new Event('change'));
    };
  }
}

function bindListings(page) {
  const listings = [...market.view.list, ...market.view.mine];
  for (const row of page.querySelectorAll('.mk-row')) {
    const listing = listings.find(other => other.id === +row.dataset.id);
    if (!listing) continue;
    bindItemTip(row.querySelector('.mk-c'), listing.item, 'inv');
    row.querySelector('.mk-b').onclick = () => pressListing(listing);
  }
}

// a listing's button: Manage or Take down for your own; Buy, then Confirm, for another player's
function pressListing(listing) {
  if (listing.mine && market.tab === 'board') return showTab('mine');
  if (listing.mine) {
    send({ t: 'market', op: 'cancel', id: listing.id });
    return;
  }
  if (market.confirm !== listing.id) {
    market.confirm = listing.id;
    renderMarket();
    return;
  }
  market.confirm = null;
  send({ t: 'market', op: 'buy', id: listing.id, price: listing.price });
}

function bindSale(page, me) {
  const cell = page.querySelector('.mk-si .mk-c');
  if (!cell) return;
  bindItemTip(cell, me.inv[market.sel.i], 'inv');
  const button = page.querySelector('.mk-list-b');
  const input = page.querySelector('.mk-price input');
  input.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Enter') button.click();
  };
  input.oninput = () => {
    const { view } = market;
    market.price = input.value;
    page.querySelector('.mk-get b').innerHTML = marketGold(sellerShare(Math.floor(+input.value || 0), view.cut));
    button.disabled = !(Math.floor(+input.value) >= 1) || view.mine.length >= view.max;
  };
  button.onclick = () => {
    const item = me.inv[market.sel.i];
    send({ t: 'market', op: 'list', i: market.sel.i, uid: item?.uid, price: Math.floor(+market.price) });
    market.sel = null;
    market.tab = 'mine';
    renderMarket();
  };
}

function bindCollect(page) {
  for (const cell of page.querySelectorAll('[data-ow]')) {
    bindItemTip(cell, market.view.owed.items[+cell.dataset.ow], 'inv');
  }
  const button = page.querySelector('.mk-col');
  if (button) button.onclick = () => send({ t: 'market', op: 'collect' });
}

// the item being sold is dimmed in the bag
function dimItemForSale() {
  const uid = market.tab === 'sell' && market.sel ? market.sel.uid : null;
  for (const cell of characterWindow.querySelectorAll('[data-c="inv"]')) {
    cell.classList.toggle('intrade', uid != null && cellItem(cell)?.uid === uid);
  }
}
