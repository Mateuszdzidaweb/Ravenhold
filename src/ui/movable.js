// Windows you can move: drag one by its title bar, and double-click there to put it back where the style sheet has it.
import { placeFromSave, placeToSave, toUi, uiHeight, uiWidth } from './ui-scale.js';

const LEAST_VISIBLE_WIDTH = 80; // px of a window that stay on screen
const UNKNOWN_WIDTH = 400; // while it is hidden
const CONTROLS = 'button, input, select';
const CLICK_SLACK = 3; // px the pointer can move in a click

// `leastVisibleHeight`: px of it that stay on screen. `notAHandle`: parts of the title bar that don't drag it.
// `save(place)` is called when it is dropped, with what placeMovable takes, and with null when it is put back.
// `onDrop(isDrag)`: false if the pointer hardly moved.
export function makeMovable(element, titleBar, options) {
  const { leastVisibleHeight, notAHandle = CONTROLS, save, onStart, onMove, onDrop } = options;
  titleBar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest(notAHandle)) return;
    event.preventDefault();
    onStart?.();
    drag(element, event, {
      leastVisibleHeight,
      onMove,
      onDrop(isDrag) {
        save(placeToSave(element));
        onDrop?.(isDrag);
      },
    });
  });
  titleBar.addEventListener('dblclick', event => {
    if (event.target.closest(CONTROLS)) return;
    save(null);
    placeMovable(element, null);
    onMove?.();
  });
}

// Where the player left it, or, without a `saved` place, where the style sheet puts it.
export function placeMovable(element, saved, leastVisibleHeight) {
  element.classList.toggle('moved', Boolean(saved));
  if (saved) {
    moveTo(element, ...keepOnScreen(element, ...placeFromSave(saved, element), leastVisibleHeight));
    return;
  }
  element.style.left = '';
  element.style.top = '';
}

function drag(element, start, { leastVisibleHeight, onMove, onDrop }) {
  const bounds = element.getBoundingClientRect();
  const gripX = start.clientX - bounds.left;
  const gripY = start.clientY - bounds.top;
  const follow = event => {
    const [x, y] = [toUi(event.clientX - gripX), toUi(event.clientY - gripY)];
    moveTo(element, ...keepOnScreen(element, x, y, leastVisibleHeight));
  };
  const move = event => {
    follow(event);
    onMove?.();
  };
  const release = event => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', release);
    element.classList.remove('dragging');
    onDrop(Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > CLICK_SLACK);
  };
  element.classList.add('moved', 'dragging');
  follow(start);
  addEventListener('pointermove', move);
  addEventListener('pointerup', release);
}

function moveTo(element, x, y) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

function keepOnScreen(element, x, y, leastVisibleHeight) {
  const width = element.offsetWidth || UNKNOWN_WIDTH;
  return [
    Math.max(LEAST_VISIBLE_WIDTH - width, Math.min(uiWidth() - LEAST_VISIBLE_WIDTH, x)),
    Math.max(0, Math.min(uiHeight() - leastVisibleHeight, y)),
  ];
}
