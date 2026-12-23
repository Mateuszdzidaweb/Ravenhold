// Behind the front pages: the painting, the embers rising over it, and how big it all is drawn.
import { screenFit } from '../ui-scale.js';

const EMBERS = 18;
const PAINTING = { width: 1672, height: 941, widths: [1672, 2560, 3840, 5120] };
const LOGO_WIDTH = 900; // the pictures' own pixels: never drawn bigger
const BANNER_WIDTH = 2000;
const LOGIN_ZOOM = { share: 0.64, most: 1.65 }; // share: of what the other pages grow by
const COMPACT = '(max-width: 900px), (max-aspect-ratio: 6/5)';

export function drawBackground() {
  const embers = Array.from({ length: EMBERS }, drawEmber).join('');
  return `<div class="ld">
    <div class="ld-bg"><i class="pic"></i><i class="mist"></i><div class="embers">${embers}</div></div>
    <div class="ld-page"></div>
  </div>
  <div id="ldModal"></div>`;
}

function drawEmber() {
  const random = (least, most, digits = 1) => (least + Math.random() * (most - least)).toFixed(digits);
  const left = random(0, 100);
  const drift = random(-40, 40, 0);
  const duration = random(7, 15);
  const delay = random(0, 14);
  const width = random(2, 4.5);
  const height = random(2, 4.5);
  return `<i style="left:${left}%;--dx:${drift}px;animation-duration:${duration}s;animation-delay:-${delay}s;
    width:${width}px;height:${height}px"></i>`;
}

// `onChange` is called after each change of the window's size or zoom.
export function keepFitting(root, onChange) {
  const fit = () => {
    fitPages(root);
    onChange();
  };
  fit();
  addEventListener('resize', fit);
  new ResizeObserver(fit).observe(document.documentElement);
}

function fitPages(root) {
  const zoom = screenFit();
  const density = devicePixelRatio || 1;
  const loginZoom = Math.min(LOGIN_ZOOM.most, 1 + (zoom - 1) * LOGIN_ZOOM.share);
  const properties = {
    '--login-art': `url(/img/overlook-${pickPainting(density)}.webp)`,
    '--login-zoom': loginZoom.toFixed(3),
    '--logo-limit': `${LOGO_WIDTH / density}px`,
    '--banner-width': `${BANNER_WIDTH / (density * zoom)}px`,
    '--z': zoom.toFixed(3),
  };
  for (const [name, value] of Object.entries(properties)) {
    root.style.setProperty(name, value);
  }
}

// The smallest that is sharp. On a wide screen the painting fills the height, and is cut off at the sides.
function pickPainting(density) {
  const isCompact = matchMedia(COMPACT).matches;
  const coveringWidth = Math.max(innerWidth, (innerHeight * PAINTING.width) / PAINTING.height);
  const pixels = (isCompact ? innerWidth : coveringWidth) * density;
  return PAINTING.widths.find(width => width >= pixels) ?? PAINTING.widths.at(-1);
}
