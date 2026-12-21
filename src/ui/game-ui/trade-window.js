// Trading with another player (shared/sim/trade.js): a window in two halves, your offer on the left and theirs on the
// right, each with its gold and whether they've accepted. Put things in by right-clicking them in your bag (opened
// beside it) or dragging them onto your half; click one in your half to take it back.
import { esc } from './dom.js';
import { icon } from './icons.js';
import { cellHtml, cellItem } from './item-cells.js';
import { render } from './redraw.js';
import { syncSideBar } from './stats-panel.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bringToFront, placeWindow } from './window-frame.js';
import { characterWindow, close, toggle, tradeWindow } from './windows.js';

const OFFER_SIZE = 12;
const WAIT_MARGIN_MS = 30;

let acceptAllowedAt = 0; // Accept waits a moment after each change to the offers

export function setTrade(trade) {
  const wasTrading = !!uiState.trade;
  uiState.trade = trade;
  if (!trade) {
    endTrade(wasTrading);
    return;
  }
  acceptAllowedAt = performance.now() + (trade.wait || 0) * 1000;
  if (!wasTrading) openTradeWindow();
  render();
  renderTrade();
  if (trade.wait > 0) setTimeout(() => uiState.trade && renderTrade(), trade.wait * 1000 + WAIT_MARGIN_MS);
}

function endTrade(wasTrading) {
  tradeWindow.classList.remove('open');
  hideTip();
  if (!wasTrading) return;
  if (!uiState.isShopWide) {
    characterWindow.classList.remove('fw-hold');
    syncSideBar();
  }
  render();
}

// the stats panel would sit over the trade: it is tucked away, as beside the forge
function openTradeWindow() {
  close('w-vendor');
  characterWindow.classList.add('fw-hold');
  syncSideBar();
  tradeWindow.classList.add('open');
  placeWindow(tradeWindow);
  bringToFront(tradeWindow);
  if (!uiState.open.inv) toggle('inv');
}

export function renderTrade() {
  const trade = uiState.trade;
  if (!trade) return;
  const { mine, theirs, who } = trade;
  const page = tradeWindow.querySelector('.gwb');
  const typed = typedGold();
  tradeWindow.querySelector('.gwh span').textContent = `Trade with ${who}`;
  page.innerHTML = `<div class="tr-halves">${myHalfHtml(mine)}${theirHalfHtml(trade)}</div>
      <p class="tr-hint">Right-click items in your bag, or drag them here. Click one in your half to take it back. Any change takes both acceptances back.</p>
      ${buttonsHtml(mine)}`;
  bindOffers(page, mine.items, theirs.items);
  bindGoldInput(page.querySelector('.tr-gold input'), typed);
  page.querySelector('.tr-ok').onclick = () => send({ t: 'trade', op: 'ok', on: !mine.ok });
  page.querySelector('.tr-no').onclick = () => close('w-trade');
  dimOfferedItems(mine.items);
}

// what is being typed in the gold field, which a redraw mustn't eat
function typedGold() {
  const field = document.activeElement;
  return field?.closest?.('#w-trade .tr-gold') ? field.value : null;
}

function offerHtml(items, isMine) {
  const drop = isMine ? ' data-drop="ptrade"' : '';
  const cells = Array.from({ length: OFFER_SIZE }, (_, index) => {
    const full = items[index] ? ' full' : '';
    return `<div class="tr-c${full}"${drop} data-k="${index}">${cellHtml(items[index])}</div>`;
  });
  return `<div class="tr-grid"${drop}>${cells.join('')}</div>`;
}

function myHalfHtml({ items, gold, ok }) {
  const owned = uiState.me?.gold;
  return `<section class="tr-side me${ok ? ' ok' : ''}"><h4>You</h4>${offerHtml(items, true)}
    <label class="tr-gold"><i class="gold-ic">${icon('gold')}</i><input type="number" min="0" max="${
    owned || 0
  }" value="${gold}" step="1"><span>of ${owned ?? 0}</span></label>
    <div class="tr-st">${ok ? 'You have accepted' : 'Not accepted yet'}</div></section>`;
}

function theirHalfHtml({ theirs, who, lv: level }) {
  const { items, gold, ok } = theirs;
  return `<section class="tr-side them${ok ? ' ok' : ''}"><h4>${esc(who)} <small>level ${level}</small></h4>${offerHtml(
    items,
    false,
  )}
    <div class="tr-gold"><i class="gold-ic">${icon('gold')}</i><b>${gold}</b><span>gold</span></div>
    <div class="tr-st">${ok ? `${esc(who)} has accepted` : 'Not accepted yet'}</div></section>`;
}

function buttonsHtml(mine) {
  const mustWait = acceptAllowedAt > performance.now();
  let label = mustWait ? 'Look it over…' : 'Accept';
  if (mine.ok) label = 'Waiting…';
  return `<div class="tr-foot"><button class="tr-ok"${
    mustWait ? ' disabled' : ''
  }>${label}</button><button class="tr-no">Cancel</button></div>`;
}

function bindOffers(page, myItems, theirItems) {
  for (const cell of page.querySelectorAll('.me .tr-c.full')) {
    const item = myItems[+cell.dataset.k];
    bindItemTip(cell, item, 'inv');
    cell.onclick = () => {
      hideTip();
      send({ t: 'trade', op: 'take', uid: item.uid });
    };
  }
  for (const cell of page.querySelectorAll('.them .tr-c.full')) {
    bindItemTip(cell, theirItems[+cell.dataset.k], 'inv');
  }
}

function bindGoldInput(input, typed) {
  if (typed != null) {
    input.value = typed;
    input.focus();
  }
  input.onchange = () => send({ t: 'trade', op: 'gold', n: Math.max(0, Math.floor(+input.value || 0)) });
  // typing a number uses no skills
  input.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Enter') input.blur();
  };
}

// what you've offered stays in your bag until the exchange
function dimOfferedItems(items) {
  const offered = new Set(items.map(item => item.uid));
  for (const cell of characterWindow.querySelectorAll('[data-c="inv"]')) {
    cell.classList.toggle('intrade', offered.has(cellItem(cell)?.uid));
  }
}
