// A window's frame: a title bar to drag it by, a close button, and its position, remembered per window (a double-click on
// the title puts it back).
import { placeFromSave, placeToSave, toUi, uiHeight, uiWidth } from '../ui-scale.js';
import { el } from './dom.js';
import { hideTip, moveTo } from './tips.js';
import { root } from './ui-state.js';

const STORAGE_NAME = 'rh-winpos';
const LEAST_VISIBLE_WIDTH = 80; // px of a window that stay on screen
const LEAST_VISIBLE_HEIGHT = 40;
const NOT_A_HANDLE = '.gx, button, input, select, canvas, .nodrag'; // parts of the title bar that don't drag it

let positions = {};
let topLayer = 10;

export function loadPositions() {
  try {
    positions = JSON.parse(localStorage.getItem(STORAGE_NAME) || '{}') || {};
  } catch {}
}

function savePositions() {
  try {
    localStorage.setItem(STORAGE_NAME, JSON.stringify(positions));
  } catch {}
}

// `onClose()` runs from the ×; `onMove()` while the window is dragged, and when it goes back to its place
export function createWindow({ id, title, side, onClose, onMove }) {
  const element = el('div', `gwin ${side}`);
  element.id = id;
  element.innerHTML = `<div class="gwh" title="Drag to move · double-click to reset"><span>${title}</span><button class="gx">×</button></div><div class="gwb"></div>`;
  root.appendChild(element);
  element.querySelector('.gx').onclick = onClose;
  element.addEventListener('pointerdown', () => bringToFront(element), true);
  const titleBar = element.querySelector('.gwh');
  titleBar.addEventListener('pointerdown', event => {
    if (event.button === 0 && !event.target.closest(NOT_A_HANDLE)) dragWindow(element, event, onMove);
  });
  titleBar.addEventListener('dblclick', event => {
    if (event.target.closest('.gx')) return;
    delete positions[id];
    savePositions();
    placeWindow(element);
    onMove?.();
  });
  placeWindow(element);
  return element;
}

function dragWindow(element, event, onMove) {
  event.preventDefault();
  hideTip();
  const bounds = element.getBoundingClientRect();
  const gripX = event.clientX - bounds.left;
  const gripY = event.clientY - bounds.top;
  element.classList.add('moved', 'dragging');
  moveTo(element, toUi(bounds.left), toUi(bounds.top));
  const move = event => {
    moveTo(element, ...keepOnScreen(element, toUi(event.clientX - gripX), toUi(event.clientY - gripY)));
    onMove?.();
  };
  const release = () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', release);
    element.classList.remove('dragging');
    positions[element.id] = placeToSave(element);
    savePositions();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', release);
}

function keepOnScreen(element, x, y) {
  const width = element.offsetWidth || 400;
  return [
    Math.max(LEAST_VISIBLE_WIDTH - width, Math.min(uiWidth() - LEAST_VISIBLE_WIDTH, x)),
    Math.max(0, Math.min(uiHeight() - LEAST_VISIBLE_HEIGHT, y)),
  ];
}

// where the player left it, or where the style sheet puts it
export function placeWindow(element) {
  const saved = positions[element.id];
  element.classList.toggle('moved', !!saved);
  if (saved) {
    moveTo(element, ...keepOnScreen(element, ...placeFromSave(saved, element)));
    return;
  }
  element.style.left = '';
  element.style.top = '';
}

export function bringToFront(element) {
  topLayer++;
  element.style.zIndex = topLayer;
}
