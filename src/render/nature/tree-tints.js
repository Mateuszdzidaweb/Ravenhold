// The colour of a tree's leaves.
import { random, randomBetween } from './sequence.js';

const LUSH = { hue: 0.25, saturation: 0.45, light: 0.42 };
const PALETTES = {
  lush: LUSH,
  dry: { hue: 0.2, saturation: 0.3, light: 0.33 },
  fae: { hue: 0.28, saturation: 0.5, light: 0.4 },
};
const AUTUMN_SHARE = 0.16;

// In the dry palette every tree has its own shade of green, and about one in six has turned rust.
export function pickTint(palette) {
  const { hue, saturation, light } = PALETTES[palette] ?? LUSH;
  if (palette !== 'dry') return { hue, saturation, light, isAutumn: false };
  if (random() < AUTUMN_SHARE) {
    return {
      hue: randomBetween(0.035, 0.075),
      saturation: randomBetween(0.55, 0.7),
      light: light * randomBetween(0.75, 0.9),
      isAutumn: true,
    };
  }
  return {
    hue: hue + randomBetween(-0.03, 0.025),
    saturation: saturation * randomBetween(0.85, 1.15),
    light: light * randomBetween(0.85, 1.1),
    isAutumn: false,
  };
}
