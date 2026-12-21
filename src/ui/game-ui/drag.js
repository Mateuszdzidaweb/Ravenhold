// Dragging with the mouse: items between the bag, the equipment, the windows and the ground, and skills onto the hotbar.
import { isGem } from '../../../shared/gems.js';
import { canEquip, isStack, stoneFits } from '../../../shared/items.js';
import { BAR_KEYS } from '../../../shared/sim.js';
import { toUi, uiScale } from '../ui-scale.js';
import { el } from './dom.js';
import { gemTrade } from './gem-trader.js';
import { bar } from './hotbar.js';
import { skillIcon } from './icons.js';
import { cellItem, cellPlace, putOnAnvil } from './item-cells.js';
import { askToSell, droppedOnShop, sealPicker } from './item-menus.js';
import { sellOnMarket } from './market-window.js';
import { render } from './redraw.js';
import { flashItem, markStones } from './stone-aim.js';
import { isDark } from './theme.js';
import { hideTip, moveTo } from './tips.js';
import { send, uiState } from './ui-state.js';
import { characterWindow, glamour } from './windows.js';

const DRAG_DISTANCE = 5; // px the pointer moves before a press becomes a drag
const DEFAULT_GRIP = 22; // px from the picture's corner to the pointer

const ghost = el('div', 'ghost'); // the picture that follows the pointer

// Starts dragging `payload`: { from, item, onClick } an item, { skill } a learned skill, { barKey } a hotbar slot.
// `html` is the picture. A press that never moves is a click (onClick).
export function startDrag(event, payload, html) {
  const startX = event.clientX;
  const startY = event.clientY;
  const grip = gripOf(event, payload);
  let isDragging = false;

  const move = event => {
    if (!isDragging && Math.hypot(event.clientX - startX, event.clientY - startY) > DRAG_DISTANCE) {
      isDragging = true;
      showGhost(html, grip);
      hideTip();
      uiState.drag = payload;
      markTargets(payload.item, true);
    }
    if (isDragging) moveTo(ghost, toUi(event.clientX - grip.x), toUi(event.clientY - grip.y));
  };
  const release = event => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', release);
    if (!isDragging) {
      payload.onClick?.(event);
      return;
    }
    ghost.style.display = 'none';
    uiState.drag = null;
    markTargets(payload.item, false);
    drop(payload, event);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', release);
}

// drags a learned skill, to put it on the hotbar
export const dragSkill = (event, skill) => startDrag(event, { skill }, `<div class="slotg">${skillIcon(skill)}</div>`);

// Dark fantasy: an item keeps the size of the cell it was picked up from, held where it was grabbed
function gripOf(event, payload) {
  const cell = isDark && payload.item && event.currentTarget?.getBoundingClientRect?.();
  if (!cell) return { x: DEFAULT_GRIP * uiScale(), y: DEFAULT_GRIP * uiScale(), width: '', height: '' };
  return {
    x: event.clientX - cell.left,
    y: event.clientY - cell.top,
    width: toUi(cell.width) + 'px',
    height: toUi(cell.height) + 'px',
  };
}

function showGhost(html, { width, height }) {
  ghost.innerHTML = html;
  ghost.style.width = width;
  ghost.style.height = height;
  ghost.style.display = 'block';
}

// lights the slot the item goes into, or for a stone the gear it can work on
function markTargets(item, isOn) {
  if (item?.slot === 'stone') {
    markStones(item.base, isOn);
    return;
  }
  const me = uiState.me;
  for (const cell of characterWindow.querySelectorAll('.eq')) {
    const isItsSlot = isOn && item?.slot === cell.dataset.i;
    const canWear = isItsSlot && canEquip(item, me.cls, me.level);
    cell.classList.toggle('can', canWear);
    cell.classList.toggle('cant', isItsSlot && !canWear);
  }
}

function drop(payload, event) {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const cell = target?.closest('[data-c],[data-bar],[data-drop]');
  if (payload.skill || payload.barKey) dropSkill(payload, cell);
  else if (cell?.dataset.c) dropOnCell(payload, cell, event);
  else if (!dropOnZone(payload, cell?.dataset.drop, event)) dropElsewhere(payload, target, event);
}

// a skill onto a hotbar slot; one dragged off the bar is cleared
function dropSkill({ skill, barKey }, cell) {
  const key = cell?.dataset.bar;
  if (BAR_KEYS.includes(key)) send({ t: 'bind', key, s: skill || uiState.me.bar[barKey] });
  else if (barKey && !cell) send({ t: 'bind', key: barKey, s: null });
}

// onto a cell of the bag, the equipment or the stash
function dropOnCell({ item, from }, cell, event) {
  const to = cellPlace(cell);
  const target = cellItem(cell);
  const isStone = item?.slot === 'stone';
  if (isStone && item.base === 'seal' && target && !isStack(target)) {
    sealPicker(from, to, target, event);
    return;
  }
  send({ t: 'inv', op: 'move', a: from, b: to });
  if (isStone && target && stoneFits(item.base, target)) flashItem(to, item.base);
}

// Onto a place marked data-drop: the anvil, the glamourer's, the gem trader's or the market's slots, your half of a
// trade, a shop. Says whether the item was taken.
function dropOnZone({ item, from }, zone, event) {
  if (!zone || !item) return false;
  if (zone === 'anvil' && item.slot !== 'stone') {
    putOnAnvil(item);
    return true;
  }
  if (zone.startsWith('look-')) {
    if (glamour.place(zone.slice('look-'.length), item)) render();
    return true;
  }
  if (from.c !== 'inv') return false;
  if ((zone === 'vendor' && uiState.vendor) || zone === 'sellzone') askToSell(item, from, event);
  else if (zone.startsWith('trade') && isGem(item)) offerGem(item, +zone.slice('trade'.length));
  else if (zone === 'ptrade' && uiState.trade) send({ t: 'trade', op: 'put', i: from.i });
  else if (zone === 'mksell' && uiState.mk) sellOnMarket(from.i);
  else return false;
  return true;
}

function offerGem(gem, place) {
  if (gemTrade.pick.includes(gem.uid)) return;
  gemTrade.pick[place] = gem.uid;
  gemTrade.last = null;
  render();
}

// anywhere on a shop's window sells the item, the game world drops it on the ground
function dropElsewhere({ item, from }, target, event) {
  if (from.c === 'inv' && item && droppedOnShop(target)) askToSell(item, from, event);
  else if (target?.id === 'game') send({ t: 'inv', op: 'drop', a: from });
}

export function setUpDrag() {
  document.body.appendChild(ghost);
  for (const barKey of BAR_KEYS) {
    bar[barKey].addEventListener('pointerdown', event => {
      const skill = uiState.me?.bar?.[barKey];
      if (skill && event.button === 0) startDrag(event, { barKey }, `<div class="slotg">${skillIcon(skill)}</div>`);
    });
  }
}
