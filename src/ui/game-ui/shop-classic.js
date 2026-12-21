// The shops in Classic and High fantasy: a grid of goods, a click to buy.
import { bookStock } from '../../../shared/books.js';
import { beltCap, buyPrice } from '../../../shared/items.js';
import { cellHtml } from './item-cells.js';
import { potionStock } from './shop.js';
import { bindItemTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bindVendorTabs, goldLine, vendorTabs } from './vendor.js';

export function renderShopClassic(page, me) {
  const { vendor } = uiState;
  const list = shopStock(vendor, me);
  const cells = list.map((item, index) => goodHtml(item, index, me)).join('');
  page.innerHTML = `${vendor.id === 'smith' ? vendorTabs() : ''}<div class="vhint">${hintText(vendor, me)}</div>
    <div class="vgrid" data-drop="vendor">${
      cells || '<div class="vhint">Sold out — come back after your next level.</div>'
    }</div>
    ${goldLine(me)}`;
  if (vendor.id === 'smith') bindVendorTabs(page);
  for (const cell of page.querySelectorAll('.vcell')) {
    const index = +cell.dataset.i;
    bindItemTip(cell, list[index], 'buy');
    cell.addEventListener('click', () => send({ t: 'inv', op: 'buy', v: uiState.vendor.id, i: index }));
  }
}

function shopStock(vendor, me) {
  if (vendor.kind === 'books') return bookStock();
  return vendor.kind === 'potions' ? potionStock() : me.vendor;
}

function hintText(vendor, me) {
  const howTo = 'Click to buy · right-click or drag your items here to sell.';
  if (vendor.kind !== 'potions') return `Stock changes every time you gain a level. ${howTo}`;
  const healing = beltCap(me.equip, 'hp_potion');
  const mana = beltCap(me.equip, 'mp_potion');
  return `Potions and remedies. Your belt holds ${healing} healing and ${mana} mana potions; a bigger bottle becomes your size, and the potions you find come in it. ${howTo}`;
}

function goodHtml(item, index, me) {
  const isTooHigh = item.slot === 'potion' && me.level < item.lvl;
  const canBuy = me.gold >= buyPrice(item) && !isTooHigh;
  return `<div class="vcell${isTooHigh ? ' locked' : ''}" data-i="${index}">${cellHtml(item)}${
    isTooHigh ? `<i class="lockv">Lv ${item.lvl}</i>` : ''
  }<em class="${canBuy ? '' : 'bad'}">${buyPrice(item)}</em></div>`;
}
