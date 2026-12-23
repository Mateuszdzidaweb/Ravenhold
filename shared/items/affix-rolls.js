// Rolling the affixes of an item. With each roll the item keeps the range it came from (`rng`), for its quality.
import { AFFIXES, affixesFor, roundAffix, weightOf } from './affixes.js';
import { scale } from './growth.js';
import { NAME_BONUS_SIZE } from './names.js';
import { between, pickWeighted, wholeBetween } from './random.js';
import { RARITY } from './rarity.js';

export const LEGENDARY_RANDOM_AFFIXES = 2; // besides its own

// The lowest and the highest an affix can roll. `range`: at item level 1.
export function affixBounds(key, level, range, size) {
  const affix = AFFIXES[key];
  const factor = scale(level, affix.g) * size;
  return [roundAffix(affix, range[0] * factor), roundAffix(affix, range[1] * factor)];
}

function rollAffix(key, level, range, size) {
  const affix = AFFIXES[key];
  return {
    value: roundAffix(affix, between(range[0], range[1]) * scale(level, affix.g) * size),
    bounds: affixBounds(key, level, range, size),
  };
}

// On top of what `target` has of it already. `target`: an item, or its { mods, rng }. Returns the value added.
function addRoll(target, key, { value, bounds }) {
  target.rng ||= {}; // items from old saves may lack it
  const { mods, rng } = target;
  mods[key] = (mods[key] || 0) + value;
  rng[key] = rng[key] ? [rng[key][0] + bounds[0], rng[key][1] + bounds[1]] : bounds;
  return value;
}

export const addRandomAffix = (target, key, level, rarity) =>
  addRoll(target, key, rollAffix(key, level, AFFIXES[key].r, RARITY[rarity].affMul));

export const addNameBonus = (target, key, level) =>
  addRoll(target, key, rollAffix(key, level, AFFIXES[key].r, NAME_BONUS_SIZE));

export const pickAffix = keys => pickWeighted(keys, weightOf);

// All of an item's affixes: a Legendary's own first, then the random ones, none of them twice. `kept`: those it has
// already and keeps, as { key: { value, bounds } }.
export function rollAffixes({ base, rarity, level, cls, legendary, kept = {} }) {
  const rolled = { mods: {}, rng: {} };
  const own = legendary?.fixed || {};
  for (const [key, roll] of Object.entries(kept)) {
    addRoll(rolled, key, roll);
  }
  for (const [key, range] of Object.entries(own)) {
    if (!kept[key]) addRoll(rolled, key, rollAffix(key, level, range, 1));
  }
  const keptCount = Object.keys(kept).filter(key => !own[key]).length;
  const count = (legendary ? LEGENDARY_RANDOM_AFFIXES : wholeBetween(...RARITY[rarity].affixes)) - keptCount;
  let options = affixesFor(base, cls).filter(key => !own[key] && !kept[key]);
  for (let index = 0; index < count && options.length; index++) {
    const key = pickAffix(options);
    options = options.filter(option => option !== key);
    addRandomAffix(rolled, key, level, rarity);
  }
  return rolled;
}
