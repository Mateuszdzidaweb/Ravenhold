// The world's surfaces, by name: painted in code (textures/painted/), or photo scans in Dark fantasy (scans.js). Most
// are { map, normal, bump or arm }: the colour, the slopes, and the heights or the crevices and roughness.
import { drawBroadLeaves, drawNeedles, drawSoftDot } from './textures/painted/foliage.js';
import { paintDirt, paintGrass, paintWaterRipples } from './textures/painted/ground-and-water.js';
import { paintRoofTiles, paintShingles, paintThatch } from './textures/painted/roofs.js';
import {
  paintCobbles,
  paintFieldstone,
  paintPlaster,
  paintStoneBlocks,
  paintWornCobbles,
} from './textures/painted/stonework.js';
import {
  drawLeadedGlass,
  paintBark,
  paintBirchBark,
  paintCanvas,
  paintIron,
  paintPlanks,
} from './textures/painted/wood-cloth-iron.js';
import { SCANS } from './textures/scans.js';

export { cliffTex, dungeonTextures } from './textures/dungeon-scans.js';
export { textTexture } from './textures/painting.js';

const PAINTED = {
  cobble: ({ isGrim }) => (isGrim ? paintWornCobbles() : paintCobbles()),
  plaster: paintPlaster,
  stone: paintStoneBlocks,
  fieldstone: paintFieldstone,
  roof: paintRoofTiles,
  shingle: paintShingles,
  thatch: paintThatch,
  wood: paintPlanks,
  iron: paintIron,
  canvas: paintCanvas,
  leaded: drawLeadedGlass,
  grass: paintGrass,
  dirt: paintDirt,
  waterNormal: paintWaterRipples,
  bark: paintBark,
  birch: paintBirchBark,
  needles: drawNeedles,
  leaves2: drawBroadLeaves,
  soft: drawSoftDot,
};

// The options are the theme's (theme.js, `tex`): `grim` darker and dirtier paint, `hasScans` the photo scans.
// The scans start to load at once. A painted surface is made when it is first read, as painting one can take a tenth of
// a second and no theme shows them all; going through the list gives only those made so far.
export function makeTextures({ grim: isGrim = false, hasScans = false } = {}) {
  const textures = {};
  if (hasScans) {
    for (const [name, load] of Object.entries(SCANS)) textures[name] = load();
  }
  for (const [name, paint] of Object.entries(PAINTED)) {
    if (!textures[name]) paintWhenRead(textures, name, () => paint({ isGrim }));
  }
  return textures;
}

function paintWhenRead(textures, name, paint) {
  Object.defineProperty(textures, name, {
    configurable: true,
    get() {
      const value = paint();
      Object.defineProperty(textures, name, { value, enumerable: true });
      return value;
    },
  });
}
