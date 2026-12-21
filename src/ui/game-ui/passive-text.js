// The passive tree's words and symbols, shared by its map, its tooltips and the panel beside it.
import { ATTR_PICK, PASSIVES, STAT_LABEL } from '../../../shared/skills.js';
import { GLYPHS } from './icons.js';

// which symbol stands for a bonus: the first line that has it
const NODE_GLYPHS = [
  [['dmgPct', 'flatDmg', 'leapDmg'], 'swords'],
  [['crit', 'critMulti', 'meleeCritMulti'], 'star'],
  [['asPct', 'bowAs', 'meleeAs'], 'bolt'],
  [['msPct', 'stamina', 'stRegen', 'rollCostPct'], 'boot'],
  [['life', 'lifePct', 'regen', 'lifeOnHit'], 'heart'],
  [['armor', 'armorPct', 'block', 'shieldArmorPct', 'stunOnHit'], 'shield'],
  [['mf'], 'gem'],
  [['gf', 'hpPots'], 'coin'],
  [['mana', 'manaRegen', 'cdr'], 'drop'],
  [['fireRes', 'frostRes'], 'snow'],
  [
    [
      'fireDmg',
      'lightDmg',
      'psnDmg',
      'frostDmg',
      'statusDur',
      'ignDur',
      'chillEff',
      'psnCap',
      'chains',
      'psnOnHit',
      'shockOnHit',
      'pierceCh',
      'quakeArea',
    ],
    'flame',
  ],
  [['str', 'dex', 'int'], 'laurel'],
];

export const ATTRIBUTE_NAMES = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' };

export const KIND_NAMES = {
  attr: 'Attribute',
  hub: 'Crossroads',
  notable: 'Notable',
  mech: 'Playstyle',
  keystone: 'Keystone',
};

const GOOD_WHEN_LOWER = ['rollCostPct', 'manaCostPct'];

export const statGlyph = stat => GLYPHS[NODE_GLYPHS.find(([stats]) => stats.includes(stat))?.[1]] || GLYPHS.star;

export const isDrawback = (stat, value) => value < 0 && !GOOD_WHEN_LOWER.includes(stat);

export const statText = (stat, value) =>
  (STAT_LABEL[stat] ? STAT_LABEL[stat](value) : `${stat} ${value}`).replace('+-', '−');

// the attribute a node you have gives you: the one you chose for it
export const attributeText = (id, me) => `+${ATTR_PICK} ${ATTRIBUTE_NAMES[me.attrPick?.[id] || PASSIVES[id].attr]}`;
