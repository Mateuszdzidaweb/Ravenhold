// Potions: a belt that holds so many of each kind, and three sizes of bottle. A bigger one can be bought from Mira at
// its level; from then on the potions that player finds are that size too (Sim.retier).
import { newUid } from './uid.js';

export const BELT = 5; // of each kind
export const POTION_TIME = 5; // seconds it restores over; being hit doesn't stop it

export const POTIONS = {
  hp_potion: { name: 'Healing Potion', label: 'Potion', desc: 'Restores 30% life +25', price: 15, stack: 5 },
  mp_potion: { name: 'Mana Potion', label: 'Potion', desc: 'Restores 40% mana +15', price: 12, stack: 5 },
};

// `hp`, `mp`: what it restores, as a share of the most you can have and a number on top.
export const POTION_TIERS = [
  { size: 'Small', lvl: 1, hp: [0.25, 30], mp: [0.3, 20], price: { hp_potion: 15, mp_potion: 12 } },
  { size: 'Medium', lvl: 15, hp: [0.35, 120], mp: [0.4, 60], price: { hp_potion: 70, mp_potion: 55 } },
  { size: 'Large', lvl: 30, hp: [0.45, 300], mp: [0.5, 140], price: { hp_potion: 220, mp_potion: 170 } },
];

const clampTier = tier => Math.max(1, Math.min(POTION_TIERS.length, tier));

export function genPotion(kind, qty = 1, tier = 1) {
  const number = clampTier(tier);
  const { size, lvl, price } = POTION_TIERS[number - 1];
  return {
    uid: newUid(),
    base: kind,
    slot: 'potion',
    cls: 'any',
    name: `${size} ${POTIONS[kind].name}`,
    rarity: 0,
    lvl,
    tier: number,
    qty: Math.min(qty, BELT),
    stats: {},
    mods: {},
    value: price[kind],
  };
}

export const potionTier = item => clampTier(item?.tier | 0 || 1);

function restores(item) {
  const { hp, mp } = POTION_TIERS[potionTier(item) - 1];
  return item.base === 'hp_potion' ? hp : mp;
}

export function potionAmount(item, max) {
  const [share, more] = restores(item);
  return Math.round(max * share + more);
}

export function potionDesc(item) {
  const [share, more] = restores(item);
  const what = item.base === 'hp_potion' ? 'life' : 'mana';
  return `Restores ${Math.round(share * 100)}% ${what} +${more} over ${POTION_TIME} seconds`;
}

// How many of a kind fit on the belt, with what the gear worn adds.
export function beltCap(equip, base) {
  const affix = base === 'hp_potion' ? 'hpPots' : 'mpPots';
  return Object.values(equip || {}).reduce((count, item) => count + (item?.mods?.[affix] || 0), BELT);
}
