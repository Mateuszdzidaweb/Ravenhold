// The Salvage tab at Oswin's, Dark fantasy (rules in shared/items.js salvageYield, done on the server): choose items on
// the left (filters by rarity, Select Normal & Rare, Clear), see on the right what they'd give, then Salvage (a second
// click to confirm: they're destroyed). The server takes [bag index, uid] pairs (Sim invOp 'salvageList'), so a changed
// bag can't cost the wrong item. Worn gear isn't in the bag, so it's never offered.
import { MATS, RARITY, canSalvage, itemName, itemQuality, salvageYield } from '../../../shared/items.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { art } from './item-cells.js';
import { render } from './redraw.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bindVendorTabs, goldLine, vendorTabs } from './vendor.js';

const FILTERS = [
  ['all', 'All'],
  ['0', 'Normal'],
  ['1', 'Rare'],
  ['2', 'Unique'],
  ['3', 'Legendary'],
];
const PICTURES_SHOWN = 3; // of the chosen items, above the preview
const CONFIRM_TIME_MS = 4000;

const salvage = { chosen: new Set(), filter: 'all', isConfirming: false, confirmTimer: 0 };

// the gear in the bag that can be broken down, with its place in the bag
export const salvageable = me => me.inv.map((item, index) => ({ item, index })).filter(entry => canSalvage(entry.item));

const isChosen = ({ item }) => salvage.chosen.has(item.uid);
const isNormalOrRare = ({ item }) => item.rarity <= 1;
const plural = count => (count > 1 ? 's' : '');

export function renderSalvageDark(page, me) {
  const list = salvageable(me);
  forgetMissing(list);
  const shown = salvage.filter === 'all' ? list : list.filter(({ item }) => (item.rarity | 0) === +salvage.filter);
  const chosen = list.filter(isChosen);
  const easy = list.filter(isNormalOrRare);
  page.innerHTML = `${vendorTabs()}<div class="sv-main">
    ${pickerHtml(list, shown, easy)}
    <div class="sv-side">${sceneHtml(chosen)}${previewHtml(chosen)}</div></div>
    ${goldLine(me)}`;
  bindVendorTabs(page);
  bindPicker(page, me, easy);
  page.querySelector('.sv-go').onclick = () => pressSalvage(chosen);
}

// chosen items that were salvaged, sold or moved away meanwhile
function forgetMissing(list) {
  for (const uid of [...salvage.chosen]) {
    if (!list.some(({ item }) => item.uid === uid)) salvage.chosen.delete(uid);
  }
}

function cardHtml(entry) {
  const { item, index } = entry;
  const quality = itemQuality(item);
  const isOn = isChosen(entry);
  const rarity = item.rarity | 0;
  return `<div class="sv-card r${rarity}${isOn ? ' on' : ''}" data-i="${index}">${
    isOn ? '<i class="ck">✓</i>' : ''
  }<div class="sv-ic">${art(item)}</div><b style="color:${RARITY[rarity].color}">${esc(itemName(item))}</b>${
    quality == null ? '' : `<small>${quality}%</small>`
  }</div>`;
}

function pickerHtml(list, shown, easy) {
  const filters = FILTERS.map(
    ([id, label]) => `<button data-f="${id}" class="f${id}${salvage.filter === id ? ' sel' : ''}">${label}</button>`,
  );
  const emptyText = list.length ? 'No items of that rarity in your bag.' : 'Nothing to salvage in your bag.';
  const cards = shown.map(cardHtml).join('');
  const verb = areAllChosen(easy) ? 'Deselect' : 'Select';
  return `<div class="sv-pick">
    <h3>Choose equipment</h3><p class="sv-sub">Select items to see what salvaging them gives.</p>
    <div class="sv-filt">${filters.join('')}</div>
    <p class="sv-note">${icon('shield')}Equipped items are excluded.</p>
    <div class="sv-grid">${cards || `<p class="sv-empty">${emptyText}</p>`}</div>
    <div class="sv-btns"><button class="sv-easy"${
      easy.length ? '' : ' disabled'
    }>${verb} Normal &amp; Rare</button><button class="sv-clear"${
    salvage.chosen.size ? '' : ' disabled'
  }>Clear selection</button></div></div>`;
}

const areAllChosen = list => list.length > 0 && list.every(isChosen);

// the chosen items' pictures, turning into scrap
function sceneHtml(chosen) {
  const pictures = chosen
    .slice(0, PICTURES_SHOWN)
    .map(({ item }) => `<div class="sv-fi r${item.rarity | 0}">${art(item)}</div>`);
  const more = chosen.length - PICTURES_SHOWN;
  if (more > 0) pictures.push(`<div class="sv-fi more">+${more}</div>`);
  if (!chosen.length) pictures.push('<div class="sv-fi none"></div>');
  return `<div class="sv-scene"><div class="sv-flow">${pictures.join(
    '',
  )}<i class="sv-arrow">➜</i><div class="sv-fi out">${icon('scrap')}</div></div></div>`;
}

