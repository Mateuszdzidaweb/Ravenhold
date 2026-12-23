// Every skill gem. gem.js says what one is made of.
import { ADAPTIVE_GEMS } from './families/adaptive.js';
import { ARROW_GEMS } from './families/arrow.js';
import { MIGHT_GEMS } from './families/might.js';
import { REACTION_GEMS } from './families/reaction.js';
import { SHAPE_GEMS } from './families/shape.js';
import { SIGNATURE_GEMS } from './families/signature.js';
import { STRIKE_GEMS } from './families/strike.js';
import { TUNING_GEMS } from './families/tuning.js';
import { WARRIOR_SIGNATURE_GEMS } from './families/warrior-signature.js';

// In this order in the item guide and in Mira's test stock.
export const GEMS = {
  ...TUNING_GEMS,
  ...SHAPE_GEMS,
  ...STRIKE_GEMS,
  ...ADAPTIVE_GEMS,
  ...ARROW_GEMS,
  ...SIGNATURE_GEMS,
  ...WARRIOR_SIGNATURE_GEMS,
  ...MIGHT_GEMS,
  ...REACTION_GEMS,
};
