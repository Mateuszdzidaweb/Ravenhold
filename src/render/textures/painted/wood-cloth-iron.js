// Planks, bark, the stalls' canvas, iron and window glass, painted in code.
import { createSequence } from '../../random.js';
import { hash, layeredNoise, smooth, softNoise } from '../noise.js';
import { drawPicture, paintSurface } from '../painting.js';

const PLANKS = {
  warm: { colour: [1, 0.78, 0.55], height: 0.6, ringHeight: 0.3 },
  grim: { colour: [0.88, 0.76, 0.62], height: 0.5, ringHeight: 0.4 },
};

export function paintPlanks({ isGrim }) {
  const { colour, height, ringHeight } = isGrim ? PLANKS.grim : PLANKS.warm;
  const count = 6;
  return paintSurface(512, (u, v) => {
    const plank = Math.floor(v * count);
    const down = v * count - plank;
    const chance = hash(plank * 13) / 255;
    const grain = layeredNoise(u * 0.3 + chance, down * 0.1 + plank * 0.37, 32);
    const ring = Math.sin((grain * 18 + u * 4) * Math.PI) * 0.5 + 0.5;
    const seam = Math.min(smooth(0, 0.04, down), smooth(0, 0.04, 1 - down));
    const end = smooth(0, 0.006, Math.abs(((u + chance) % 0.5) - 0.25));
    const light = (0.5 + chance * 0.18 + ring * 0.12) * seam * (0.6 + 0.4 * end);
    return [light * colour[0], light * colour[1], light * colour[2], seam * (height + ring * ringHeight)];
  });
}

export function paintBark() {
  return paintSurface(256, (u, v) => {
    const noise = layeredNoise(u * 4, v * 0.5, 8);
    const ridge = Math.abs(Math.sin((u * 14 + noise * 2) * Math.PI));
    const light = 0.25 + ridge * 0.15 + noise * 0.1;
    return [light, light * 0.8, light * 0.62, ridge];
  });
}

// Chalk white, with dark marks across it and black knots.
export function paintBirchBark() {
  return paintSurface(256, (u, v) => {
    const noise = layeredNoise(u, v, 8);
    const thinLines = smooth(0.62, 0.7, softNoise(u * 6, v * 60, 60));
    const mark = thinLines * smooth(0.4, 0.6, softNoise(u * 3 + 5, v * 8, 8));
    const knot = smooth(0.78, 0.86, layeredNoise(u + 0.3, v * 0.5, 8, 3));
    const light = 0.86 + (noise - 0.5) * 0.12 - mark * 0.7 - knot * 0.6;
    return [light, light * 0.98, light * 0.93, 1 - mark - knot];
  });
}

// A tight weave, near white: the stripes' colours come from the material. One tile covers a whole stall, with broad
// grime, dark stains and rain streaks down the slope, which is what shows from the game's distance. Also the tents'
// grime (world/props/camp.js).
export function paintCanvas() {
  const threads = 64;
  const colourAt = (u, v, x, y) => {
    const warp = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * threads);
    const weft = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * threads);
    const thread = ((x >> 1) + (y >> 1)) & 1 ? warp : weft;
    const grime = layeredNoise(u, v, 2);
    const speckle = layeredNoise(u, v, 32, 2);
    const stain = smooth(0.58, 0.74, layeredNoise(u + 0.31, v + 0.17, 3));
    const run = smooth(0.5, 0.7, layeredNoise(u, 0.37, 24, 2));
    const streak = run * smooth(0.35, 0.65, layeredNoise(u + 0.5, v, 3, 2));
    const cloth = 0.92 + (thread - 0.5) * 0.06 + (grime - 0.5) * 0.42 + (speckle - 0.5) * 0.06;
    const light = cloth * (1 - stain * 0.42) * (1 - streak * 0.3);
    return [
      light,
      light * 0.97 - stain * 0.02,
      light * 0.92 - stain * 0.04,
      0.5 + (thread - 0.5) * 0.4 - stain * 0.1,
    ];
  };
  return paintSurface(256, colourAt, 1.4);
}

// Hammer pits, and rust in the hollows. Near white: the material makes it dark.
export function paintIron() {
  const colourAt = (u, v) => {
    const pits = layeredNoise(u, v, 16, 3);
    const rust = smooth(0.56, 0.72, layeredNoise(u + 0.4, v + 0.9, 8));
    const noise = layeredNoise(u, v, 64, 2);
    const light = 0.8 + (pits - 0.5) * 0.35 + (noise - 0.5) * 0.12;
    return [light + rust * 0.55, light + rust * 0.18, light - rust * 0.12, pits * 0.8 + noise * 0.2];
  };
  return paintSurface(256, colourAt, 2.2);
}

// Small panes in a lattice of lead. The windows' glow uses it too.
export function drawLeadedGlass() {
  const size = 256;
  const random = createSequence(762296291);
  return drawPicture(size, context => {
    const glass = context.createLinearGradient(0, 0, size, size);
    glass.addColorStop(0, '#5a6a6a');
    glass.addColorStop(1, '#2a3434');
    context.fillStyle = glass;
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 60; index++) {
      const colour = [200 + random() * 55, 200 + random() * 40, 150 + random() * 60, 0.06 + random() * 0.1];
      context.fillStyle = `rgba(${colour.join()})`;
      context.fillRect(random() * size, random() * size, 30, 30);
    }
    context.strokeStyle = '#141414';
    context.lineWidth = 5;
    for (let start = -size; start < size * 2; start += 42) {
      drawLine(context, start, 0, start + size, size);
      drawLine(context, start, size, start + size, 0);
    }
    context.lineWidth = 12;
    context.strokeRect(0, 0, size, size);
  });
}

function drawLine(context, fromX, fromY, toX, toY) {
  context.beginPath();
  context.moveTo(fromX, fromY);
  context.lineTo(toX, toY);
  context.stroke();
}
