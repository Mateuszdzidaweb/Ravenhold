// The frame the passive tree is seen through: drag to move it, the wheel or its buttons to zoom.
import { toUi } from '../ui-scale.js';
import { renderSkillsDark } from './skills-window.js';
import { skillsWindow } from './windows.js';

const START_ZOOM = 1.45; // the big map opens a little zoomed in on the medallion; ⌂ shows it all
const LEAST_ZOOM = 0.6;
const MOST_ZOOM = 7;
const WHEEL_STEP = 1.15;
const BUTTON_STEP = 1.3;
const DRAG_DISTANCE = 4; // px a press moves before it is a drag, not a click

const mapView = { x: 0, y: 0, zoom: START_ZOOM }; // the big map's, kept between redraws

export function resetMapView() {
  Object.assign(mapView, { x: 0, y: 0, zoom: START_ZOOM });
}

// Shows `svg` in the container. `onPick(id)` runs when a node is clicked. The small map always starts showing it all.
export function showTree(container, { svg, isBig, onPick }) {
  const view = isBig ? mapView : { x: 0, y: 0, zoom: 1 };
  container.innerHTML = frameHtml(svg, isBig);
  const frame = container.querySelector('.ptv');
  const camera = container.querySelector('.ptv-cam');
  const apply = () => {
    camera.style.transform = cameraTransform(view);
  };
  apply();
  bindWheel(frame, view, apply);
  bindDrag(frame, view, { apply, onPick });
  for (const button of container.querySelectorAll('.ptv-ctl button')) {
    button.onclick = () => pressButton(button.dataset.z, frame, view, apply);
  }
}

const cameraTransform = ({ x, y, zoom }) => `translate(${x}px, ${y}px) scale(${zoom})`;

function frameHtml(svg, isBig) {
  const isFull = skillsWindow.classList.contains('pt-full');
  const fullButton = `<button data-z="full" title="Full screen (Esc closes)">${isFull ? '⤡' : '⛶'}</button>`;
  return `<div class="ptv ${isBig ? 'big' : ''}"><div class="ptv-cam">${svg}</div>
    <div class="ptv-ctl"><button data-z="in" title="Zoom in">+</button><button data-z="out" title="Zoom out">−</button><button data-z="fit" title="Fit">⌂</button>${
      isBig ? fullButton : ''
    }</div>
    <div class="ptv-hint">drag to move · wheel to zoom</div></div>`;
}

// zooms so that what is under the point (from the frame's middle) stays there
function zoomAt(view, factor, x = 0, y = 0) {
  const zoom = Math.max(LEAST_ZOOM, Math.min(MOST_ZOOM, view.zoom * factor));
  const change = zoom / view.zoom;
  view.x = x - (x - view.x) * change;
  view.y = y - (y - view.y) * change;
  view.zoom = zoom;
}

function bindWheel(frame, view, apply) {
  const zoom = event => {
    event.preventDefault();
    const bounds = frame.getBoundingClientRect();
    const x = toUi(event.clientX - bounds.left - bounds.width / 2);
    const y = toUi(event.clientY - bounds.top - bounds.height / 2);
    zoomAt(view, event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, x, y);
    apply();
  };
  frame.addEventListener('wheel', zoom, { passive: false });
}

function bindDrag(frame, view, { apply, onPick }) {
  let drag = null;
  frame.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('.ptv-ctl')) return;
    const nodeId = event.target.closest('.pn')?.dataset.id;
    drag = { startX: event.clientX, startY: event.clientY, x: view.x, y: view.y, nodeId, hasMoved: false };
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointermove', event => {
    if (!drag) return;
    const moveX = toUi(event.clientX - drag.startX);
    const moveY = toUi(event.clientY - drag.startY);
    if (Math.hypot(moveX, moveY) > DRAG_DISTANCE) drag.hasMoved = true;
    view.x = drag.x + moveX;
    view.y = drag.y + moveY;
    apply();
  });
  frame.addEventListener('pointerup', () => {
    const pickedId = drag && !drag.hasMoved ? drag.nodeId : null;
    drag = null;
    if (pickedId) onPick(pickedId);
  });
  frame.addEventListener('pointercancel', () => {
    drag = null;
  });
}

function pressButton(name, frame, view, apply) {
  if (name === 'full') {
    skillsWindow.classList.toggle('pt-full');
    resetMapView();
    renderSkillsDark();
    return;
  }
  if (name === 'fit') Object.assign(view, { x: 0, y: 0, zoom: 1 });
  else zoomAt(view, name === 'in' ? BUTTON_STEP : 1 / BUTTON_STEP);
  apply();
}
