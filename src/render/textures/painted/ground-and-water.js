// Grass, dirt and water, painted in code.
import { cells, layeredNoise, smooth, softNoise } from '../noise.js';
import { createPixels, paintSurface, setNormal, toTexture } from '../painting.js';

// How much red, green and blue there is in it, and how that shifts where it is dry.
const GRASS = {
  lush: { colour: [0.55, 1.05, 0.32], dry: [0.5, -0.1, 0.12] },
  grim: { colour: [0.62, 0.84, 0.4], dry: [0.38, -0.06, 0.04] },
};

export function paintGrass({ isGrim }) {
  const { colour, dry } = isGrim ? GRASS.grim : GRASS.lush;
  return paintSurface(512, (u, v) => {
    const noise = layeredNoise(u, v, 8, 5);
    const fine = softNoise(u * 256, v * 256, 256);
    const dryness = smooth(0.55, 0.75, layeredNoise(u + 0.4, v + 0.2, 4));
    const light = 0.36 + (noise - 0.5) * 0.25 + (fine - 0.5) * 0.12;
    const tinted = index => light * (colour[index] + dryness * dry[index]);
    return [tinted(0), tinted(1), tinted(2), 0.5 + (fine - 0.5) * 0.4];
  });
}

const DIRT = {
  clean: { colour: [0.95, 0.78, 0.58], pebbles: 0.4, rough: 0.2 },
  grim: { colour: [0.82, 0.72, 0.58], pebbles: 0.5, rough: 0.3 },
};

// Trodden, with pebbles in it.
export function paintDirt({ isGrim }) {
  const { colour, pebbles, rough } = isGrim ? DIRT.grim : DIRT.clean;
  return paintSurface(512, (u, v) => {
    const noise = layeredNoise(u, v, 8, 5);
    const fine = softNoise(u * 200, v * 200, 200);
    const pebble = 1 - smooth(0.12, 0.2, cells(u, v, 40, 0.9).nearest);
    const light = 0.42 + (noise - 0.5) * 0.25 + (fine - 0.5) * 0.1 + pebble * 0.12;
    return [light * colour[0], light * colour[1], light * colour[2], 0.5 + pebble * pebbles + (fine - 0.5) * rough];
  });
}

// The slopes of its ripples only.
export function paintWaterRipples() {
  const size = 256;
  const steepness = 6;
  const pixels = createPixels(size);
  const heightAt = createHeights(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const slopeX = (heightAt(x + 1, y) - heightAt(x - 1, y)) * steepness;
      const slopeY = (heightAt(x, y + 1) - heightAt(x, y - 1)) * steepness;
      setNormal(pixels, x, y, -slopeX, -slopeY);
    }
  }
  return toTexture(pixels.finish(), { isColour: false });
}

// Worked out once for every pixel and the row beyond each edge, as each is read four times.
function createHeights(size) {
  const width = size + 2;
  const heights = new Float64Array(width * width);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      heights[y * width + x] = layeredNoise((x - 1) / size, (y - 1) / size, 8);
    }
  }
  return (x, y) => heights[(y + 1) * width + x + 1];
}
