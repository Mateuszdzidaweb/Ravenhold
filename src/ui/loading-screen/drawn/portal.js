// A portal: rings of light turning about the middle, each a little ragged, the inner ones faster.
import { MIDDLE } from './size.js';

const RING_COUNT = 9;
const BRIGHT_RINGS = 3;
const CORNERS = 36;

export function drawPortal(look, random) {
  const rings = [];
  for (let index = 0; index < RING_COUNT; index++) {
    rings.push(drawRing(look, random, index));
  }
  return `${rings.join('')}<circle cx="${MIDDLE.x}" cy="${MIDDLE.y}" r="70" fill="url(#lst)"/>`;
}

function drawRing({ rim, glow }, random, index) {
  const points = placeCorners(60 + index * 62, random).join(' ');
  const dashes = `${(40 + random() * 120).toFixed(0)} ${(20 + random() * 60).toFixed(0)}`;
  const turning = [
    `transform-origin:${MIDDLE.x}px ${MIDDLE.y}px`,
    `animation-duration:${8 + index * 5}s`,
    `animation-direction:${index % 2 ? 'reverse' : 'normal'}`,
  ].join(';');
  const colour = index < BRIGHT_RINGS ? rim : glow;
  const opacity = (0.55 - index * 0.05).toFixed(2);
  const width = (5 - index * 0.35).toFixed(1);
  return `<g class="ls-spin" style="${turning}">
    <polygon points="${points}" fill="none" stroke="${colour}" stroke-opacity="${opacity}" stroke-width="${width}"
      stroke-dasharray="${dashes}"/>
  </g>`;
}

function placeCorners(radius, random) {
  const corners = [];
  for (let index = 0; index < CORNERS; index++) {
    const angle = (index / CORNERS) * Math.PI * 2;
    const distance = radius * (1 + (random() - 0.5) * 0.12);
    const x = MIDDLE.x + Math.cos(angle) * distance * 1.35;
    const y = MIDDLE.y + Math.sin(angle) * distance * 0.75;
    corners.push(`${x.toFixed(0)},${y.toFixed(0)}`);
  }
  return corners;
}
