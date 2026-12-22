// Which part of the zone the map shows: the place in the middle and how far it is zoomed in. Places are in metres,
// the screen in the canvas's own pixels.
import { uiHeight, uiScale, uiWidth } from '../ui-scale.js';

const ZOOMS = [1, 1.6, 2.6, 4];

// CSS pixels: the smallest map, and what the window needs round it
const SMALLEST_WIDTH = 240;
const ROOM_ASIDE = 36;
const ROOM_ABOVE_AND_BELOW = 150;

const clamp = (value, smallest, biggest) => Math.max(smallest, Math.min(biggest, value));

// In the middle where all of it fits, else no further out than the zone's edge.
function keepInside(value, smallest, biggest, half) {
  if (biggest - smallest <= half * 2) return (smallest + biggest) / 2;
  return clamp(value, smallest + half, biggest - half);
}

export function createMapView(canvas, getBounds) {
  const view = {
    x: 0,
    z: 0,
    zoomLevel: 0,
    scale: 1, // pixels per metre
    ratio: 1, // canvas pixels per CSS pixel
    layout,
    setZoom,
    lookAt,
    toScreen: (x, z) => [canvas.width / 2 + (x - view.x) * view.scale, canvas.height / 2 + (z - view.z) * view.scale],
    toMap: (x, y) => [view.x + (x - canvas.width / 2) / view.scale, view.z + (y - canvas.height / 2) / view.scale],
  };

  function updateScale() {
    const { minX, maxX, minZ, maxZ } = getBounds();
    const fit = Math.min(canvas.width / (maxX - minX), canvas.height / (maxZ - minZ));
    view.scale = fit * ZOOMS[view.zoomLevel];
  }

  function lookAt(x, z) {
    const { minX, maxX, minZ, maxZ } = getBounds();
    view.x = keepInside(x, minX, maxX, canvas.width / view.scale / 2);
    view.z = keepInside(z, minZ, maxZ, canvas.height / view.scale / 2);
  }

  // As big as the window has room for, in the zone's own shape.
  function layout() {
    const { minX, maxX, minZ, maxZ } = getBounds();
    const shape = (maxZ - minZ) / (maxX - minX);
    const mostWidth = uiWidth() * 0.96 - ROOM_ASIDE;
    const mostHeight = uiHeight() * 0.96 - ROOM_ABOVE_AND_BELOW;
    const width = Math.max(SMALLEST_WIDTH, Math.min(mostWidth, mostHeight / shape));
    const height = width * shape;
    view.ratio = Math.min(2, devicePixelRatio || 1) * uiScale();
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * view.ratio);
    canvas.height = Math.round(height * view.ratio);
    updateScale();
    lookAt(view.x, view.z);
  }

  // `fixed` is a place that stays where it is on the screen.
  function setZoom(level, fixed = [view.x, view.z]) {
    const [x, z] = fixed;
    const oldScale = view.scale;
    view.zoomLevel = clamp(level, 0, ZOOMS.length - 1);
    updateScale();
    const shrink = oldScale / view.scale;
    lookAt(x - (x - view.x) * shrink, z - (z - view.z) * shrink);
  }

  return view;
}
