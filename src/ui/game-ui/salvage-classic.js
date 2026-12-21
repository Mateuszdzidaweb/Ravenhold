// The Salvage tab at Oswin's in Classic and High fantasy: the gear in your bag, each with what it gives. Click to break
// it down (Unique and Legendary ask twice), or all Normal and Rare at once.
import { MATS, salvageYield } from '../../../shared/items.js';
import { icon } from './icons.js';
import { cellHtml } from './item-cells.js';
import { render } from './redraw.js';
import { salvageable } from './salvage.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bindVendorTabs, goldLine, vendorTabs } from './vendor.js';

const CONFIRM_TIME_MS = 3000;
const ASK_FROM_RARITY = 2; // Unique

const plural = count => (count > 1 ? 's' : '');

export function renderSalvageClassic(page, me) {
  const list = salvageable(me);
  const easy = list.filter(({ item }) => item.rarity < ASK_FROM_RARITY);
  const cells = list.map(cellWithYieldHtml).join('');
  page.innerHTML = `${vendorTabs()}<div class="vhint">Oswin breaks gear down into <b>${
    MATS.scrap.name
  }</b>; Unique and Legendary gear can also give up a <b>${
    MATS.gstone.name
  }</b>. Forging needs them. Equipped gear is never touched.</div>
    <div class="vgrid salv">${cells || '<div class="vhint">Nothing to salvage in your bag.</div>'}</div>
    <button class="sall"${easy.length ? '' : ' disabled'}>${allLabel(easy)}</button>
    ${resultHtml()}
    ${goldLine(me)}`;
  bindVendorTabs(page);
  for (const cell of page.querySelectorAll('.vgrid.salv .vcell')) {
    const index = +cell.dataset.i;
    bindItemTip(cell, me.inv[index], 'inv');
    cell.addEventListener('click', () => salvageOne(me.inv[index], index));
  }
  page.querySelector('.sall').addEventListener('click', salvageAll);
}

function cellWithYieldHtml({ item, index }) {
  const { scrap, gstone, chance } = salvageYield(item);
  const isAsking = uiState.salvAsk === item.uid;
  const stones = [gstone, chance && `${Math.round(chance * 100)}%`].filter(Boolean).join('+');
  return `<div class="vcell${isAsking ? ' ask' : ''}" data-i="${index}">${cellHtml(item)}<em class="sy">${scrap}${
    stones ? `<i>+${stones}</i>` : ''
  }</em>${isAsking ? '<i class="sask">Again to salvage</i>' : ''}</div>`;
}

function allLabel(easy) {
  const count = easy.length;
  if (uiState.salvAll) return `Click again: salvage ${count} item${plural(count)}`;
  const scrap = easy.reduce((sum, { item }) => sum + salvageYield(item).scrap, 0);
  return `Salvage all Normal and Rare (${count}) · ${icon('scrap')} ${scrap}`;
}

function resultHtml() {
  const result = uiState.salvRes;
  if (!result) return '';
  const stones = result.gstone ? `, +${result.gstone} ${MATS.gstone.name}${plural(result.gstone)}` : '';
  return `<div class="fres ok">Salvaged ${result.n} item${plural(result.n)}: +${result.scrap} ${
    MATS.scrap.name
  }${stones}</div>`;
}

function salvageOne(item, index) {
  hideTip();
  if (item.rarity >= ASK_FROM_RARITY && uiState.salvAsk !== item.uid) {
    uiState.salvAsk = item.uid;
    render();
    return;
  }
  uiState.salvAsk = null;
  send({ t: 'inv', op: 'salvage', i: index });
}

function salvageAll() {
  if (uiState.salvAll) {
    uiState.salvAll = false;
    send({ t: 'inv', op: 'salvageAll' });
    return;
  }
  uiState.salvAll = true;
  render();
  setTimeout(() => {
    uiState.salvAll = false;
    render();
  }, CONFIRM_TIME_MS);
}
