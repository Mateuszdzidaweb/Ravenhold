// The kinds of gear there are: what each is, who can wear it and what it does before any bonus.
import { setLookKind } from '../looks.js';

// Add new ones last: worn sparkles are packed by their place in this list.
export const SLOTS = ['weapon', 'offhand', 'helmet', 'body', 'gloves', 'boots', 'amulet', 'ring', 'belt', 'legs'];

const LEVELS_A_NAME = 4;

// `names`: by item level, 1-4, 5-8, 9-12, 13-16 and 17 up. `dmg`, `armor` and `imp` are for item level 1.
export const BASES = {
  sword1: {
    slot: 'weapon',
    cls: 'warrior',
    hands: 1,
    label: 'One-handed Sword',
    dmg: [6, 11],
    aps: 1.3,
    range: 1.8,
    names: ['Rusty Sword', 'Arming Sword', 'Broadsword', 'Knight Sword', 'Runed Blade'],
  },
  sword2: {
    slot: 'weapon',
    cls: 'warrior',
    hands: 2,
    label: 'Two-handed Sword',
    dmg: [11, 19],
    aps: 1.0,
    range: 2.1,
    names: ['Old Greatsword', 'Claymore', 'Zweihander', 'Executioner Blade', 'Kingsbane'],
  },
  hammer: {
    slot: 'weapon',
    cls: 'warrior',
    hands: 2,
    label: 'Two-handed Hammer',
    dmg: [14, 23],
    aps: 0.85,
    range: 1.9,
    names: ['Mallet', 'War Maul', 'Great Hammer', 'Skull Crusher', 'Doom Hammer'],
  },
  bow: {
    slot: 'weapon',
    cls: 'archer',
    hands: 2,
    label: 'Bow',
    dmg: [7, 12],
    aps: 1.15,
    range: 11,
    ranged: true,
    names: ['Short Bow', 'Hunting Bow', 'Longbow', 'Recurve Bow', 'Warden Bow'],
  },
  crossbow: {
    slot: 'weapon',
    cls: 'archer',
    hands: 2,
    label: 'Crossbow',
    dmg: [12, 20],
    aps: 0.75,
    range: 13,
    ranged: true,
    names: ['Light Crossbow', 'Arbalest', 'Heavy Crossbow', 'Siege Crossbow', 'Ballista Crossbow'],
  },
  shield: {
    slot: 'offhand',
    cls: 'warrior',
    label: 'Shield',
    armor: 8,
    block: 15,
    names: ['Buckler', 'Kite Shield', 'Tower Shield', 'Knight Shield', 'Aegis'],
  },
  // armour by class: warriors wear mail and plate (20% more armour), archers leather. Armour found before then has cls
  // 'any' on the item and stays wearable by both.
  body: {
    slot: 'body',
    cls: 'warrior',
    label: 'Body Armour',
    armor: 14.4,
    names: ['Padded Jack', 'Chain Shirt', 'Chain Hauberk', 'Brigandine', 'Plate Cuirass'],
  },
  helmet: {
    slot: 'helmet',
    cls: 'warrior',
    label: 'Helmet',
    armor: 6,
    names: ['Iron Cap', 'Iron Coif', 'Nasal Helm', 'Barbute', 'Great Helm'],
  },
  boots: {
    slot: 'boots',
    cls: 'warrior',
    label: 'Boots',
    armor: 4.8,
    names: ['Iron Boots', 'Chain Boots', 'Greaves', 'Plated Sabatons', 'Knight Sabatons'],
  },
  legs: {
    slot: 'legs',
    cls: 'warrior',
    label: 'Leg Guards',
    armor: 8.4,
    names: ['Padded Breeches', 'Chain Leggings', 'Iron Cuisses', 'Plated Leg Guards', 'Knight Leg Guards'],
  },
  gloves: {
    slot: 'gloves',
    cls: 'warrior',
    label: 'Gauntlets',
    armor: 3.6,
    names: ['Iron Mitts', 'Mail Gloves', 'Mail Gauntlets', 'Plate Gauntlets', 'Knight Gauntlets'],
  },
  a_body: {
    slot: 'body',
    cls: 'archer',
    label: 'Leather Armour',
    armor: 12,
    names: ['Padded Tunic', 'Leather Jerkin', 'Hunter Jerkin', 'Ranger Coat', 'Warden Leathers'],
  },
  a_helmet: {
    slot: 'helmet',
    cls: 'archer',
    label: 'Hood',
    armor: 5,
    names: ['Cloth Hood', 'Leather Hood', 'Hunter Hood', 'Ranger Cowl', 'Warden Hood'],
  },
  a_boots: {
    slot: 'boots',
    cls: 'archer',
    label: 'Leather Boots',
    armor: 4,
    names: ['Foot Wraps', 'Soft Boots', 'Hunter Boots', 'Ranger Treads', 'Warden Treads'],
  },
  a_legs: {
    slot: 'legs',
    cls: 'archer',
    label: 'Trousers',
    armor: 7,
    names: ['Patched Trousers', 'Leather Trousers', 'Hunter Trousers', 'Ranger Breeches', 'Warden Trousers'],
  },
  a_gloves: {
    slot: 'gloves',
    cls: 'archer',
    label: 'Leather Gloves',
    armor: 3,
    names: ['Rag Wraps', 'Leather Gloves', 'Hunter Grips', 'Ranger Bracers', 'Warden Grips'],
  },
  // necklaces and rings (rings, for both classes) carry maximum Life and Mana as base stats (`imp`, at item level 1; it
  // grows like armour does, and with the forge like their affixes: implicitOf). A necklace leans to life, a ring to
  // mana
  amulet: {
    slot: 'amulet',
    label: 'Necklace',
    imp: { life: 7, mana: 5 },
    names: ['Bone Charm', 'Copper Amulet', 'Silver Pendant', 'Gold Locket', 'Jewelled Torc'],
  },
  ring: {
    slot: 'ring',
    label: 'Ring',
    imp: { life: 5, mana: 7 },
    names: ['Iron Band', 'Copper Ring', 'Silver Ring', 'Gold Signet', 'Jewelled Ring'],
  },
  // belts: for both classes; a little armour, and only the belt's own three affixes (hpPots, mpPots, stRegenPct)
  belt: {
    slot: 'belt',
    label: 'Belt',
    armor: 2.5,
    names: ['Rope Belt', 'Leather Belt', 'Studded Belt', 'Plated Belt', 'Warden Girdle'],
  },
};

// The leather bases are a_<slot>: pictures and models on the ground go by the slot.
export const slotBase = base => (base?.startsWith('a_') ? base.slice(2) : base);

export const isTwoHanded = item => BASES[item?.base]?.hands === 2;

// The kind of item shown under its name: "Two-handed Hammer".
export const kindLabel = item => setLookKind(item.base, item.appearance) || BASES[item.base]?.label || '';

export function plainName(base, level) {
  const { names } = BASES[base];
  return names[Math.min(names.length - 1, Math.floor((level - 1) / LEVELS_A_NAME))];
}
