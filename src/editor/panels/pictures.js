// The small pictures in the palette: a preview of the model, or a square of its colour.
import { getChestColour, LAYERS } from '../town/lists.js';
import { getHue } from '../values.js';

const PREVIEWS = new Set([
  'anvil',
  'barrel',
  'bench',
  'campfire',
  'cart',
  'crate',
  'tent',
  'claw_tree',
  'deer_carcass',
  'fallen_log',
  'wolf_den',
]);

// The first that a creature's kind contains. Several kinds share a preview.
const CREATURE_PREVIEWS = [
  ['wolf', 'wolf_0_idle'],
  ['bear', 'bear_0_idle'],
  ['pale_cultist', 'pale_cultist'],
  ['pale_herald', 'pale_cultist'],
  ['rime_caster', 'rime_caster'],
  ['warlord', 'warlord'],
  ['cultist', 'cultist'],
  ['brute', 'brute'],
  ['zombie', 'zombie'],
  ['skeleton_archer', 'skeleton_archer'],
  ['bandit', 'bandit'],
  ['captain', 'bandit'],
  ['golem', 'ice_golem'],
  ['colossus', 'ice_golem'],
  ['goblin', 'goblin'],
  ['skeleton_knight', 'skeleton_knight'],
  ['skeleton', 'skeleton'],
  ['wraith', 'wraith'],
];

export const getCreaturePreview = kind => CREATURE_PREVIEWS.find(([part]) => kind.includes(part))?.[1] ?? null;

const COLOURS = {
  kinds: kind => `hsl(${getHue(kind)} 65% 48%)`,
  chests: getChestColour,
  props: () => LAYERS.props.colour,
  decor: () => LAYERS.decor.colour,
};

export const createSwatch = colour => `<i class="sw" style="background:${colour}"></i>`;

export function createPicture(group, type) {
  const ownPreview = PREVIEWS.has(type) ? type : null;
  const preview = group === 'kinds' ? getCreaturePreview(type) : ownPreview;
  if (!preview) return createSwatch(COLOURS[group](type));
  const useSwatch = "this.replaceWith(Object.assign(document.createElement('i'),{className:'sw'}))";
  return `<img src="/assets/previews/${preview}.png" alt="" loading="lazy" onerror="${useSwatch}">`;
}
