// The bag in the character window (Dark fantasy): what you carry in gold and materials, filters, search, sorting, and the
// cells.
import { BASES, MATS, itemQuality } from '../../../shared/items.js';
import { INV_SIZE } from '../../../shared/sim.js';
import { esc } from './dom.js';
import { GLYPHS, glyph, icon } from './icons.js';
import { bindItemCell, cellHtml, cellPlace } from './item-cells.js';
import { bindTextTip } from './tips.js';
import { uiState } from './ui-state.js';
import { characterWindow } from './windows.js';

const bagView = { filter: 'all', search: '', sort: 'default' };

const FILTERS = [
  ['all', 'All', null],
  ['weapon', 'Weapons', 'sword1'],
  ['body', 'Body armour', 'body'],
  ['helmet', 'Helmets', 'helmet'],
  ['gloves', 'Gloves', 'gloves'],
  ['boots', 'Boots', 'boots'],
  ['legs', 'Trousers', 'legs'],
  ['offhand', 'Shields', 'shield'],
  ['amulet', 'Necklaces and rings', 'amulet'],
  ['belt', 'Belts', 'belt'],
  ['potion', 'Potions and stones', 'hp_potion'],
];

const SLOT_ORDER = [
  'weapon',
  'offhand',
  'helmet',
  'body',
  'gloves',
  'boots',
  'legs',
  'amulet',
  'ring',
  'belt',
  'potion',
  'stone',
];

const SORTS = [
  ['default', 'Bag'],
  ['type', 'Type'],
  ['rarity', 'Rarity'],
  ['level', 'Level'],
  ['quality', 'Quality'],
];

// what an item sorts by, smallest first; the second part settles ties
const SORT_KEYS = {
  default: () => 0,
  type: item => SLOT_ORDER.indexOf(item.slot) * 1000 - item.lvl,
  rarity: item => -item.rarity * 1000 - item.lvl,
  level: item => -item.lvl * 10 - item.rarity,
  quality: item => -(itemQuality(item) ?? -1) * 100 - item.rarity,
};

const formatCount = count => (count || 0).toLocaleString('en-US');

export function bagHtml() {
  const currency = (className, name) => `<span class="${className}" data-tip="${name}">${icon(name)}<b></b></span>`;
  const filters = FILTERS.map(([id, label, picture]) => {
    const face = picture ? icon(picture) : glyph(GLYPHS.grid) + '<span>All</span>';
    return `<button data-f="${id}" title="${label}">${face}</button>`;
  });
  const sorts = SORTS.map(([id, label]) => `<option value="${id}">Sort: ${label}</option>`);
  return `<div class="cw-inv">
    <div class="cw-invhead">${glyph(
      GLYPHS.bag,
    )}<span class="h">Inventory</span><span class="cnt" data-tip="bag"></span>${currency('gold', 'gold')}${currency(
    'mat',
    'scrap',
  )}${currency('mat g', 'gstone')}</div>
    <div class="cw-tools"><div class="cw-filters">${filters.join('')}</div>
      <label class="cw-search">${glyph(
        GLYPHS.search,
      )}<input type="text" placeholder="Search…" spellcheck="false"></label>
      <select class="cw-sort">${sorts.join('')}</select></div>
    <div class="bag cw-bag"></div>
  </div>`;
}

// `redraw` redraws the whole window: a filter also lights its button
export function bindBag(page, redraw) {
  for (const button of page.querySelectorAll('.cw-filters button')) {
    button.onclick = () => {
      bagView.filter = button.dataset.f;
      redraw();
    };
  }
  page.querySelector('.cw-search input').oninput = event => {
    bagView.search = event.target.value.trim().toLowerCase();
    renderBag();
  };
  page.querySelector('.cw-sort').onchange = event => {
    bagView.sort = event.target.value;
    renderBag();
  };
  for (const element of page.querySelectorAll('[data-tip]')) {
    bindTextTip(element, () => currencyTip(element.dataset.tip));
  }
}

