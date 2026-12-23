// The drawing behind the card, as SVG: a cave or a portal, by its look (looks.js).
import { createSequence } from '../../../render/random.js';
import { drawPortal } from './portal.js';
import { drawRock } from './rock.js';
import { HEIGHT, MIDDLE, WIDTH } from './size.js';

const RAY_COUNT = 5;

export function drawArt(look) {
  const random = createSequence(look.seed);
  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    ${defineLight(look)}
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#lsg)"/>
    ${look.hasRays ? drawRays(random) : ''}
    ${look.isPortal ? drawPortal(look, random) : drawRock(look, random)}
    ${drawFog()}
  </svg>`;
}

// lsg: the light at the far end; lst: a flame's glow; lsf: the dark band under the card; lsr: a shaft of daylight;
// lsfog: the fog on the floor.
function defineLight({ glow, mid, dark, ember, rim }) {
  return `<defs>
    <radialGradient id="lsg" cx="50%" cy="58%" r="60%">
      <stop offset="0" stop-color="${glow}"/>
      <stop offset=".28" stop-color="${mid}"/>
      <stop offset="1" stop-color="${dark}"/>
    </radialGradient>
    <radialGradient id="lst" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${ember}" stop-opacity=".85"/>
      <stop offset=".35" stop-color="${glow}" stop-opacity=".35"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="lsf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${dark}" stop-opacity="0"/>
      <stop offset="1" stop-color="${dark}" stop-opacity=".95"/>
    </linearGradient>
    <linearGradient id="lsr" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${rim}" stop-opacity=".35"/>
      <stop offset="1" stop-color="${rim}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="lsfog">
      <stop offset="0" stop-color="${glow}" stop-opacity=".22"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

function drawRays(random) {
  const rays = [];
  const bottom = MIDDLE.y + 120;
  for (let index = 0; index < RAY_COUNT; index++) {
    const x = MIDDLE.x - 260 + index * 130 + (random() - 0.5) * 60;
    const width = 30 + random() * 50;
    const delay = (-random() * 6).toFixed(2);
    const top = `${x - width},0 ${x + width},0`;
    const foot = `${x + width * 3 + 80},${bottom} ${x - width * 3 + 80},${bottom}`;
    rays.push(
      `<polygon class="ls-ray" style="animation-delay:${delay}s" points="${top} ${foot}" fill="url(#lsr)"/>`,
    );
  }
  return rays.join('');
}

function drawFog() {
  const half = HEIGHT / 2;
  return `<ellipse class="ls-fog" cx="${MIDDLE.x}" cy="${MIDDLE.y + 150}" rx="760" ry="90" fill="url(#lsfog)"/>
    <rect y="${half}" width="${WIDTH}" height="${half}" fill="url(#lsf)"/>`;
}
