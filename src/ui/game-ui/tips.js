// The tooltip beside the pointer: an item's or any text, and a second one with what you wear.
import { isStack } from '../../../shared/items.js';
import { toUi, uiHeight, uiWidth } from '../ui-scale.js';
import { el } from './dom.js';
import { comparisonHtml, markCompared } from './item-compare.js';
import { ALWAYS_COMPARES, itemTipHtml } from './item-tip.js';
import { uiState } from './ui-state.js';

// the tooltip, and the second one beside it with what you wear
export const tip = el('div', 'tip');

export const tip2 = el('div', 'tip tip2');

export function moveTo(element, x, y) {
  element.style.left = x + 'px';
  element.style.top = y + 'px';
}

// beside the pointer, turned to its other side at the screen's edge; what you wear now (tip2) beside that
export function placeTip(event) {
  const pointerX = toUi(event.clientX);
  const width = tip.offsetWidth;
  const fitsOnTheRight = pointerX + 18 + width <= uiWidth() - 8;
  const x = fitsOnTheRight ? pointerX + 18 : pointerX - width - 18;
  const y = Math.min(toUi(event.clientY) + 14, uiHeight() - tip.offsetHeight - 8);
  moveTo(tip, x, y);

  if (tip2.style.display !== 'block') return;
  const besideX = x - tip2.offsetWidth - 8;
  moveTo(tip2, besideX < 8 ? x + width + 8 : besideX, y);
}

// a comparison the player asked for: stays until a click elsewhere or Esc
export let pinned = false;

export const setPinned = on => {
  pinned = on;
};

export function showItemTip(item, event, mode, compares = ALWAYS_COMPARES) {
  if (pinned) return;
  const worn = compares && !isStack(item) && mode !== 'equipped' && uiState.me?.equip?.[item.slot];
  const isCompared = !!worn && worn.uid !== item.uid;
  const changes = isCompared && !ALWAYS_COMPARES ? comparisonHtml(item, worn) : '';
  tip.innerHTML = itemTipHtml(item, mode, compares) + changes;
  tip.style.display = 'block';
  if (isCompared) tip2.innerHTML = '<div class="teq">Currently equipped</div>' + itemTipHtml(worn, 'equipped');
  tip2.style.display = isCompared ? 'block' : 'none';
  markCompared(isCompared ? item.slot : null);
  placeTip(event);
}

export function showTextTip(html, event) {
  if (pinned) return;
  tip.innerHTML = html;
  tip.style.display = 'block';
  tip2.style.display = 'none';
  placeTip(event);
}

// (a film stops with its tooltip)
export function hideTip() {
  if (pinned) return;
  tip.style.display = 'none';
  if (tip.querySelector('video')) tip.innerHTML = '';
  tip2.style.display = 'none';
  markCompared(null);
}

// shows a tooltip while the pointer is over an element
function bindTip(element, show) {
  element.addEventListener('pointerenter', show);
  element.addEventListener('pointermove', placeTip);
  element.addEventListener('pointerleave', hideTip);
}

export const bindItemTip = (element, item, mode, compare) =>
  bindTip(element, event => showItemTip(item, event, mode, compare));

// `text()` gives the tooltip's HTML at the moment the pointer arrives
export const bindTextTip = (element, text) => bindTip(element, event => showTextTip(text(), event));

export function setUpTips() {
  document.body.appendChild(tip);
  document.body.appendChild(tip2);
}
