// The paths of the skill trees: the archer's elements and the warrior's ways. Their skills are in archer/ and warrior/.
export const ELEMENTS = {
  fire: { name: 'Fire', col: '#e8823a' },
  lightning: { name: 'Lightning', col: '#9ab4ff' },
  poison: { name: 'Poison', col: '#a6b04a' },
  frost: { name: 'Frost', col: '#c4d6de' },
};

export const WAYS = {
  bulwark: { name: 'Bulwark', col: '#8ab0d0', desc: 'Armour, life and holding the line: a shield wall of a man.' },
  fury: { name: 'Fury', col: '#e8703a', desc: 'Damage, speed and reach: a storm of steel.' },
  quake: {
    name: 'Earthbreaker',
    col: '#c89a4a',
    desc: 'Slams that split the ground: fissures, aftershocks, molten rock and stone.',
  },
};

const ELEMENT_ORDER = ['fire', 'lightning', 'poison', 'frost'];
export const WAY_ORDER = ['bulwark', 'fury', 'quake'];

export const pathEls = cls => (cls === 'warrior' ? WAY_ORDER : ELEMENT_ORDER);

export const pathName = path => ELEMENTS[path]?.name || WAYS[path]?.name || path;
export const pathCol = path => ELEMENTS[path]?.col || WAYS[path]?.col || '#e8c88a';

// The levels at which a character picks a path's skill.
export const PATH_LEVELS = [2, 5, 8, 11, 15, 20];
