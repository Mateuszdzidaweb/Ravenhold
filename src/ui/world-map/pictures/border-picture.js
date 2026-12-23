// What lies past the edges of the town's map, so it doesn't end in black: the ridges (src/render/world/ridges.js, the same
// heights) as shaded rock with grass on their gentle slopes, and the sea to the west. Dark fantasy only.
import { QUAY_X, ZONES } from '../../../../shared/world.js';
import { ridgeHeight } from '../../../render/world/ridges/ridge-height.js';
import { THEME } from '../../../theme.js';
import { createCanvas } from './painter.js';

export const BORDER_WIDTH = 40; // metres
const PIXELS_PER_METRE = 2; // it is smoothed when drawn

// red, green and blue
const MEADOW = [58, 64, 34];
const SEA = [22, 44, 52];
const ROCK = [86, 82, 76];
const RIDGE_GRASS = [66, 74, 38];

let picture = null;

// Null for a zone that has none.
export function zoneBorder(zone) {
  if (zone !== 'town' || THEME.id !== 'dark') return null;
  picture ??= paintBorder(ZONES.town.bounds);
  return picture;
}

function paintBorder(bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const width = Math.round((maxX - minX + 2 * BORDER_WIDTH) * PIXELS_PER_METRE);
  const height = Math.round((maxZ - minZ + 2 * BORDER_WIDTH) * PIXELS_PER_METRE);
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = minX - BORDER_WIDTH + column / PIXELS_PER_METRE;
      const z = minZ - BORDER_WIDTH + row / PIXELS_PER_METRE;
      const isUnderTown = x > minX && x < maxX && z > minZ && z < maxZ;
      if (!isUnderTown) image.data.set([...findGroundColour(bounds, x, z), 255], (row * width + column) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function findGroundColour(bounds, x, z) {
  const height = ridgeHeight(bounds, x, z);
  if (height <= 0) return x < QUAY_X ? SEA : MEADOW;
  const riseX = ridgeHeight(bounds, x + 0.5, z) - height;
  const riseZ = ridgeHeight(bounds, x, z + 0.5) - height;
  const slope = Math.hypot(riseX, riseZ) * 2;
  const light = Math.max(0.35, Math.min(1.35, 0.85 - (riseX + riseZ) * 1.4)); // from the north-west
  const grass = Math.max(0, 1 - slope / 0.9) * (height < 14 ? 1 : 0.4);
  const fade = Math.min(1, height / 0.6); // the foot blends into the meadow
  return MEADOW.map((meadow, channel) => {
    const ridge = (ROCK[channel] * (1 - grass) + RIDGE_GRASS[channel] * grass) * light;
    return meadow + (ridge - meadow) * fade;
  });
}
