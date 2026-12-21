// The item catalogue: every item type the game can make, at every tier and rarity, with the stat ranges the
// generator (genItem in shared/items.js) can roll. Used by the /dashboard page and tools/items-md.mjs (items.md),
// so both always match the game. Nothing here is random.
import { BASES, RARITY, AFFIXES, POTIONS, RARITY_WEIGHTS, RARE_A, RARE_B, UNIQUE_OF, LEGEND, WEAPON_DMG, BASE_BOOST } from './items.js';
import { itemIconUrl, archerIconUrl, modelIconUrl, ARCHER_SET } from './item-icons.js';

// item level ranges of the five tiers (each tier has its own name); enemies drop up to about level 18
export const TIERS = [[1, 4], [5, 8], [9, 12], [13, 16], [17, 20]];
export const SLOT_LABEL = { weapon: 'Weapon', offhand: 'Off-hand', helmet: 'Helmet', body: 'Body armour', gloves: 'Gloves', boots: 'Boots', legs: 'Trousers', amulet: 'Necklace', ring: 'Ring', belt: 'Belt' };
export const CLASS_LABEL = { warrior: 'Warrior', archer: 'Archer', any: 'Any class' };
const scale = (lvl, g) => 1 + g * (lvl - 1);
const round = (v, dec) => dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
const total = RARITY_WEIGHTS.reduce((a, b) => a + b);

export const RARITIES = RARITY.map((R, i) => ({ ...R, dropPct: RARITY_WEIGHTS[i] / total * 100 }));
export const affixCount = (base, rarity) => RARITY[rarity].affixes;
export const affixPool = base => Object.keys(AFFIXES).filter(k => AFFIXES[k].on.includes(base));
// the range an affix can roll at an item level and rarity, e.g. [9, 21]
export function affixRange(key, ilvl, rarity) {
  const A = AFFIXES[key], k = scale(ilvl, A.g) * RARITY[rarity].affMul;
  return [round(A.r[0] * k, A.dec), round(A.r[1] * k, A.dec)];
}
export const affixText = (key, [a, b]) => AFFIXES[key].label(a === b ? a : `${a}–${b}`).replace(/\+\+/g, '+');
// base stats (before affixes) at one item level and rarity, as the game shows them (weapons ×WEAPON_DMG, armour and the
// jewellery's Life and Mana ×BASE_BOOST: shared/items.js)
export function baseStats(base, ilvl, rarity) {
  const B = BASES[base], m = RARITY[rarity].baseMul, s = scale(ilvl, 0.14) * m, st = {};
  if (B.dmg) Object.assign(st, { dmgMin: Math.round(Math.round(B.dmg[0] * s) * WEAPON_DMG), dmgMax: Math.round(Math.round(B.dmg[1] * s) * WEAPON_DMG), aps: B.aps, range: B.range });
  if (B.armor) st.armor = Math.round(Math.round(B.armor * scale(ilvl, 0.18) * m) * BASE_BOOST);
  if (B.block) st.block = B.block;
  if (B.imp) { const k = scale(ilvl, 0.18) * m * BASE_BOOST; st.life = Math.round(B.imp.life * k); st.mana = Math.round(B.imp.mana * k); }   // necklaces' and rings' own Life and Mana
  return st;
}
// the same over a tier's whole level range: { dmg: [[min at low], [at high]], armor: [low, high], ... }
export function tierStats(base, t, rarity) {
  const [lo, hi] = TIERS[t], a = baseStats(base, lo, rarity), b = baseStats(base, hi, rarity), out = {};
  if (a.dmgMin != null) out.dmg = [`${a.dmgMin}–${a.dmgMax}`, `${b.dmgMin}–${b.dmgMax}`], out.dps = [(a.dmgMin + a.dmgMax) / 2 * a.aps, (b.dmgMin + b.dmgMax) / 2 * b.aps].map(v => +v.toFixed(1));
  if (a.armor != null) out.armor = [a.armor, b.armor];
  if (a.life != null) { out.life = [a.life, b.life]; out.mana = [a.mana, b.mana]; }
  return out;
}
export const price = (ilvl, rarity) => Math.round(10 * Math.pow(ilvl, 1.3) * RARITY[rarity].value);
// how an item of this rarity is named
export function nameRule(base, t, rarity) {
  const B = BASES[base];
  return [B.names[t], `random: ${RARE_A[0]} ${RARE_B[1]}, ${RARE_A[4]} ${RARE_B[0]}…`, `${B.names[t]} ${UNIQUE_OF[0]}, …`, `random: ${LEGEND[1]}, ${LEGEND[5]}…`][rarity];
}
export const NAME_POOLS = { rareFirst: RARE_A, rareSecond: RARE_B, uniqueSuffix: UNIQUE_OF, legendary: LEGEND };
// the pictures: what an archer sees and what everyone else sees
export const icons = (base, ilvl, rarity) => ({ archer: ARCHER_SET.includes(base) ? archerIconUrl(base, rarity) : null, standard: modelIconUrl(base, ilvl), shown: itemIconUrl(base, ilvl, rarity) });
export { BASES, RARITY, AFFIXES, POTIONS };

// everything about one item type, ready to print
export function catalogue() {
  return Object.entries(BASES).map(([id, B]) => ({
    id, label: B.label, slot: B.slot, slotLabel: SLOT_LABEL[B.slot], cls: B.cls || 'any', clsLabel: CLASS_LABEL[B.cls || 'any'], hands: B.hands, ranged: !!B.ranged,
    base: { dmg: B.dmg && B.dmg.map(v => Math.round(v * WEAPON_DMG)), aps: B.aps, range: B.range, armor: B.armor && Math.round(B.armor * BASE_BOOST), block: B.block, life: B.imp && Math.round(B.imp.life * BASE_BOOST), mana: B.imp && Math.round(B.imp.mana * BASE_BOOST) },
    pool: affixPool(id),
    tiers: TIERS.map(([lo, hi], t) => ({ t, lo, hi, name: B.names[t], icon: modelIconUrl(id, lo), rarities: RARITY.map((R, r) => ({ r, ...tierStats(id, t, r), price: [price(lo, r), price(hi, r)] })) })),
    rarities: RARITY.map((R, r) => ({ r, name: R.name, color: R.color, affixes: affixCount(id, r), baseMul: R.baseMul, affMul: R.affMul, icon: ARCHER_SET.includes(id) || id === 'belt' || id === 'ring' ? archerIconUrl(id, r) : modelIconUrl(id, 9), nameRule: nameRule(id, 2, r) })),
  }));
}
