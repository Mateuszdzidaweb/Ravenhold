// The part of the map on the canvas. Seen from above, with north up; one unit is one metre, as in the game.
import { ZONES } from '../../shared/world.js';
import { clamp } from './values.js';

const FURTHEST = 0.8; // pixels per metre
const CLOSEST = 60;
const MARGIN = 0.96;

// `x` and `z`: the middle of the canvas; `k`: pixels per metre.
export function createView(canvas) {
  const view = { x: 40, z: 0, k: 5 };
  const getWidth = () => canvas.clientWidth;
  const getHeight = () => canvas.clientHeight;
  const toWorld = (left, top) => [
    (left - getWidth() / 2) / view.k + view.x,
    (top - getHeight() / 2) / view.k + view.z,
  ];

  return {
    view,
    getWidth,
    getHeight,
    toWorld,
    toScreen: (x, z) => [(x - view.x) * view.k + getWidth() / 2, (z - view.z) * view.k + getHeight() / 2],

    centreOn({ x, z }, closest = 0) {
      Object.assign(view, { x, z, k: Math.max(view.k, closest) });
    },

    // Keeps the spot under the pointer where it is.
    zoomAt(left, top, factor) {
      const [x, z] = toWorld(left, top);
      view.k = clamp(view.k * factor, FURTHEST, CLOSEST);
      const [movedX, movedZ] = toWorld(left, top);
      view.x += x - movedX;
      view.z += z - movedZ;
    },

    showTown() {
      const { minX, maxX, minZ, maxZ } = ZONES.town.bounds;
      view.x = (minX + maxX) / 2;
      view.z = (minZ + maxZ) / 2;
      view.k = Math.min(getWidth() / (maxX - minX), getHeight() / (maxZ - minZ)) * MARGIN;
    },
  };
}
