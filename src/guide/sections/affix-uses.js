// What each affix does for each class.
import { AFFIXES } from '../../../shared/items.js';
import { ELEMENT_NAMES } from '../names.js';

const damage = text => ({ role: 'Damage', text });
const survival = text => ({ role: 'Survival', text });
const utility = text => ({ role: 'Utility', text });
const NO_USE = { role: null, text: 'No use' };
const both = use => ({ archer: use, warrior: use });

const USES = {
  life: both(survival('More life')),
  mana: both(utility('More mana for skills')),
  armor: both(survival('Less damage from hits')),
  frostRes: both(survival('Less frost damage; shorter Chill on you')),
  fireRes: both(survival('Less fire damage')),
  regen: both(survival('Life back over time')),
  manaRegen: both(utility('Mana back over time')),
  block: { archer: NO_USE, warrior: survival('Blocks whole hits (with a shield)') },
  flatDmg: { archer: damage('Bow damage'), warrior: damage('Weapon damage') },
  dmgPct: both(damage('All your damage')),
  asPct: { archer: damage('Shoot faster'), warrior: damage('Swing faster') },
  crit: both(damage('More critical hits')),
  critMulti: both(damage('Harder critical hits')),
  lifeOnHit: both(survival('Life back with every hit')),
  manaOnHit: both(utility('Mana back with every hit')),
  frzOnHit: both(utility('Freezes enemies in place')),
  ignOnHit: both(damage('Sets enemies burning')),
  psnOnHit: both(damage('Poisons enemies')),
  shockOnHit: both(damage('Shocked enemies take more damage')),
  msPct: { archer: utility('Walk faster: easier to keep away'), warrior: utility('Walk faster') },
  stamina: both(utility('More rolls before you tire')),
  stRegen: both(utility('Stamina back faster')),
  stRegenPct: both(utility('Stamina back faster')),
  str: {
    archer: survival('Life and armour (its melee damage is no use with a bow)'),
    warrior: survival('Life, armour and some melee damage'),
  },
  dex: {
    archer: damage('Bow damage, a little attack speed and crit'),
    warrior: damage('A little attack speed and crit (its bow damage is no use)'),
  },
  int: {
    archer: damage('Fire, lightning, poison and frost damage; mana'),
    warrior: utility('Mana and mana back; stronger burns'),
  },
  allAttr: {
    archer: damage('All three: life, bow damage, elements'),
    warrior: survival('All three: life, armour, mana'),
  },
  mf: both(utility('Rarer items drop')),
  gf: both(utility('More gold drops')),
  hpPots: both(survival('More healing potions on the belt')),
  mpPots: both(utility('More mana potions on the belt')),
  evadeCh: both(survival('Some hits miss you completely')),
  ignDur: { archer: damage('Burns last longer'), warrior: NO_USE },
  chillEff: { archer: utility('Chilled enemies are slower'), warrior: NO_USE },
  psnCap: { archer: damage('More poison stacks on one enemy'), warrior: NO_USE },
  chains: { archer: damage('Lightning jumps to one more enemy'), warrior: NO_USE },
};

// `className`: 'archer' or 'warrior'. Returns { role, text }; no role: no use to that class.
export function affixUse(key, className) {
  const affix = AFFIXES[key];
  if (affix.cls && affix.cls !== className) return NO_USE;
  return USES[key]?.[className] ?? elementUse(key, affix.el);
}

// The affixes every element and way has.
function elementUse(key, element) {
  const name = ELEMENT_NAMES[element];
  if (!name) return utility('');
  if (key.endsWith('Pen')) return damage(`${name} skills ignore some of an enemy's resistance`);
  if (key.endsWith('Skills')) return damage(`${name} skills one rank stronger`);
  return damage(`More damage from ${name} skills${element === 'fire' ? ' and burns' : ''}`);
}
