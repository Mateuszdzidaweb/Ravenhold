// A window's frame: a title bar to drag it by, a close button, and its position, remembered per window (a double-click on
// the title puts it back).
import { makeMovable, placeMovable } from '../movable.js';
import { el } from './dom.js';
import { hideTip } from './tips.js';
import { root } from './ui-state.js';

const STORAGE_NAME = 'rh-winpos';
const LEAST_VISIBLE_HEIGHT = 40; // px of a window that stay on screen
const NOT_A_HANDLE = '.gx, button, input, select, canvas, .nodrag'; // parts of the title bar that don't drag it

let positions = {};
let topLayer = 10;

export function loadPositions() {
  try {
    positions = JSON.parse(localStorage.getItem(STORAGE_NAME) || '{}') || {};
  } catch {
    // storage is blocked: every window starts in its usual place
  }
}

function savePosition(id, place) {
  if (place) positions[id] = place;
  else delete positions[id];
  try {
    localStorage.setItem(STORAGE_NAME, JSON.stringify(positions));
  } catch {
    // storage is blocked: the place holds until the page is closed
  }
}

// `onClose()` runs from the ×; `onMove()` while the window is dragged, and when it goes back to its place
export function createWindow({ id, title, side, onClose, onMove }) {
  const element = el('div', `gwin ${side}`);
  element.id = id;
  element.innerHTML = `<div class="gwh" title="Drag to move · double-click to reset"><span>${title}</span><button class="gx">×</button></div><div class="gwb"></div>`;
  root.appendChild(element);
  element.querySelector('.gx').onclick = onClose;
  element.addEventListener('pointerdown', () => bringToFront(element), true);
  makeMovable(element, element.querySelector('.gwh'), {
    leastVisibleHeight: LEAST_VISIBLE_HEIGHT,
    notAHandle: NOT_A_HANDLE,
    save: place => savePosition(id, place),
    onStart: hideTip,
    onMove,
  });
  placeWindow(element);
  return element;
}

// where the player left it, or where the style sheet puts it
export function placeWindow(element) {
  placeMovable(element, positions[element.id], LEAST_VISIBLE_HEIGHT);
}

export function bringToFront(element) {
  topLayer++;
  element.style.zIndex = topLayer;
}
