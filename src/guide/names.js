// What the guide calls the kinds of gear and the elements.
import { AFFIX_TYPES, BASES } from '../../shared/items.js';

const FIRST = [
  'bow',
  'crossbow',
  'sword1',
  'sword2',
  'hammer',
  'shield',
  'helmet',
  'body',
  'gloves',
  'boots',
  'legs',
  'amulet',
  'ring',
  'belt',
];

const GEAR_NAMES = {
  sword1: 'One-handed Sword',
  sword2: 'Two-handed Sword',
  hammer: 'Two-handed Hammer',
  amulet: 'Necklace',
};

// Every kind of gear that rolls affixes, in the order the guide lists them.
export const GEAR_TYPES = [
  ...FIRST.filter(type => AFFIX_TYPES.includes(type)),
  ...AFFIX_TYPES.filter(type => !FIRST.includes(type)),
];

export const gearName = type => GEAR_NAMES[type] || BASES[type].label;

// The archer's elements and the warrior's ways.
export const ELEMENT_NAMES = {
  fire: 'Fire',
  lightning: 'Lightning',
  poison: 'Poison',
  frost: 'Frost',
  fury: 'Fury',
  bulwark: 'Bulwark',
  quake: 'Earthbreaker',
};
