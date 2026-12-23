// The names of Rare and Unique gear.
import { AFFIXES } from './affixes.js';
import { pick } from './random.js';

export const RARE_A = [
  'Grim',
  'Dread',
  'Storm',
  'Blood',
  'Raven',
  'Ash',
  'Iron',
  'Gloom',
  'Wolf',
  'Bone',
  'Rust',
  'Ember',
  'Hollow',
  'Crow',
];

export const RARE_B = [
  'Bite',
  'Fang',
  'Ward',
  'Edge',
  'Shroud',
  'Song',
  'Call',
  'Brand',
  'Veil',
  'Mark',
  'Thorn',
  'Grip',
  'Stride',
  'Cowl',
  'Coil',
];

// A Unique always carries its name's bonus, on top of its random ones: "of the Watch" always adds armour.
export const UNIQUE_BONUS = {
  'of the Watch': 'armor',
  'of Saint Aldo': 'regen',
  'of the Drowned': 'manaRegen',
  'of Harrowmere': 'life',
  'of the Gallows': 'critMulti',
  'of the Last Light': 'mf',
  'of the Tide': 'msPct',
  'of Ravenhold': 'gf',
};

export const UNIQUE_OF = Object.keys(UNIQUE_BONUS);
export const NAME_BONUS_SIZE = 0.8; // of an ordinary roll

export const rollRareName = () => `${pick(RARE_A)} ${pick(RARE_B)}`;

// The affix a Unique's name says it has, or undefined. A set's pieces have names of their own.
export function nameBonusOf(item) {
  if (item.rarity !== 2 || item.set) return undefined;
  return UNIQUE_BONUS[UNIQUE_OF.find(ending => item.name.endsWith(ending))];
}

export const canHaveNameBonus = (base, key) => !!AFFIXES[key]?.on.includes(base);
