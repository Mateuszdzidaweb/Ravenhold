// The Character stats panel that folds out at the side of the character window (Dark fantasy).
import { SLOTS } from '../../../shared/items.js';
import { toUi } from '../ui-scale.js';
import { unpin } from './click-menu.js';
import { el } from './dom.js';
import { statTip } from './stat-tips.js';
import { hideTip, placeTip, setPinned, showItemTip, showTextTip, tip } from './tips.js';
import { uiState } from './ui-state.js';
import { characterWindow } from './windows.js';

const STORAGE_NAME = 'rh-cwside';
const TWO_COLUMNS_WIDTH = 662; // px free at the window's left
const ONE_COLUMN_WIDTH = 372;

const isOpen = () => characterWindow.classList.contains('side-open');
// tucked away while a wide window (the forge, the stash, a trade) needs its place
const isHeld = () => characterWindow.classList.contains('fw-hold');

export function addStatsPanel() {
  const panel = el('div', 'cw-side', '<div class="cs2-sheet"></div>');
  characterWindow.appendChild(panel);
  try {
    characterWindow.classList.toggle('side-open', localStorage.getItem(STORAGE_NAME) === '1');
  } catch {
    characterWindow.classList.remove('side-open');
  }
  bindStatTips(panel);
  panel.addEventListener('click', event => {
    if (event.target.closest('.cs2-x')) return toggleStatsPanel();
    const button = event.target.closest('.cs2-view');
    if (button) pinWornItem(button, event);
  });
}

export function toggleStatsPanel() {
  // hidden beside the forge: show it again
  const wasHeld = isHeld();
  characterWindow.classList.remove('fw-hold');
  if (wasHeld && isOpen()) return syncSideBar();
  const willOpen = !isOpen();
  characterWindow.classList.toggle('side-open', willOpen);
  try {
    localStorage.setItem(STORAGE_NAME, willOpen ? '1' : '0');
  } catch {}
  syncSideBar();
  fitSide();
}

// The panel takes two columns when there's room for them left of the window, one when there isn't (checked on each
// redraw, while the window is dragged and when the browser window changes size).
export function fitSide() {
  if (!characterWindow.classList.contains('cw2w') || !isOpen()) return;
  const available = toUi(characterWindow.getBoundingClientRect().left);
  characterWindow.classList.toggle('cs-wide', available >= TWO_COLUMNS_WIDTH);
  characterWindow.classList.toggle('stats-inset', available < ONE_COLUMN_WIDTH);
}

// the bar that opens the panel shows whether it's open
export const syncSideBar = () =>
  characterWindow.querySelector('.cw2-sbar')?.classList.toggle('open', isOpen() && !isHeld());

function bindStatTips(panel) {
  let shownKey = null;
  panel.addEventListener('pointermove', event => {
    const key = event.target.closest?.('[data-st]')?.dataset.st || null;
    if (key === shownKey) {
      if (key) placeTip(event);
      return;
    }
    shownKey = key;
    if (key) showTextTip(statTip(key), event);
    else hideTip();
  });
  panel.addEventListener('pointerleave', () => {
    shownKey = null;
    hideTip();
  });
}

// a worn item named on the panel: its tooltip, open until a click elsewhere
function pinWornItem(button, event) {
  const item = SLOTS.map(slot => uiState.me?.equip?.[slot]).find(worn => String(worn?.uid) === button.dataset.uid);
  if (!item) return;
  const bounds = button.getBoundingClientRect();
  unpin();
  showItemTip(item, { clientX: bounds.right, clientY: bounds.top }, 'equipped', false);
  tip.insertAdjacentHTML('beforeend', '<div class="thint">Click anywhere or press Esc to close</div>');
  placeTip({ clientX: bounds.right, clientY: bounds.top - 40 });
  setPinned(true);
  tip.classList.add('pinned');
  event.stopPropagation();
}
