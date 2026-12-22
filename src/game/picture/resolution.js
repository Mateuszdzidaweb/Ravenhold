// How many pixels the picture is drawn with: what the graphics level allows, and less while the graphics chip can't
// keep up (src/render/gpu-scale.js). The browser stretches it to the window.
import { makeGpuScale } from '../../render/gpu-scale.js';

const RETINA = 1.5; // screens with more pixels than this to each of the page's own

let game; // src/main.js's shared state
let level; // from levels.js
let gpuScale;
let hasNewSize = false;

export function initResolution(sharedState, firstLevel) {
  game = sharedState;
  level = firstLevel;
  gpuScale = makeGpuScale(game.renderer);
  setRendererSize();
  addEventListener('resize', requestNewSize);
  watchScreenScale();
}

export function getGpuScale() {
  return gpuScale;
}

export function setResolutionLevel(newLevel) {
  level = newLevel;
  gpuScale.reset();
  requestNewSize();
}

// Just before drawing: a new size wipes the canvas, and at any other moment the browser can show it wiped, as a black
// flash.
export function applyNewSize() {
  if (!hasNewSize) return;
  hasNewSize = false;
  setRendererSize();
  game.post.setSize(innerWidth, innerHeight);
}

// After drawing: sharper or less sharp, by how long the graphics chip takes.
export function adaptToSpeed(now) {
  if (gpuScale.poll(now, level.dyn)) requestNewSize();
}

export function canDrawSmaller() {
  return Boolean(level.dyn) && gpuScale.ms != null && gpuScale.k > level.dyn.min + 0.01;
}

function requestNewSize() {
  hasNewSize = true;
}

function setRendererSize() {
  game.renderer.setPixelRatio(pixelRatio());
  game.renderer.setSize(innerWidth, innerHeight);
}

// Pixels drawn for each of the page's own, each way.
function pixelRatio() {
  const mostPixels = (devicePixelRatio > RETINA && level.rpx) || level.px;
  const ratioForPixels = Math.sqrt(mostPixels / (innerWidth * innerHeight));
  const automaticShare = level.dyn ? gpuScale.k : 1;
  return Math.min(devicePixelRatio, level.pr, ratioForPixels) * automaticShare;
}

// A window moved to a screen of another scale, such as from a Retina laptop to a monitor, doesn't always get a resize
// event. Each query only notices leaving the scale it was made for.
function watchScreenScale() {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
    'change',
    () => {
      requestNewSize();
      watchScreenScale();
    },
    { once: true },
  );
}
