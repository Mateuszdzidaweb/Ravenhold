// How big the game's interface is drawn. All of it (windows, hotbar, map, labels over the world) is zoomed together
// by --ui in style/shared/base.css. The interface is therefore laid out in its own pixels, which are bigger than the
// screen's on a big screen: mouse and screen positions go through toUi() before they become an element's left, top or
// width.

const STORAGE_NAME = 'rh-uisize';
const AUTO_IS_DEFAULT = 'rh-uisize-v2'; // set once browsers left on the old default, Medium, have moved to Auto

// Large stops growing while the interface still has this much room, or its windows would not fit.
const LEAST_WIDTH = 1200;
const LEAST_HEIGHT = 640;

// `bar` and `map` size the hotbar and the minimap on top of the zoom.
export const UI_SIZES = {
  auto: { label: 'Auto', zoom: screenFit, bar: 0.9, map: 0.78 },
  small: { label: 'Small', zoom: () => 0.85, bar: 0.8, map: 0.78 },
  medium: { label: 'Medium', zoom: () => 1, bar: 0.9, map: 0.78 },
  large: { label: 'Large', zoom: largeZoom, bar: 0.9, map: 0.84 },
};

let sizeName = 'auto';
let scale = 1;

// Grows a little over half as fast as the window past about 1680 × 990: 1.65 at 3840 × 2160. Never below 1, so laptops
// see the interface as it was drawn. The front page grows by the same amount (landing.js).
export function screenFit() {
  return 1 + Math.max(0, Math.min(innerWidth / 1680, innerHeight / 990) - 1) * 0.55;
}

function largeZoom() {
  const room = Math.min(innerWidth / LEAST_WIDTH, innerHeight / LEAST_HEIGHT);
  return Math.max(1, Math.min(screenFit() * 1.2, room));
}

// Call before anything else listens for `resize`, so that the others already find the new scale.
export function startUiScale() {
  sizeName = loadSizeName();
  applyScale();
  addEventListener('resize', applyScale);
}

export function currentUiSize() {
  return sizeName;
}

export function setUiSize(name) {
  sizeName = name;
  save(STORAGE_NAME, name);
  dispatchEvent(new Event('resize')); // for the interface this is the same as a window of another size
}

export const uiScale = () => scale;
export const toUi = screenPixels => screenPixels / scale;
export const uiWidth = () => innerWidth / scale;
export const uiHeight = () => innerHeight / scale;

// Where the player left a window, in screen pixels: that holds when the interface changes size.
export function placeToSave(element) {
  return {
    x: parseFloat(element.style.left) * scale,
    y: parseFloat(element.style.top) * scale,
    scale,
  };
}

// The saved place in interface pixels. A window that has changed size since is kept wholly on the screen.
export function placeFromSave({ x, y, scale: savedScale = 1 }, element) {
  if (savedScale === scale) return [toUi(x), toUi(y)];
  const mostLeft = uiWidth() - element.offsetWidth;
  const lowest = uiHeight() - element.offsetHeight;
  return [Math.max(0, Math.min(mostLeft, toUi(x))), Math.max(0, Math.min(lowest, toUi(y)))];
}

function applyScale() {
  const { zoom, bar, map } = UI_SIZES[sizeName];
  scale = zoom();
  const { style } = document.documentElement;
  style.setProperty('--ui', scale);
  style.setProperty('--vw', `${uiWidth() / 100}px`);
  style.setProperty('--vh', `${uiHeight() / 100}px`);
  style.setProperty('--hs', bar);
  style.setProperty('--ms', map);
}

function loadSizeName() {
  try {
    if (!localStorage.getItem(AUTO_IS_DEFAULT)) leaveOldDefault();
    const saved = localStorage.getItem(STORAGE_NAME);
    if (Object.hasOwn(UI_SIZES, saved)) return saved;
  } catch {
    // Storage is blocked (a private window): use the default.
  }
  return 'auto';
}

// Medium used to be stored for everyone, chosen or not.
function leaveOldDefault() {
  if (localStorage.getItem(STORAGE_NAME) === 'medium') localStorage.removeItem(STORAGE_NAME);
  localStorage.setItem(AUTO_IS_DEFAULT, '1');
}

function save(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Storage is blocked: the size holds until the page is closed.
  }
}