// what each currency in the header is, on hover: gold, Iron Scrap, Golden Stones and the bag's space
function currencyTip(name) {
  const me = uiState.me || {};
  const mats = me.mats || {};
  const used = (me.inv || []).filter(Boolean).length;
  const [color, title, amount, text] = {
    gold: [
      '#f2d24a',
      'Gold',
      `You have <b>${formatCount(me.gold)}</b>.`,
      "Spent at the vendors, on forging and rerolling at Oswin's, and on stash tabs. Creatures, chests, Rift Stones and quests give it, and selling gear.",
    ],
    scrap: [
      '#e8e0d0',
      MATS.scrap.name,
      `You have <b>${formatCount(mats.scrap)}</b>.`,
      `${MATS.scrap.desc} Get more by salvaging gear at Oswin's (the Salvage tab); bosses, guardians, Rift Stones and chests drop it too.`,
    ],
    gstone: [
      '#f2c84a',
      MATS.gstone.name + 's',
      `You have <b>${formatCount(mats.gstone)}</b>.`,
      `${MATS.gstone.desc} Salvaging Unique and Legendary gear can give one; bosses, Rift Stones and iron-bound chests drop them.`,
    ],
    bag: [
      '#e8c890',
      'Bag',
      `<b>${used}</b> of ${INV_SIZE} cells used.`,
      "Potions and crafting stones stack in one cell; gold and materials take no space. Your house's stash holds more.",
    ],
  }[name];
  return `<div class="tn" style="color:${color}">${esc(
    title,
  )}</div><div class="tq">${amount}</div><div class="tsep"></div><div class="ta cur-tip">${text}</div>`;
}

export function renderBagHead(page, me) {
  const head = page.querySelector('.cw-invhead');
  head.querySelector('.gold b').textContent = formatCount(me.gold);
  head.querySelector('[data-tip=scrap] b').textContent = formatCount(me.mats?.scrap);
  head.querySelector('[data-tip=gstone] b').textContent = formatCount(me.mats?.gstone);
  for (const button of page.querySelectorAll('.cw-filters button')) {
    button.classList.toggle('sel', button.dataset.f === bagView.filter);
  }
}

function passesFilter(item) {
  const { filter } = bagView;
  if (filter === 'all' || item.slot === filter) return true;
  if (filter === 'potion') return item.slot === 'stone' || item.slot === 'book';
  return filter === 'amulet' && item.slot === 'ring';
}

function passesSearch(item) {
  const names = [item.name, BASES[item.base]?.label || ''];
  return names.some(name => name.toLowerCase().includes(bagView.search));
}

// the bag's places in the order they are shown; empty ones stay at the end, to drop things on
function cellOrder(me) {
  const places = Array.from({ length: INV_SIZE }, (_, index) => index);
  if (bagView.filter === 'all' && !bagView.search && bagView.sort === 'default') return places;
  const sortKey = SORT_KEYS[bagView.sort];
  const hits = places
    .filter(index => me.inv[index] && passesFilter(me.inv[index]) && passesSearch(me.inv[index]))
    .sort((a, b) => sortKey(me.inv[a]) - sortKey(me.inv[b]) || a - b);
  return [...hits, ...places.filter(index => !me.inv[index])];
}

export function renderBag() {
  const me = uiState.me;
  const bag = characterWindow.querySelector('.cw-bag');
  if (!me || !bag) return;
  bag.innerHTML = cellOrder(me)
    .map(index => `<div class="cell" data-c="inv" data-i="${index}">${cellHtml(me.inv[index])}</div>`)
    .join('');
  for (const cell of bag.querySelectorAll('.cell')) {
    bindItemCell(cell, me.inv[+cell.dataset.i], cellPlace(cell), 'inv');
  }
  const used = me.inv.filter(Boolean).length;
  characterWindow.querySelector('.cw-invhead .cnt').innerHTML = `${glyph(GLYPHS.bag)} ${used} / ${INV_SIZE}`;
}
