// The mouse on the map: the wheel zooms, dragging looks around, a click picks a place.
import { toUi } from '../ui-scale.js';

const DRAG_START = 5; // CSS pixels: less is a click

// `redraw` after anything that changes the picture; `onPick(x, z, isPing)` for a click, with Alt held for a ping.
export function createMapPointer(canvas, view, { redraw, onPick }) {
  const pointer = { place: null, isDragging: false, reset }; // place: [x, z] in metres, null when it is off the map
  let press = null;

  function reset() {
    press = null;
    pointer.isDragging = false;
    pointer.place = null;
  }

  function release() {
    press = null;
    pointer.isDragging = false;
    canvas.style.cursor = '';
  }

  function findPlace({ clientX, clientY }) {
    const { left, top } = canvas.getBoundingClientRect();
    return view.toMap(toUi(clientX - left) * view.ratio, toUi(clientY - top) * view.ratio);
  }

  function drag({ clientX, clientY }) {
    const movedX = toUi(clientX - press.clientX);
    const movedY = toUi(clientY - press.clientY);
    if (Math.hypot(movedX, movedY) > DRAG_START) pointer.isDragging = true;
    if (!pointer.isDragging) return;
    view.lookAt(press.x - (movedX * view.ratio) / view.scale, press.z - (movedY * view.ratio) / view.scale);
    canvas.style.cursor = 'grabbing';
  }

  function zoom(event) {
    event.preventDefault();
    view.setZoom(view.zoomLevel + (event.deltaY < 0 ? 1 : -1), findPlace(event));
    redraw();
  }

  canvas.addEventListener('wheel', zoom, { passive: false });
  canvas.addEventListener('pointerdown', ({ clientX, clientY, pointerId }) => {
    press = { clientX, clientY, x: view.x, z: view.z };
    pointer.isDragging = false;
    canvas.setPointerCapture(pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    pointer.place = findPlace(event);
    if (press) drag(event);
    redraw();
  });
  canvas.addEventListener('pointerup', event => {
    const isClick = press && !pointer.isDragging;
    release();
    if (isClick) onPick(...findPlace(event), event.altKey);
  });
  canvas.addEventListener('pointercancel', () => {
    release();
    redraw();
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.place = null;
    redraw();
  });
  return pointer;
}
