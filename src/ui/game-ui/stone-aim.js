// Using a crafting stone by clicking (Dark fantasy): click the stone in the bag, choose "Use on an item", then click
// the item. While choosing, the stone rides beside the pointer and the gear it can work on glows as when dragging it.
// Esc, right-click or a click anywhere else puts the stone back; nothing is used until an item is clicked.
import { STONES, itemName, stoneFits } from '../../../shared/items.js';
import { toUi, uiHeight, uiWidth } from '../ui-scale.js';
import { bindDropButton, closeOnEscape, dropButtonHtml, openMenu } from './click-menu.js';
import { el, esc } from './dom.js';
import { GLYPHS, glyph } from './icons.js';
import { cellItem, cellPlace } from './item-cells.js';
import { sealPicker } from './item-menus.js';
import { hideTip, moveTo } from './tips.js';
import { send, uiState } from './ui-state.js';
import { characterWindow, vendorWindow } from './windows.js';

const FLASH_TIME_MS = 900;
const FLASH_TIDY_MS = 950;
const RIGHT_BUTTON = 2;
const ITEM_CELLS = '#w-inv [data-c], #w-vendor [data-c]';

let aim = null; // while choosing the item: { from: the stone's place, it: the stone }

let skipsContextMenu = false; // a right-click that put the stone back opens no menu
let flash = null; // { selector, startedAt, color }: the item the stone was just used on
const aimTag = el('div', 'stone-aim');

const stoneColor = base => STONES[base]?.col || '#b48cff';

// lights up the gear a stone can work on (bag, worn, an open stash)
export function markStones(base, isOn) {
  characterWindow.style.setProperty('--sc', stoneColor(base));
  vendorWindow.style.setProperty('--sc', stoneColor(base));
  for (const cell of document.querySelectorAll(ITEM_CELLS)) {
    cell.classList.toggle('stone-ok', isOn && stoneFits(base, cellItem(cell)));
  }
}

function moveAimTag(event) {
  const x = Math.min(toUi(event.clientX) + 14, uiWidth() - aimTag.offsetWidth - 6);
  const y = Math.min(toUi(event.clientY) + 12, uiHeight() - aimTag.offsetHeight - 6);
  moveTo(aimTag, x, y);
}

const cellSelector = place =>
  place.c === 'st'
    ? `#w-vendor [data-c="st"][data-t="${place.t}"][data-i="${place.i}"]`
    : `#w-inv [data-c="${place.c}"][data-i="${place.i}"]`;

function clearClass(name) {
  document.querySelectorAll('.' + name).forEach(cell => cell.classList.remove(name));
}

// the stone in use keeps a ring and an "In use" tag while you choose
export function markStoneInUse() {
  clearClass('stone-src');
  const cell = aim && document.querySelector(cellSelector(aim.from));
  if (!cell) return;
  cell.classList.add('stone-src');
  cell.style.setProperty('--sc', stoneColor(aim.it.base));
}

// the item a stone was used on flashes in the stone's colour; the flash is carried across the bag's redraws by
// starting its animation part-way through
export function continueFlash() {
  if (!flash) return;
  const age = performance.now() - flash.startedAt;
  if (age > FLASH_TIME_MS) {
    flash = null;
    clearClass('stone-hit');
    return;
  }
  const cell = document.querySelector(flash.selector);
  if (!cell) return;
  cell.style.setProperty('--sc', flash.color);
  cell.style.setProperty('--hd', -age + 'ms');
  cell.classList.add('stone-hit');
}

export function flashItem(place, base) {
  // a fresh flash, even on a cell that kept the last one's class
  clearClass('stone-hit');
  void document.body.offsetWidth;
  flash = { selector: cellSelector(place), startedAt: performance.now(), color: stoneColor(base) };
  continueFlash();
  setTimeout(continueFlash, FLASH_TIDY_MS);
}

function startAim(item, from, event) {
  aim = { from, it: item };
  const name = `<b style="color:${STONES[item.base]?.col}">${esc(itemName(item))}</b>`;
  aimTag.innerHTML = `<img src="/img/items/${item.base}stone.png" alt=""><span><i>Click an item to use the ${name} on it</i><small>Esc or right-click to cancel</small></span>`;
  aimTag.style.display = 'flex';
  moveAimTag(event);
  addEventListener('pointermove', moveAimTag);
  document.body.classList.add('c-aim');
  markStones(item.base, true);
  markStoneInUse();
}

export function endAim() {
  if (!aim) return;
  aim = null;
  aimTag.style.display = 'none';
  removeEventListener('pointermove', moveAimTag);
  document.body.classList.remove('c-aim');
  markStones('', false);
  markStoneInUse();
}

// after a redraw: the stone still in its cell goes on glowing, one that is gone ends the choice
export function keepAim() {
  if (!aim) return;
  const stone = uiState.open.inv && uiState.me?.inv?.[aim.from.i];
  if (stone?.slot !== 'stone' || stone.base !== aim.it.base) {
    endAim();
    return;
  }
  markStones(stone.base, true);
  markStoneInUse();
}

export function stoneMenu(item, event, from) {
  const me = uiState.me || {};
  const gear = [...(me.inv || []), ...Object.values(me.equip || {})];
  const isUsable = gear.some(other => other && stoneFits(item.base, other));
  const count = item.qty > 1 ? ` ×${item.qty}` : '';
  const title = `<div class="imhead" style="color:${STONES[item.base]?.col}">${esc(itemName(item))}${count}</div>`;
  const use = `<button data-a="use"${isUsable ? '' : ' disabled'}>${glyph(GLYPHS.gem)}${
    isUsable ? 'Use on an item' : 'Nothing it can work on'
  }</button>`;
  openMenu(title + use + dropButtonHtml(), { use: click => startAim(item, from, click) }, event);
  bindDropButton(item, from);
}

// puts the stone on an item: a Sealstone asks which affix to keep first
export function useStone(stone, from, cell, event) {
  const item = cellItem(cell);
  const to = cellPlace(cell);
  if (stone.base === 'seal') {
    sealPicker(from, to, item, event);
    return;
  }
  send({ t: 'inv', op: 'move', a: from, b: to });
  flashItem(to, stone.base);
}

// While choosing, the next press is the choice: it never reaches the cell (no drag) or the world (no walking).
function chooseItem(event) {
  if (!aim) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  hideTip();
  const { from, it: stone } = aim;
  endAim();
  if (event.button !== 0) {
    skipsContextMenu = event.button === RIGHT_BUTTON;
    return;
  }
  const cell = event.target.closest?.(ITEM_CELLS);
  const item = cell && cellItem(cell);
  if (item && stoneFits(stone.base, item)) useStone(stone, from, cell, event);
}

function cancelOnContextMenu(event) {
  if (!aim && !skipsContextMenu) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  skipsContextMenu = false;
  endAim();
}

function cancelOnEscape(event) {
  if (!aim || event.key !== 'Escape') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  endAim();
}

export function setUpStoneAim() {
  document.body.appendChild(aimTag);
  addEventListener('pointerdown', chooseItem, true);
  addEventListener('contextmenu', cancelOnContextMenu, true);
  addEventListener('keydown', cancelOnEscape, true);
  addEventListener('keydown', closeOnEscape, true);
}
