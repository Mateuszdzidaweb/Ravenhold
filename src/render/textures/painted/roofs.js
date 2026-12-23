// Roofs, painted in code.
import { hash, hash2, layeredNoise, smooth, softNoise, wrap } from '../noise.js';
import { blend, paintSurface } from '../painting.js';

// Clay tiles with lichen, near white: each roof's material gives them their colour.
export function paintRoofTiles() {
  const rows = 12;
  const columns = 10;
  return paintSurface(512, (u, v) => {
    const row = Math.floor(v * rows);
    const down = v * rows - row;
    const place = u * columns + (row % 2) * 0.5;
    const column = Math.floor(place);
    const chance = hash2(wrap(column, columns), row * 3) / 255;
    const barrel = Math.sin((place - column) * Math.PI);
    const overlap = smooth(0, 0.18, down) * (1 - smooth(0.9, 1, down) * 0.5);
    const noise = layeredNoise(u, v, 16, 3);
    const lichen = smooth(0.62, 0.8, layeredNoise(u + 0.2, v + 0.7, 8));
    const light = (0.62 + barrel * 0.38) * (0.55 + 0.45 * overlap) * (0.85 + chance * 0.3) * (0.9 + noise * 0.2);
    return [...blend([light, light * 0.97, light * 0.95], [0.55, 0.58, 0.4], lichen * 0.6), barrel * overlap];
  });
}

// Wooden shingles in staggered rows, weathered to silver grey.
export function paintShingles() {
  const rows = 14;
  const columns = 9;
  const colourAt = (u, v) => {
    const row = Math.floor(v * rows);
    const down = v * rows - row;
    const place = u * columns + hash(row * 7) / 255;
    const column = Math.floor(place);
    const across = place - column;
    const chance = hash2(wrap(column, columns), row * 5) / 255;
    const grain = layeredNoise(u * 3 + chance, v * 0.4, 16, 3);
    const gap = Math.min(smooth(0, 0.06, across), smooth(0, 0.06, 1 - across));
    const overlap = smooth(0, 0.25, down);
    const moss = smooth(0.62, 0.8, layeredNoise(u + 0.4, v + 0.2, 8)) * 0.6;
    const light = (0.42 + chance * 0.25 + (grain - 0.5) * 0.25) * (0.55 + 0.45 * overlap) * (0.5 + 0.5 * gap);
    return [
      light * (1 - moss * 0.3),
      light * (0.95 + moss * 0.15),
      light * (0.85 - moss * 0.3),
      overlap * gap * (0.6 + grain * 0.4),
    ];
  };
  return paintSurface(512, colourAt, 4);
}

// Straw running down the slope, with dark weathered streaks.
export function paintThatch() {
  const colourAt = (u, v) => {
    const straw = softNoise(u * 180, v * 9, 180);
    const fineStraw = softNoise(u * 400 + 3, v * 14, 400);
    const noise = layeredNoise(u, v, 8);
    const layer = smooth(0, 0.35, (v * 6) % 1);
    const light = (0.38 + straw * 0.32 + fineStraw * 0.12) * (0.6 + 0.4 * layer) * (0.8 + noise * 0.3);
    const streak = smooth(0.55, 0.8, layeredNoise(u * 2, v * 0.5, 8, 3)) * 0.45;
    return [
      light * (1.05 - streak * 0.5),
      light * (0.88 - streak * 0.45),
      light * (0.55 - streak * 0.3),
      straw * 0.6 + layer * 0.4,
    ];
  };
  return paintSurface(512, colourAt, 4);
}