// the Golden Stones the chosen items give: the sure ones, and the chances of more
function stonesHtml(chosen) {
  const yields = chosen.map(({ item }) => salvageYield(item));
  const sure = yields.reduce((sum, { gstone }) => sum + gstone, 0);
  const chances = yields.map(({ chance }) => chance).filter(chance => chance > 0);
  if (!chosen.length) return '<span class="dim">—</span>';
  if (!sure && !chances.length) return '<span class="dim">None from the selected gear</span>';
  const sureHtml = sure ? `<b>+${sure}</b>` : '';
  if (!chances.length) return sureHtml;
  const average = Math.round((chances.reduce((sum, chance) => sum + chance, 0) / chances.length) * 100);
  const one = `a ${average}% chance of ${sure ? 'one more' : 'one'}`;
  const several = `up to ${chances.length} more, ${average}% chance each`;
  return `${sureHtml}<span class="dim">${sure ? ' and ' : ''}${chances.length === 1 ? one : several}</span>`;
}

function buttonLabel(count) {
  if (salvage.isConfirming) return `Confirm: destroy ${count} item${plural(count)}`;
  return `Salvage ${count || ''} item${count === 1 ? '' : 's'}`;
}

function resultHtml(count) {
  const result = uiState.salvRes;
  if (result) {
    const stones = `<b class="g">+${result.gstone} ${MATS.gstone.name}${plural(result.gstone)}</b>`;
    return `<p class="sv-done">Salvaged ${result.n} item${plural(result.n)}: <b>+${result.scrap} ${
      MATS.scrap.name
    }</b>${result.gstone ? `, ${stones}` : ''}</p>`;
  }
  let text = 'Review, then confirm before salvaging.';
  if (!count) text = 'Choose items on the left.';
  else if (salvage.isConfirming) text = 'Click again to destroy them for good.';
  return `<p class="sv-fine">${text}</p>`;
}

function previewHtml(chosen) {
  const count = chosen.length;
  const scrap = chosen.reduce((sum, { item }) => sum + salvageYield(item).scrap, 0);
  return `<div class="sv-prev">
    <h3>Salvage preview</h3><p class="sv-sub">${
      count ? `${count} item${plural(count)} selected.` : 'No items selected.'
    }</p>
    <div class="sv-row">${icon('scrap')}<span>${
    MATS.scrap.name
  }</span><b>+${scrap}</b><em class="tag">Guaranteed</em></div>
    <div class="sv-row">${icon('gstone')}<span>${MATS.gstone.name}s</span><span class="gv">${stonesHtml(
    chosen,
  )}</span></div>
    ${count ? '<div class="sv-warn">⚠ Selected items will be permanently destroyed.</div>' : ''}
    <button class="sv-go${salvage.isConfirming ? ' ask' : ''}"${count ? '' : ' disabled'}>${icon('scrap')}${buttonLabel(
    count,
  )}</button>
    ${resultHtml(count)}</div>`;
}

function choose(uid, isOn) {
  if (isOn) salvage.chosen.add(uid);
  else salvage.chosen.delete(uid);
}

function redrawAfterChoice() {
  salvage.isConfirming = false;
  uiState.salvRes = null;
  render();
}

function bindPicker(page, me, easy) {
  for (const button of page.querySelectorAll('.sv-filt button')) {
    button.onclick = () => {
      salvage.filter = button.dataset.f;
      render();
    };
  }
  for (const card of page.querySelectorAll('.sv-card')) {
    const item = me.inv[+card.dataset.i];
    bindItemTip(card, item, 'inv');
    card.addEventListener('click', () => {
      choose(item.uid, !salvage.chosen.has(item.uid));
      redrawAfterChoice();
    });
  }
  // Normal and Rare all chosen: the button lets go of them
  const chooseEasy = !areAllChosen(easy);
  page.querySelector('.sv-easy').onclick = () => {
    for (const { item } of easy) choose(item.uid, chooseEasy);
    redrawAfterChoice();
  };
  page.querySelector('.sv-clear').onclick = () => {
    salvage.chosen.clear();
    salvage.isConfirming = false;
    render();
  };
}

function pressSalvage(chosen) {
  if (!chosen.length) return;
  hideTip();
  clearTimeout(salvage.confirmTimer);
  if (!salvage.isConfirming) {
    salvage.isConfirming = true;
    salvage.confirmTimer = setTimeout(() => {
      salvage.isConfirming = false;
      render();
    }, CONFIRM_TIME_MS);
    render();
    return;
  }
  salvage.isConfirming = false;
  send({ t: 'inv', op: 'salvageList', list: chosen.map(({ item, index }) => [index, item.uid]) });
}
