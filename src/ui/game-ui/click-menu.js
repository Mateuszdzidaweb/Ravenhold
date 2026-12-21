// The small menu a click on an item opens: placing it, closing it, and what its buttons do.
import { toUi, uiHeight, uiWidth } from '../ui-scale.js';
import { el } from './dom.js';
import { GLYPHS, glyph } from './icons.js';
import { hideTip, moveTo, pinned, setPinned, tip, tip2 } from './tips.js';
import { send } from './ui-state.js';

const EDGE = 8; // px kept free at the screen's edge

export const clickMenu = el('div', 'imenu');

// Shows the menu by the pointer. `actions` says what each button (by its data-a) does; the menu closes first.
export function openMenu(html, actions, event) {
  clickMenu.innerHTML = html;
  for (const button of clickMenu.querySelectorAll('[data-a]')) {
    const action = actions[button.dataset.a];
    if (!action) continue;
    button.onclick = click => {
      closeMenu();
      if (!button.disabled) action(click);
    };
  }
  placeMenu(event);
}

// kept on screen; measured from the top-left corner first, or a menu last shown near the right edge wraps narrow
function placeMenu(event) {
  moveTo(clickMenu, 0, 0);
  clickMenu.style.display = 'block';
  const x = Math.min(toUi(event.clientX) + 6, uiWidth() - clickMenu.offsetWidth - EDGE);
  const y = Math.min(toUi(event.clientY) + 6, uiHeight() - clickMenu.offsetHeight - EDGE);
  moveTo(clickMenu, x, Math.max(EDGE, y));
}

export function closeMenu() {
  clickMenu.style.display = 'none';
  clickMenu.classList.remove('gems');
}

// takes down a comparison the player had pinned
export function unpin() {
  if (!pinned) return;
  setPinned(false);
  tip.classList.remove('pinned');
  tip2.classList.remove('pinned');
  hideTip();
}

export const dropButtonHtml = (label = 'Drop on the ground', isDisabled = false) =>
  `<button data-a="drop" class="danger"${isDisabled ? ' disabled' : ''}>${glyph(GLYPHS.up)}${label}</button>`;

// Dropping asks once: the first click says what it does, the second drops it (it lies there 3 minutes).
export function bindDropButton(item, from) {
  const button = clickMenu.querySelector('[data-a=drop]');
  button.onclick = () => {
    if (button.disabled) return;
    if (!button.dataset.ask) {
      button.dataset.ask = 1;
      button.innerHTML = `${glyph(GLYPHS.up)}Click again to drop ${item.qty > 1 ? 'them' : 'it'}`;
      button.classList.add('ask');
      return;
    }
    closeMenu();
    send({ t: 'inv', op: 'drop', a: { c: 'inv', i: from.i } });
  };
}

export function setUpClickMenu() {
  document.body.appendChild(clickMenu);
  addEventListener('pointerdown', closeOnPressOutside, true);
}

function closeOnPressOutside(event) {
  if (clickMenu.contains(event.target)) return;
  closeMenu();
  unpin();
}

// Esc closes the menu and a pinned comparison before anything else hears it
export function closeOnEscape(event) {
  if (event.key !== 'Escape' || (!pinned && clickMenu.style.display !== 'block')) return;
  closeMenu();
  unpin();
  event.stopImmediatePropagation();
}
