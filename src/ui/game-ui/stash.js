// The stash (rules in shared/items.js and Sim): tabs of STASH_SIZE cells, shared by an account's characters. Drag between
// it and the bag, or right-click to send an item across. More tabs cost gold.
import { STASH_SIZE, STASH_TABS, STASH_TAB_COST } from '../../../shared/items.js';
import { icon } from './icons.js';
import { bindItemCell, cellHtml, cellPlace } from './item-cells.js';
import { render } from './redraw.js';
import { send, uiState } from './ui-state.js';
import { goldLine } from './vendor.js';

export function renderStash(page, me) {
  const tabs = me.stash || [new Array(STASH_SIZE).fill(null)];
  const shownTab = Math.max(0, Math.min(uiState.stTab | 0, tabs.length - 1));
  uiState.stTab = shownTab;
  const items = tabs[shownTab] || [];
  const cells = items.map(
    (item, index) => `<div class="cell" data-c="st" data-t="${shownTab}" data-i="${index}">${cellHtml(item)}</div>`,
  );
  page.innerHTML = `<div class="vtabs st-tabs">${tabButtonsHtml(tabs, shownTab)}${buyTabHtml(tabs, me)}</div>
    <div class="vhint">Shared by all your characters. Drag items across, or right-click to send one to the bag or back. Potions stay on your belt. <b>${
      items.filter(Boolean).length
    } / ${STASH_SIZE}</b></div>
    <div class="bag stash">${cells.join('')}</div>
    ${goldLine(me)}`;
  bindTabs(page);
  for (const cell of page.querySelectorAll('.cell')) {
    bindItemCell(cell, items[+cell.dataset.i], cellPlace(cell), 'stash');
  }
}

function tabButtonsHtml(tabs, shownTab) {
  const buttons = tabs.map((items, index) => {
    const used = items.filter(Boolean).length;
    const selected = index === shownTab ? 'sel' : '';
    return `<button data-t="${index}" class="${selected}" title="${used} / ${STASH_SIZE}">${index + 1}</button>`;
  });
  return buttons.join('');
}

// the button for one more tab; it asks once before it takes the gold
function buyTabHtml(tabs, me) {
  if (tabs.length >= STASH_TABS) return '';
  const cost = STASH_TAB_COST[tabs.length];
  const price = cost.toLocaleString('en-US');
  const classes = `st-buy${uiState.stBuy ? ' ask' : ''}${me.gold < cost ? ' bad' : ''}`;
  const label = uiState.stBuy ? `Buy for ${price}?` : `+ ${icon('gold')}${price}`;
  return `<button class="${classes}" title="Buy another tab">${label}</button>`;
}

function bindTabs(page) {
  for (const button of page.querySelectorAll('.st-tabs button[data-t]')) {
    button.onclick = () => {
      uiState.stTab = +button.dataset.t;
      uiState.stBuy = false;
      render();
    };
  }
  page.querySelector('.st-buy')?.addEventListener('click', () => {
    if (!uiState.stBuy) {
      uiState.stBuy = true;
      render();
      return;
    }
    uiState.stBuy = false;
    send({ t: 'inv', op: 'stashTab' });
  });
}
