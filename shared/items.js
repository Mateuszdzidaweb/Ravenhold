// Items: bases, rarity, affixes, level requirements, prices, loot rolls.
// Shared by server (authoritative generation) and client (tooltips, icons).
import { RUNEBOUND, BLACKSTORM, WANDERER, lookOf, setLookTier } from './looks.js';
import { isLocked } from './item-lock.js';
import POOLS from './maps/affixes.json' with { type: 'json' };

import { DEV_PRICE, gemDrops, migrateGem } from './gems.js';
export const SLOTS = ['weapon', 'offhand', 'helmet', 'body', 'gloves', 'boots', 'amulet', 'ring', 'belt', 'legs'];   // new ones last: worn sparkles are packed by place
export const RARITY = [
  // rarity counts (17 Dec 2026, the user: "the equipment should be a big part of the game"; a test found plain items at your level
  // nearly as good as rare ones: an archer's damage 90 against 102 at level 20): a plain item's base and bonus are smaller, a
  // Rare's, Unique's and Legendary's bigger (they were 1.0 / 1.05 / 1.15 / 1.3 base and 1.0 / 1.0 / 1.25 / 1.5 bonuses). Items keep
  // the numbers they dropped with, so this is for gear found from now on.
  { id: 0, name: 'Normal', color: '#d8d4cc', affixes: [1, 1], baseMul: 0.85, affMul: 0.8, value: 1 },
  { id: 1, name: 'Rare', color: '#f2d24a', affixes: [2, 3], baseMul: 1.1, affMul: 1.15, value: 3 },
  { id: 2, name: 'Unique', color: '#e08a3a', affixes: [3, 4], baseMul: 1.25, affMul: 1.45, value: 8 },
  { id: 3, name: 'Legendary', color: '#ff5a3a', affixes: [4, 5], baseMul: 1.4, affMul: 1.7, value: 20 },
];

// tier names by item level: 1-4, 5-8, 9-12, 13-16, 17+
export const BASES = {
  sword1: { slot: 'weapon', cls: 'warrior', hands: 1, label: 'One-handed Sword', dmg: [6, 11], aps: 1.3, range: 1.8, names: ['Rusty Sword', 'Arming Sword', 'Broadsword', 'Knight Sword', 'Runed Blade'] },
  sword2: { slot: 'weapon', cls: 'warrior', hands: 2, label: 'Two-handed Sword', dmg: [11, 19], aps: 1.0, range: 2.1, names: ['Old Greatsword', 'Claymore', 'Zweihander', 'Executioner Blade', 'Kingsbane'] },
  hammer: { slot: 'weapon', cls: 'warrior', hands: 2, label: 'Two-handed Hammer', dmg: [14, 23], aps: 0.85, range: 1.9, names: ['Mallet', 'War Maul', 'Great Hammer', 'Skull Crusher', 'Doom Hammer'] },
  bow: { slot: 'weapon', cls: 'archer', hands: 2, label: 'Bow', dmg: [7, 12], aps: 1.15, range: 11, ranged: true, names: ['Short Bow', 'Hunting Bow', 'Longbow', 'Recurve Bow', 'Warden Bow'] },
  crossbow: { slot: 'weapon', cls: 'archer', hands: 2, label: 'Crossbow', dmg: [12, 20], aps: 0.75, range: 13, ranged: true, names: ['Light Crossbow', 'Arbalest', 'Heavy Crossbow', 'Siege Crossbow', 'Ballista Crossbow'] },
  shield: { slot: 'offhand', cls: 'warrior', label: 'Shield', armor: 8, block: 15, names: ['Buckler', 'Kite Shield', 'Tower Shield', 'Knight Shield', 'Aegis'] },
  // armour by class (14 Nov 2026): warriors wear mail and plate (20% more armour), archers leather. Armour found before
  // then has cls 'any' on the item and stays wearable by both.
  body: { slot: 'body', cls: 'warrior', label: 'Body Armour', armor: 14.4, names: ['Padded Jack', 'Chain Shirt', 'Chain Hauberk', 'Brigandine', 'Plate Cuirass'] },
  helmet: { slot: 'helmet', cls: 'warrior', label: 'Helmet', armor: 6, names: ['Iron Cap', 'Iron Coif', 'Nasal Helm', 'Barbute', 'Great Helm'] },
  boots: { slot: 'boots', cls: 'warrior', label: 'Boots', armor: 4.8, names: ['Iron Boots', 'Chain Boots', 'Greaves', 'Plated Sabatons', 'Knight Sabatons'] },
  legs: { slot: 'legs', cls: 'warrior', label: 'Leg Guards', armor: 8.4, names: ['Padded Breeches', 'Chain Leggings', 'Iron Cuisses', 'Plated Leg Guards', 'Knight Leg Guards'] },
  gloves: { slot: 'gloves', cls: 'warrior', label: 'Gauntlets', armor: 3.6, names: ['Iron Mitts', 'Mail Gloves', 'Mail Gauntlets', 'Plate Gauntlets', 'Knight Gauntlets'] },
  a_body: { slot: 'body', cls: 'archer', label: 'Leather Armour', armor: 12, names: ['Padded Tunic', 'Leather Jerkin', 'Hunter Jerkin', 'Ranger Coat', 'Warden Leathers'] },
  a_helmet: { slot: 'helmet', cls: 'archer', label: 'Hood', armor: 5, names: ['Cloth Hood', 'Leather Hood', 'Hunter Hood', 'Ranger Cowl', 'Warden Hood'] },
  a_boots: { slot: 'boots', cls: 'archer', label: 'Leather Boots', armor: 4, names: ['Foot Wraps', 'Soft Boots', 'Hunter Boots', 'Ranger Treads', 'Warden Treads'] },
  a_legs: { slot: 'legs', cls: 'archer', label: 'Trousers', armor: 7, names: ['Patched Trousers', 'Leather Trousers', 'Hunter Trousers', 'Ranger Breeches', 'Warden Trousers'] },
  a_gloves: { slot: 'gloves', cls: 'archer', label: 'Leather Gloves', armor: 3, names: ['Rag Wraps', 'Leather Gloves', 'Hunter Grips', 'Ranger Bracers', 'Warden Grips'] },
  // necklaces and rings (rings 19 Nov 2026, for both classes) carry maximum Life and Mana as base stats (`imp`, at item
  // level 1; it grows like armour does, and with the forge like their affixes: implicitOf). A necklace leans to life, a ring to mana
  amulet: { slot: 'amulet', label: 'Necklace', imp: { life: 7, mana: 5 }, names: ['Bone Charm', 'Copper Amulet', 'Silver Pendant', 'Gold Locket', 'Jewelled Torc'] },
  ring: { slot: 'ring', label: 'Ring', imp: { life: 5, mana: 7 }, names: ['Iron Band', 'Copper Ring', 'Silver Ring', 'Gold Signet', 'Jewelled Ring'] },
  // belts (17 Nov 2026): for both classes; a little armour, and only the belt's own three affixes (BELT_AFFIXES)
  belt: { slot: 'belt', label: 'Belt', armor: 2.5, names: ['Rope Belt', 'Leather Belt', 'Studded Belt', 'Plated Belt', 'Warden Girdle'] },
};
export const POTIONS = {
  hp_potion: { name: 'Healing Potion', label: 'Potion', desc: 'Restores 30% life +25', price: 15, stack: 5 },
  mp_potion: { name: 'Mana Potion', label: 'Potion', desc: 'Restores 40% mana +15', price: 12, stack: 5 },
};
// Potions (15 Nov 2026): a belt that holds BELT healing and BELT mana potions, and three bottle sizes. A bigger bottle
// can be bought from Mira at its level; once you have, that's your size: the potions you find and are given are that
// size too (Sim.retier). A potion restores over POTION_TIME seconds, not at once; it isn't lost if you're hit.
export const BELT = 5, POTION_TIME = 5;   // 15 Nov 2026: 3 -> 5 s, the user: "a bit slower"
export const POTION_TIERS = [
  { size: 'Small', lvl: 1, hp: [0.25, 30], mp: [0.30, 20], price: { hp_potion: 15, mp_potion: 12 } },
  { size: 'Medium', lvl: 15, hp: [0.35, 120], mp: [0.40, 60], price: { hp_potion: 70, mp_potion: 55 } },
  { size: 'Large', lvl: 30, hp: [0.45, 300], mp: [0.50, 140], price: { hp_potion: 220, mp_potion: 170 } },
];
// how many potions of a kind fit on your belt: BELT, plus what worn items add (hpPots / mpPots; only belts roll them as shipped)
export const BELT_AFFIXES = ['hpPots', 'mpPots', 'stRegenPct'];
export const beltCap = (equip, base) => { const k = base === 'hp_potion' ? 'hpPots' : 'mpPots'; let n = BELT; for (const s in equip || {}) n += equip[s]?.mods?.[k] || 0; return n; };   // from any worn item, should /editor/affixes put them elsewhere
export const potionTier = it => Math.max(1, Math.min(POTION_TIERS.length, it?.tier | 0 || 1));
// what a potion restores: share of the maximum + a flat amount
export const potionAmount = (it, max) => { const T = POTION_TIERS[potionTier(it) - 1], [f, add] = it.base === 'hp_potion' ? T.hp : T.mp; return Math.round(max * f + add); };
export const potionDesc = it => { const T = POTION_TIERS[potionTier(it) - 1], [f, add] = it.base === 'hp_potion' ? T.hp : T.mp; return `Restores ${Math.round(f * 100)}% ${it.base === 'hp_potion' ? 'life' : 'mana'} +${add} over ${POTION_TIME} seconds`; };

// stat key, label, roll range at item level 1, growth per level. Which item types roll each one: shared/maps/affixes.json
// (17 Nov 2026; edited at /editor/affixes), read into each affix's `on` by applyAffixPools below.
export const AFFIXES = {
  // growth per item level (`g`) made uneven 17 Nov 2026: Life and Armour grow faster (were 0.22 and 0.2), Attack Speed and
  // the crits flatter (were 0.015 and 0.03), so a high-level item's worth is in its defences and a low one can still roll speed
  life: { label: v => `+${v} to maximum Life`, r: [7, 14], g: 0.26 },   // (17 Dec 2026: 7-14, 4-10 armour; were 6-12, 3-8: so gear built to survive does)
  mana: { label: v => `+${v} to maximum Mana`, r: [5, 10], g: 0.2 },
  armor: { label: v => `+${v} to Armour`, r: [4, 10], g: 0.24 },
  flatDmg: { label: v => `Adds +${v} Damage`, r: [1, 3], g: 0.2 },
  dmgPct: { label: v => `+${v}% increased Damage`, r: [6, 14], g: 0.03, pct: true },
  asPct: { label: v => `+${v}% increased Attack Speed`, r: [3, 7], g: 0.01, pct: true },   // lowered 14 Nov 2026 (was 4-9, +2%/level)
  crit: { label: v => `+${v}% Critical Strike Chance`, r: [1, 3], g: 0.02, pct: true },
  critMulti: { label: v => `+${v}% Critical Strike Multiplier`, r: [8, 18], g: 0.02, pct: true },
  msPct: { label: v => `+${v}% increased Movement Speed`, r: [6, 14], g: 0.02, pct: true }, // the way to move faster than the base pace
  regen: { label: v => `Regenerate ${v} Life per second`, r: [0.5, 1.5], g: 0.15, dec: true },
  manaRegen: { label: v => `Regenerate ${v} Mana per second`, r: [0.3, 0.8], g: 0.06, dec: true },   // halved 15 Nov 2026 (mana came back too fast)
  stamina: { label: v => `+${v} to maximum Stamina`, r: [8, 16], g: 0.2 },   // more rolls before you're winded
  stRegen: { label: v => `Regenerate ${v} Stamina per second`, r: [1, 3], g: 0.1, dec: true },
  lifeOnHit: { label: v => `Gain ${v} Life per Hit`, r: [1, 3], g: 0.15 },
  // 19 Nov 2026 (the user): mana back with every hit, like Life per Hit (each hit that isn't damage over time). Smaller, as mana pools are
  manaOnHit: { label: v => `Gain ${v} Mana per Hit`, r: [1, 2], g: 0.08 },
  block: { label: v => `+${v}% Chance to Block`, r: [3, 7], g: 0.02, pct: true },
  // lowered 14 Nov 2026 (were 6-14% and 10-25%, +3% per item level; a full set stacked far too high), and rarer to roll
  mf: { label: v => `+${v}% increased Rarity of Items found`, r: [3, 7], g: 0.015, pct: true, w: 0.6 },
  gf: { label: v => `+${v}% increased Gold found`, r: [5, 12], g: 0.015, pct: true, w: 0.6 },
  // attributes (14 Nov 2026; what they do: skills.js ATTR). Not tied to a class: each is some use to both
  // raised 17 Dec 2026 (were 2-5, +7%/level; all 1-3, +6%), with Strength giving life and Dexterity more bow damage: worth building round
  str: { label: v => `+${v} to Strength`, r: [3, 7], g: 0.09 },
  dex: { label: v => `+${v} to Dexterity`, r: [3, 7], g: 0.09 },
  int: { label: v => `+${v} to Intelligence`, r: [3, 7], g: 0.09 },
  allAttr: { label: v => `+${v} to all Attributes`, r: [1, 3], g: 0.08, w: 0.3 },
  // the archer's elements (14 Nov 2026): gear that follows the skill tree. They roll only on items found by archers (or
  // for no class in particular), mostly on bows, crossbows, gloves, helmets and necklaces; `w` is how often they come up
  // against the other affixes (1 = as often). How each works: Sim.damage, Sim.ignite / poison / chill, Sim.imbue.
  fireDmg: { label: v => `+${v}% Fire Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'fire' },
  lightDmg: { label: v => `+${v}% Lightning Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'lightning' },
  psnDmg: { label: v => `+${v}% Poison Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'poison' },
  frostDmg: { label: v => `+${v}% Frost Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'frost' },
  firePen: { label: v => `Fire Damage ignores ${v}% of enemy Fire Resistance`, r: [5, 10], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'fire' },
  lightPen: { label: v => `Lightning Damage ignores ${v}% of enemy Lightning Resistance`, r: [5, 10], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'lightning' },
  psnPen: { label: v => `Poison Damage ignores ${v}% of enemy Poison Resistance`, r: [5, 10], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'poison' },
  frostPen: { label: v => `Frost Damage ignores ${v}% of enemy Frost Resistance`, r: [5, 10], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'frost' },
  fireSkills: { label: v => `+${v} to Fire skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'fire' },
  lightSkills: { label: v => `+${v} to Lightning skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'lightning' },
  psnSkills: { label: v => `+${v} to Poison skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'poison' },
  frostSkills: { label: v => `+${v} to Frost skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'frost' },
  ignDur: { label: v => `Your Ignites last ${v}% longer`, r: [12, 24], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'fire' },
  chillEff: { label: v => `Your Chill slows ${v}% more`, r: [10, 20], g: 0.02, pct: true, cls: 'archer', w: 0.6, el: 'frost' },
  psnCap: { label: v => `+${v} to maximum Poison stacks on an enemy`, r: [1, 1], g: 0, cls: 'archer', w: 0.5, el: 'poison' },
  chains: { label: v => `Your Lightning arcs to ${v} more ${v > 1 ? 'enemies' : 'enemy'}`, r: [1, 1], g: 0, cls: 'archer', w: 0.5, el: 'lightning' },
  // a defence for both classes (17 Dec 2026; warriors too, the user: "Evasion should also work for warrior"): a chance to evade a
  // creature's hit completely, as the tree's Evasion (capped at 30% in all; Sim.damage). On helmets, body armour, gloves and boots
  evadeCh: { label: v => `+${v}% chance to evade a hit`, r: [4, 8], g: 0.02, pct: true, w: 0.7 },
  // the warrior's paths (17 Dec 2026, the user: "make sure that correct item affixes matter too"): his gear follows his skill
  // tree like the archer's elements do: more damage with one path's skills, or their levels. Warrior items only (and items for
  // no class in particular), on his weapons, shields, gloves, helmets, necklaces and rings. How: Sim.damage (wayDmg), rankOf
  furyDmg: { label: v => `+${v}% damage with Fury skills`, r: [8, 14], g: 0.02, pct: true, cls: 'warrior', el: 'fury' },
  bulwarkDmg: { label: v => `+${v}% damage with Bulwark skills`, r: [8, 14], g: 0.02, pct: true, cls: 'warrior', el: 'bulwark' },
  quakeDmg: { label: v => `+${v}% damage with Earthbreaker skills`, r: [8, 14], g: 0.02, pct: true, cls: 'warrior', el: 'quake' },
  furySkills: { label: v => `+${v} to Fury skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'fury' },
  bulwarkSkills: { label: v => `+${v} to Bulwark skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'bulwark' },
  quakeSkills: { label: v => `+${v} to Earthbreaker skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'quake' },
  // status chances on any hit, whatever the skill's element (9 Dec 2026, the user: a lightning archer's gear can freeze, a frost one's
  // burn, and so on): offensive items only (weapons, gloves, rings, necklaces), both classes. How each works: Sim.gearProcs
  frzOnHit: { label: v => `${v}% chance to Freeze on Hit`, r: [2, 4], g: 0.01, pct: true, w: 0.5 },
  ignOnHit: { label: v => `${v}% chance to Ignite on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  psnOnHit: { label: v => `${v}% chance to Poison on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  shockOnHit: { label: v => `${v}% chance to Shock on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  // resistances (17 Nov 2026), Frost first: the glacier's creatures turn part of each blow to frost (ENEMY `frost` in
  // shared/sim.js), which armour doesn't stop and this does; it also shortens Chill on you. Capped at RES_CAP
  frostRes: { label: v => `+${v}% Frost Resistance`, r: [4, 8], g: 0.02, pct: true },
  // and fire (17 Nov 2026): the Ashen Bears and the Hollow Deep's cultists and king strike partly with fire (ENEMY `fire`)
  fireRes: { label: v => `+${v}% Fire Resistance`, r: [4, 8], g: 0.02, pct: true },
  // the belt's own, and the only ones it rolls (17 Nov 2026): more potions on the belt, stamina back faster
  hpPots: { label: v => `+${v} to maximum Healing Potions`, r: [1, 2], g: 0.04 },
  mpPots: { label: v => `+${v} to maximum Mana Potions`, r: [1, 2], g: 0.04 },
  stRegenPct: { label: v => `+${v}% increased Stamina Regeneration`, r: [8, 16], g: 0.02, pct: true },
};
// which item types roll which affixes (shared/maps/affixes.json: { pools: { itemType: [affix keys] } }). The archer's leather
// bases take whatever the plate base of their slot can roll. Called again when /editor/affixes saves (dev servers only).
export const RES_CAP = 75;   // the most resistance to an element anyone can have, in %
export const AFFIX_TYPES = Object.keys(BASES).filter(b => !b.startsWith('a_'));
export function applyAffixPools(file) {
  for (const A of Object.values(AFFIXES)) A.on = [];
  for (const [t, keys] of Object.entries(file.pools || {})) for (const k of keys) if (AFFIXES[k] && BASES[t]) {
    AFFIXES[k].on.push(t); if (BASES['a_' + t]) AFFIXES[k].on.push('a_' + t);
  }
}
applyAffixPools(POOLS);
// an armour base's slot name (the leather ones are a_<slot>): pictures and ground models are by slot
export const slotBase = base => base?.startsWith('a_') ? base.slice(2) : base;
// each element's stats, by element (Sim.damage looks a hit's element up here)
export const EL_STATS = { fire: { dmg: 'fireDmg', pen: 'firePen', skills: 'fireSkills' }, lightning: { dmg: 'lightDmg', pen: 'lightPen', skills: 'lightSkills' },
  poison: { dmg: 'psnDmg', pen: 'psnPen', skills: 'psnSkills' }, frost: { dmg: 'frostDmg', pen: 'frostPen', skills: 'frostSkills' } };

export const RARE_A = ['Grim', 'Dread', 'Storm', 'Blood', 'Raven', 'Ash', 'Iron', 'Gloom', 'Wolf', 'Bone', 'Rust', 'Ember', 'Hollow', 'Crow'];
export const RARE_B = ['Bite', 'Fang', 'Ward', 'Edge', 'Shroud', 'Song', 'Call', 'Brand', 'Veil', 'Mark', 'Thorn', 'Grip', 'Stride', 'Cowl', 'Coil'];
export const UNIQUE_OF = ['of the Watch', 'of Saint Aldo', 'of the Drowned', 'of Harrowmere', 'of the Gallows', 'of the Last Light', 'of the Tide', 'of Ravenhold'];
// a Unique always carries its name's bonus (14 Nov 2026), on top of its random ones: "of the Watch" always adds armour
export const UNIQUE_BONUS = { 'of the Watch': 'armor', 'of Saint Aldo': 'regen', 'of the Drowned': 'manaRegen', 'of Harrowmere': 'life', 'of the Gallows': 'critMulti',
  'of the Last Light': 'mf', 'of the Tide': 'msPct', 'of Ravenhold': 'gf' };

// ---- Legendaries (14 Nov 2026): each is one hand-made item, the same every time it drops: its name, its base, a special
// effect that changes how you play (Sim: `p.S.leg[id]`); ones with `bases` are for both classes (plate when a warrior finds it,
// leather for an archer), fixed bonuses ([min, max], scaled with item level like any
// affix), and two more random affixes. Class-bound ones only drop for that class (or for no class in particular).
// The Ouroboros, the Legendary ring (19 Nov 2026): every `mana` you spend on skills wakes the serpent for `dur` s, in which
// skills cost nothing and Life and Mana per Hit count `perHit` times (Sim.fire, Sim.damage; shown as the 'ouro' buff)
export const OURO = { mana: 150, dur: 4, perHit: 2 };
const runeboundAffixes = {
  a_helmet: { crit: [2, 4], mana: [8, 14] },
  a_body: { armor: [8, 14], life: [12, 20] },
  a_gloves: { asPct: [4, 7], dex: [2, 4] },
  a_boots: { msPct: [4, 7], stamina: [6, 10] },
  a_legs: { armor: [6, 10], evadeCh: [3, 5] },
  bow: { dmgPct: [8, 14], critMulti: [8, 15] },
};
export const RUNES = {
  mana: 3, manaCooldown: 2,
  guardLife: 75, guardPercent: 5,
  basicHits: 4, basicPercent: 12,
  rollRefund: 3,
  lowLife: 50, stamina: 8, staminaCooldown: 10,
  distance: 8, skillPercent: 4,
};
const runePowers = {
  a_helmet: `Direct critical hits restore ${RUNES.mana} Mana. Once every ${RUNES.manaCooldown} s.`,
  a_body: `Above ${RUNES.guardLife}% Life, take ${RUNES.guardPercent}% less damage from direct hits.`,
  a_gloves: `Every ${RUNES.basicHits}th basic hit deals ${RUNES.basicPercent}% more damage.`,
  a_boots: `Each successful roll refunds ${RUNES.rollRefund} Stamina.`,
  a_legs: `When a hit leaves you below ${RUNES.lowLife}% Life, recover ${RUNES.stamina} Stamina. Once every ${RUNES.staminaCooldown} s.`,
  bow: `Direct skill hits deal ${RUNES.skillPercent}% more damage to targets at least ${RUNES.distance} m away.`,
};
const runeboundEntries = Object.entries(RUNEBOUND);
const runeboundLevel = 15;
const wandererEntries = Object.entries(WANDERER);
const blackstormEntries = Object.entries(BLACKSTORM);
const slotsOf = (entries, field) => Object.fromEntries(entries.map(([base, piece]) => [BASES[base].slot, field(base, piece)]));

export const LEGENDARIES = {
  emberheart: { name: 'Emberheart', base: 'bow', desc: 'Every 4th arrow explodes in fire: 60% of its damage to enemies within 2.5 m, setting them alight.', fixed: { fireDmg: [20, 30], ignDur: [20, 30] } },
  sorrowmaker: { name: 'Sorrowmaker', base: 'crossbow', desc: 'Critical hits call lightning down on the target: 60% of the hit to every enemy within 2.5 m.', fixed: { lightDmg: [20, 30], crit: [3, 5] } },
  widow: { name: "Widow's Kiss", base: 'gloves', bases: ['gloves', 'a_gloves'], desc: 'Enemies you poison take 15% more damage from every source while the poison lasts.', fixed: { psnDmg: [15, 25], psnCap: [1, 1] } },
  blacktide: { name: 'The Black Tide', base: 'amulet', desc: 'Killing a chilled enemy shatters it: everything within 3.5 m is frozen for 1.2 s and takes frost damage.', fixed: { frostDmg: [15, 25], chillEff: [15, 25] } },
  pilgrim: { name: 'The Grey Pilgrim', base: 'boots', bases: ['boots', 'a_boots'], desc: 'After you roll, your next hit within 2.5 s deals 50% more damage.', fixed: { msPct: [10, 16], stRegen: [3, 5] } },
  nightfall: { name: 'Nightfall', base: 'body', bases: ['body', 'a_body'], desc: 'When a hit drops you below 30% life, you take 50% less damage for 3 s. Once every 20 s.', fixed: { life: [20, 30], armor: [10, 16] } },
  wolfsbane: { name: 'Wolfsbane', base: 'helmet', bases: ['helmet', 'a_helmet'], desc: 'You deal 40% more damage to wolves and bears.', fixed: { crit: [2, 4], life: [12, 20] } },
  oathbreaker: { name: 'Oathbreaker', base: 'sword2', desc: 'Every 3rd attack also cleaves every enemy around you for 50% of its damage.', fixed: { dmgPct: [20, 30], lifeOnHit: [3, 5] } },
  hangman: { name: "Hangman's Mercy", base: 'hammer', desc: 'Your hits execute ordinary (not elite) enemies left below 15% life.', fixed: { dmgPct: [15, 25], critMulti: [20, 35] } },
  // Frostfang Glacier's bosses (14 Nov 2026): each drops its own, and only it (`boss`: never rolled at random elsewhere)
  prism: { name: "The Matron's Prism", base: 'amulet', boss: 'crystal_matron', desc: 'Critical hits restore 2% of your life.', fixed: { crit: [3, 5], life: [12, 20] } },
  wardenstride: { name: 'Wardenstride', base: 'a_boots', bases: ['boots', 'a_boots'], boss: 'bridge_warden', desc: 'Nothing can knock you back, and Chill slows you half as much.', fixed: { armor: [10, 16], msPct: [6, 10] } },
  heraldveil: { name: "The Herald's Veil", base: 'a_helmet', bases: ['helmet', 'a_helmet'], boss: 'pale_herald', desc: 'Whatever strikes you is chilled for 2 s.', fixed: { life: [12, 20], armor: [8, 14] } },
  glacierbreaker: { name: 'Glacierbreaker', base: 'bow', boss: 'frost_colossus', desc: 'Your hits on chilled enemies have a 20% chance to freeze them for 1 s.', fixed: { frostDmg: [20, 30], crit: [3, 5] } },
  // the belt's (17 Nov 2026): for both classes, the potion slot made interesting
  remedy: { name: 'The Bitter Remedy', base: 'belt', desc: 'Your potions work 40% faster, and drinking one shakes off Chill and keeps it off you for 4 s.', fixed: { hpPots: [1, 2], life: [12, 20] } },
  // the ring's (19 Nov 2026, the user: "add a legendary ring"): for both classes, built on Life and Mana per Hit
  ouroboros: { name: 'The Ouroboros', base: 'ring', desc: `Every ${OURO.mana} mana you spend on skills wakes the serpent: for ${OURO.dur} s your skills cost no mana, and your Life and Mana per Hit are doubled.`, fixed: { lifeOnHit: [2, 4], manaOnHit: [2, 3] } },
  saintsruin: { name: "Saint's Ruin", base: 'shield', desc: 'Blocking a hit sends out a holy shock: your weapon damage to every enemy within 3 m. At most once a second.', fixed: { block: [5, 9], armor: [10, 16] } },
  ...Object.fromEntries(runeboundEntries.map(([base, piece]) => [piece.appearance, {
    base, name: piece.name, appearance: piece.appearance, set: 'runebound', minLevel: runeboundLevel,
    desc: runePowers[base],
    fixed: runeboundAffixes[base],
  }])),
};
export const LEGEND = Object.values(LEGENDARIES).map(L => L.name);

// ---- Sets (14 Nov 2026): matching pieces that grant more the more of them you wear (Sim and computeStats read the bonuses).
export const SETS = {
  runebound: {
    name: 'Runebound', cls: 'archer', rarity: 3, minLevel: runeboundLevel, color: '#82e5f6',
    pieces: Object.fromEntries(runeboundEntries.map(([base, piece]) => [BASES[base].slot, piece.name])),
    base: Object.fromEntries(runeboundEntries.map(([base]) => [BASES[base].slot, base])),
    bonus: { 2: { dex: 5 }, 4: { asPct: 10 }, 5: { crit: 5, critMulti: 20 }, 6: { dmgPct: 10 } },
    text: { 2: '+5 Dexterity', 4: '+10% Attack Speed', 5: '+5% Critical Chance and +20% Critical Multiplier', 6: '+10% Damage' },
  },
  // a Rare set (21 Dec 2026): a Rare of its base, found by an archer from level 6, is one of its pieces now and then
  wanderer: {
    name: 'The Raven Wanderer', cls: 'archer', rarity: 1, minLevel: 6, chance: 0.15, color: '#c9a86a',
    pieces: slotsOf(wandererEntries, (base, piece) => piece.name),
    base: slotsOf(wandererEntries, base => base),
    appearance: slotsOf(wandererEntries, (base, piece) => piece.appearance),
    bonus: { 2: { dex: 4 }, 3: { msPct: 6 }, 5: { asPct: 6, crit: 3 }, 6: { evadeCh: 5 } },
    text: { 2: '+4 Dexterity', 3: '+6% Movement Speed', 5: '+6% Attack Speed and +3% Critical Chance', 6: '+5% chance to evade a hit' },
  },
  // a Unique set built round Lightning
  blackstorm: {
    name: 'The Blackstorm', cls: 'archer', minLevel: 12, chance: 0.15, color: '#a874ff',
    pieces: slotsOf(blackstormEntries, (base, piece) => piece.name),
    base: slotsOf(blackstormEntries, base => base),
    appearance: slotsOf(blackstormEntries, (base, piece) => piece.appearance),
    bonus: { 2: { lightDmg: 15 }, 3: { lightPen: 10 }, 4: { lightSkills: 1, critMulti: 15 }, 5: { lightDmg: 15, crit: 4 }, 6: { shockOnHit: 10 } },
    text: {
      2: '+15% Lightning Damage',
      3: 'Lightning Damage ignores 10% of enemy Lightning Resistance',
      4: '+1 to Lightning skills and +15% Critical Multiplier',
      5: '+15% Lightning Damage and +4% Critical Chance',
      6: '10% chance to Shock on Hit',
    },
  },
  hunter: {
    name: "The Huntsman's Garb", cls: 'archer', color: '#6fd36f',
    pieces: { helmet: "Huntsman's Hood", body: "Huntsman's Jerkin", gloves: "Huntsman's Grips", boots: "Huntsman's Treads", weapon: "Huntsman's Longbow", amulet: "Huntsman's Fang" },
    base: { weapon: 'bow', helmet: 'a_helmet', body: 'a_body', gloves: 'a_gloves', boots: 'a_boots' },   // each slot's base
    bonus: { 2: { msPct: 10 }, 4: { extraArrows: 1 }, 6: { statusDur: 30 } },
    text: { 2: '+10% Movement Speed', 4: 'Forked Volley fires 1 more arrow', 6: 'Your Ignite, Poison, Chill and Freeze last 30% longer' },
  },
  // the second archer set (17 Nov 2026), built round one element, Frost: for the frost path and the glacier. A crossbow,
  // where the Huntsman's is a bow, so both weapons have a set
  rime: {
    name: "The Rimewalker's Vigil", cls: 'archer', color: '#7fd4f0',
    pieces: { helmet: "Rimewalker's Cowl", body: "Rimewalker's Mantle", gloves: "Rimewalker's Grasp", boots: "Rimewalker's Treads", weapon: "Rimewalker's Arbalest", amulet: "Rimewalker's Shard" },
    base: { weapon: 'crossbow', helmet: 'a_helmet', body: 'a_body', gloves: 'a_gloves', boots: 'a_boots' },
    bonus: { 2: { frostDmg: 15, frostRes: 15 }, 4: { chillEff: 25, frostSkills: 1 }, 6: { frostDmg: 25, frostPen: 15 } },
    text: { 2: '+15% Frost Damage and +15% Frost Resistance', 4: 'Your Chill slows 25% more, and +1 to Frost skills', 6: '+25% Frost Damage, and Frost Damage ignores 15% of enemy Frost Resistance' },
  },
};
export const SET_CHANCE = 0.3;   // a Unique of a set's base, found by (or for) its class, is a piece of that set this often: each set its own chance (17 Nov 2026)
// the sets an item of this base and rarity could belong to, for this class and level (Unique sets, and Rare ones).
// Legendary sets drop as Legendaries instead.
const setsOf = (base, cls, rarity, ilvl) => Object.entries(SETS).filter(([, set]) =>
  (set.rarity ?? 2) === rarity && rarity < 3 && cls === set.cls && ilvl >= (set.minLevel ?? 1) &&
  Object.keys(set.pieces).some(slot => (set.base?.[slot] || slot) === base));

// one of the sets that fit, or none: each set its own chance (with two sets, 30% one, 30% the other, 40% neither)
function rollSetPiece(fits) {
  let r = rand();
  for (const fit of fits) {
    const chance = fit[1].chance ?? SET_CHANCE;
    if (r < chance) return fit;
    r -= chance;
  }
  return null;
}
// how many pieces of each set someone wears: { hunter: 4 }
export function setCounts(equip) { const n = {}; for (const sl of SLOTS) { const it = equip?.[sl]; if (it?.set) n[it.set] = (n[it.set] || 0) + 1; } return n; }

// the random source for rolling items: Math.random, or a seeded one inside withSeed, so the same item can be
// rolled again on the client (a quest reward shown before you claim it) and on the server (the one you get)
let rand = Math.random;
const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const seedOf = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function withSeed(seed, fn) { const before = rand; rand = seeded(seed); try { return fn(); } finally { rand = before; } }
const R = (a, b) => a + rand() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const pick = a => a[Math.floor(rand() * a.length)];
const scale = (lvl, g) => 1 + g * (lvl - 1);
let uidN = 1;
export const newUid = () => 'i' + Date.now().toString(36) + (uidN++).toString(36);

// rarity of a dropped item, out of 100: Normal 78, Rare 18, Unique 3.8, Legendary 0.2 (1 item in 500).
// Item Rarity (mf) raises the odds of everything above Normal.
export const RARITY_WEIGHTS = [78, 18, 3.8, 0.2];
export function rollRarity(mf = 0) {
  const k = 1 + mf / 100, w = RARITY_WEIGHTS.map((v, i) => i ? v * k : v), tot = w.reduce((a, b) => a + b);
  let r = rand() * tot; for (let i = 0; i < 4; i++) { if ((r -= w[i]) < 0) return i; } return 0;
}

// an item's affixes: a Legendary's fixed bonuses first, then the random ones, picked by weight from those its type can roll
// (shared/maps/affixes.json; elemental ones only for archers, or no class in particular), with no repeats. Each roll also
// keeps the range it came from (rng: what it could have been, lowest to highest), for its quality. `roll` is returned for
// a Unique's name bonus. Used by genItem and by Wyrdstones (rerollAffixes).
function rollMods(base, rar, ilvl, itemCls, leg, keep = {}) {   // keep: { key: [value, range] } already on the item, left as they are (stones)
  const RR = RARITY[rar], mods = {}, rng = {};
  for (const [k, [v, r]] of Object.entries(keep)) { mods[k] = v; rng[k] = r; }
  const options = Object.keys(AFFIXES).filter(k => AFFIXES[k].on.includes(base) && (!AFFIXES[k].cls || !itemCls || AFFIXES[k].cls === itemCls) && !(leg?.fixed?.[k]) && !(k in keep));
  const roll = (k, range = AFFIXES[k].r, mul = RR.affMul) => { const A = AFFIXES[k], b = affixBounds(k, ilvl, range, mul); rng[k] = rng[k] ? [rng[k][0] + b[0], rng[k][1] + b[1]] : b;
    return roundAff(A, R(range[0], range[1]) * scale(ilvl, A.g) * mul); };
  if (leg) for (const [k, range] of Object.entries(leg.fixed)) if (!(k in keep)) mods[k] = roll(k, range, 1);   // a Legendary's own bonuses, listed first
  const kept = Object.keys(keep).filter(k => !leg?.fixed?.[k]).length;   // kept random affixes count toward the item's number
  const n = (leg ? 2 : RI(RR.affixes[0], RR.affixes[1])) - kept;   // 17 Nov 2026: Normal items roll 1 too (was 0; necklaces and belts already had 1)
  for (let i = 0; i < n && options.length; i++) {
    let r = rand() * options.reduce((a, k) => a + (AFFIXES[k].w ?? 1), 0), j = 0;
    while (j < options.length - 1 && (r -= AFFIXES[options[j]].w ?? 1) > 0) j++;
    const k = options.splice(j, 1)[0]; mods[k] = roll(k);
  }
  return { mods, rng, roll };
}
export function genItem(ilvl, { rarity, mf = 0, cls, base, leg: want } = {}) {
  ilvl = Math.max(1, Math.round(ilvl));
  const forced = !!base;
  if (!base) {
    const keys = Object.keys(BASES);
    const pool = cls && rand() < 0.6 ? keys.filter(k => !BASES[k].cls || BASES[k].cls === cls) : keys;
    base = pick(pool);
  }
  let rar = rarity ?? rollRarity(mf), legId = null, leg = null, setPiece = null;
  // a Legendary is one of the hand-made ones: of the base asked for, or one for this class (or for no class) when free to choose
  if (want && LEGENDARIES[want] && ilvl >= (LEGENDARIES[want].minLevel ?? 1)) {
    rar = 3; legId = want; leg = LEGENDARIES[want]; base = leg.bases ? (cls === 'warrior' ? leg.bases[0] : leg.bases[leg.bases.length - 1]) : leg.base;
  } else if (rar === 3) {
    const fits = Object.entries(LEGENDARIES).filter(([, entry]) => {
      if (entry.boss || ilvl < (entry.minLevel ?? 1)) return false;
      if (forced) return (entry.bases || [entry.base]).includes(base);
      return entry.bases || !BASES[entry.base].cls || !cls || BASES[entry.base].cls === cls;
    });
    if (fits.length) { [legId, leg] = pick(fits); base = forced ? base : leg.bases ? (cls === 'archer' ? leg.bases[1] : cls === 'warrior' ? leg.bases[0] : pick(leg.bases)) : leg.base; }
  }
  // a Unique may be a set piece of its base, for its set's class
  // each set its own chance (17 Nov 2026): with two sets on the base, 30% one, 30% the other, 40% neither
  const setFits = setsOf(base, cls, rar, ilvl);
  if (setFits.length) setPiece = rollSetPiece(setFits);
  const B = BASES[base], RR = RARITY[rar];
  const tier = Math.min(4, Math.floor((ilvl - 1) / 4)), s = scale(ilvl, 0.14) * RR.baseMul;
  const st = {};
  if (B.dmg) { st.dmgMin = Math.round(B.dmg[0] * s); st.dmgMax = Math.round(B.dmg[1] * s); st.aps = B.aps; st.range = B.range; }
  if (B.armor) st.armor = Math.round(B.armor * scale(ilvl, 0.18) * RR.baseMul);
  if (B.block) st.block = B.block;
  const { mods, rng, roll } = rollMods(base, rar, ilvl, B.cls || cls, leg);
  let name = B.names[tier], extra = {};
  if (rar === 1) name = pick(RARE_A) + ' ' + pick(RARE_B);
  if (setPiece) {
    const [id, set] = setPiece;
    name = set.pieces[B.slot];
    extra = { set: id, cls: set.cls };
    if (set.appearance?.[B.slot]) extra.appearance = set.appearance[B.slot];
  } else if (rar === 2) { const suf = pick(UNIQUE_OF), k = UNIQUE_BONUS[suf]; name = B.names[tier] + ' ' + suf; if (k && AFFIXES[k].on.includes(base)) mods[k] = (mods[k] || 0) + roll(k, AFFIXES[k].r, 0.8); }   // its name's bonus (a belt keeps to its own three)
  if (leg) {
    name = leg.name;
    extra = { leg: legId };
    if (leg.bases) extra.cls = 'any';
    if (leg.set) extra.set = leg.set;
    if (leg.appearance) extra.appearance = leg.appearance;
  }
  else if (rar === 3) name = B.names[tier] + ' of Legend';   // a base no hand-made Legendary uses (only when the base is forced)
  for (const k in mods) st[k] = (st[k] || 0) + mods[k];
  const value = Math.round(10 * Math.pow(ilvl, 1.3) * RR.value);
  return { uid: newUid(), base, slot: B.slot, cls: B.cls || 'any', name, rarity: rar, lvl: ilvl, stats: st, mods, rng, value, ...extra };
}

// ---- item quality (14 Nov 2026): how good an item's rolls are. Each affix's value sits somewhere in the range it could roll
// at that item level and rarity; 0% is the lowest it could be, 100% the highest. An item's quality is the average over its
// affixes (ones that can only be one value, like "+1 to Fire skills", don't count). The forge doesn't change it: quality is
// measured on the rolls as they dropped (a forged necklace's maximums grow with its bonuses).
const roundAff = (A, v) => A.dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
export function affixBounds(k, ilvl, range, mul) { const A = AFFIXES[k], sc = scale(ilvl, A.g) * mul; return [roundAff(A, range[0] * sc), roundAff(A, range[1] * sc)]; }
// [lowest, highest] for an affix on an item: kept since it dropped, or worked out for items from before
export function affixRange(it, k) {
  if (it.rng?.[k]) return it.rng[k];
  const A = AFFIXES[k]; if (!A) return null;
  const fixed = it.leg && LEGENDARIES[it.leg]?.fixed?.[k];
  let b = fixed ? affixBounds(k, it.lvl, fixed, 1) : affixBounds(k, it.lvl, A.r, RARITY[it.rarity]?.affMul || 1);
  const suf = it.rarity === 2 && !it.set && UNIQUE_OF.find(u => it.name.endsWith(u));
  if (suf && UNIQUE_BONUS[suf] === k) { const u = affixBounds(k, it.lvl, A.r, 0.8); b = it.mods[k] > b[1] ? [b[0] + u[0], b[1] + u[1]] : b; }   // the name's bonus on top
  return b;
}
export function affixQuality(it, k) { const r = affixRange(it, k); if (!r || r[1] <= r[0]) return null; return Math.max(0, Math.min(1, (it.mods[k] - r[0]) / (r[1] - r[0]))); }
// the item's quality in %, or null when it has nothing to roll. 18 Nov 2026: each affix slot its rarity still has free
// (openAffixSlots, which a Graftstone can fill) counts as a 0% roll, so only a full item can be 100%
export function itemQuality(it) {
  if (!it || isStack(it)) return null;
  const q = Object.keys(it.mods || {}).map(k => affixQuality(it, k)).filter(v => v != null), open = openAffixSlots(it);
  return q.length || open ? Math.round(q.reduce((a, b) => a + b, 0) / (q.length + open) * 100) : null;
}
// the highest an affix could be on this item, at its forge level (only necklaces' and rings' bonuses grow with the forge)
export function affixMax(it, k, up = upOf(it)) { const r = affixRange(it, k); if (!r) return null; const km = isJewel(it) ? 1 + FORGE.aff * up : 1; return km === 1 ? r[1] : roundAff(AFFIXES[k], r[1] * km); }
// ---- affix tiers (17 Nov 2026): where an affix's number sits in the range it could have rolled on that item (its level
// and rarity), in five equal bands: T1 the top fifth, T5 the bottom. Shown on every affix line, in the Sealstone picker and
// in the stones' log lines, so a player can tell a roll worth keeping. Affixes that can only be one number have none.
export const AFFIX_TIERS = 5;
export const TIER_COL = ['', '#ff9a4a', '#f2d24a', '#8fd47a', '#c8c2b4', '#8a8270'];   // T1..T5
export const affixTier = (it, k) => { const q = affixQuality(it, k); return q == null ? null : AFFIX_TIERS - Math.min(AFFIX_TIERS - 1, Math.floor(q * AFFIX_TIERS)); };
export const qualityTier = q => q == null ? '' : q >= 100 ? 'perfect' : q >= 95 ? 'gold' : q >= 80 ? 'good' : q >= 50 ? 'fair' : 'poor';

// ---- crafting stones (17 Nov 2026). Bag items (slot 'stone', base = their kind) that stack up to STONE_STACK in a cell;
// drag one onto an item, in the bag or worn, to change its affixes (Sim.useStone). Only an item's random affixes are
// touched: a Legendary's own fixed bonuses and a Unique's name bonus stay. Found in Rift Stones, guardians and bosses,
// and now and then on creatures (STONE_DROP; the kind is picked by `w`).
export const STONE_STACK = 250;
export const STONES = {
  wyrd: { name: 'Wyrdstone', col: '#b48cff', glow: 0x7a4cff, w: 50, desc: "Rolls an item's affixes anew, as if it had just dropped." },
  graft: { name: 'Graftstone', col: '#8fd47a', glow: 0x38a838, w: 20, desc: 'Adds one random affix to an item with room for it (Normal 1, Rare 3, Unique 4, Legendary 2 besides its own).' },
  hollow: { name: 'Hollowstone', col: '#a8b8cc', glow: 0x5a7090, w: 20, desc: 'Takes one random affix off an item.' },
  crown: { name: 'Crownstone', col: '#ff9a4a', glow: 0xd8601a, w: 6, chance: 0.25, desc: 'Makes a Normal item Rare. On a Rare: a 1 in 4 chance to make it Unique, or the stone crumbles.' },
  seal: { name: 'Sealstone', col: '#5ad2c8', glow: 0x1a9a90, w: 4, desc: 'Keeps the one affix you choose and rolls all the others anew.' },
};
export const STONE_DROP = { creature: 0.015, elite: 0.07, stone: [2, 3], mini: [1, 2], boss: [3, 4] };   // a creature: the chance of one; the rest: how many. About halved 18 Nov 2026 (was 0.03, 0.15, 3-5, 3-4, 5-8)
export const genStone = (kind, qty = 1) => ({ uid: newUid(), base: kind, slot: 'stone', cls: 'any', name: STONES[kind].name, rarity: 0, lvl: 1, qty: Math.max(1, Math.min(qty | 0, STONE_STACK)), stats: {}, mods: {}, value: 0 });
export const pickStone = () => { let r = rand() * Object.values(STONES).reduce((a, S) => a + S.w, 0); for (const [k, S] of Object.entries(STONES)) if ((r -= S.w) <= 0) return k; return 'wyrd'; };
// n stones of random kinds, as drops: one stack per kind
export const stoneDrops = n => { const c = {}; for (let i = 0; i < n; i++) { const k = pickStone(); c[k] = (c[k] || 0) + 1; } return Object.entries(c).map(([k, q]) => ({ item: genStone(k, q) })); };
export const isStack = it => it?.slot === 'potion' || it?.slot === 'stone' || it?.slot === 'socket' || it?.slot === 'book';   // potions, stones, gem sockets and skill books: counted, not gear
export const canStone = it => !!it && !isStack(it) && !it.qi && !!BASES[it.base];
const itemClsOf = (it, cls) => BASES[it.base]?.cls || (it.cls && it.cls !== 'any' ? it.cls : cls);
const nameBonusKey = it => { const suf = it.rarity === 2 && !it.set && UNIQUE_OF.find(u => it.name.endsWith(u)), k = suf && UNIQUE_BONUS[suf]; return k && AFFIXES[k]?.on.includes(it.base) ? k : null; };
// the affixes a stone may touch: not a Legendary's fixed ones, not a Unique's name bonus
export const randomAffixes = it => Object.keys(it?.mods || {}).filter(k => AFFIXES[k] && !(it.leg && LEGENDARIES[it.leg]?.fixed?.[k]) && k !== nameBonusKey(it));
export const affixRoom = it => (it.leg ? 2 : RARITY[it.rarity | 0].affixes[1]) - randomAffixes(it).length;
// the affixes a Graftstone could add: ones its type rolls, for its class, not already on it
const graftOptions = (it, cls) => { const leg = it.leg ? LEGENDARIES[it.leg] : null, ic = itemClsOf(it, cls);
  return Object.keys(AFFIXES).filter(k => AFFIXES[k].on.includes(it.base) && (!AFFIXES[k].cls || !ic || AFFIXES[k].cls === ic) && !(k in (it.mods || {})) && !leg?.fixed?.[k]); };
// how many more random affixes the item could take (its rarity's most, less what it has, if its type has any left to roll)
export const openAffixSlots = it => !it || isStack(it) || !BASES[it.base] ? 0 : Math.max(0, Math.min(affixRoom(it), graftOptions(it).length));
// whether a stone can work on an item (the bag lights those up while you drag it; Sim.useStone checks the same)
export const stoneFits = (kind, it) => canStone(it) && (kind === 'graft' ? affixRoom(it) > 0 : kind === 'hollow' || kind === 'seal' ? randomAffixes(it).length > 0 : kind === 'crown' ? (it.rarity | 0) < 2 && !it.leg && !it.set : true);
const rollOne = (k, ilvl, range, mul) => [roundAff(AFFIXES[k], R(range[0], range[1]) * scale(ilvl, AFFIXES[k].g) * mul), affixBounds(k, ilvl, range, mul)];
const setStat = (it, k, v) => { v = AFFIXES[k]?.dec ? Math.round(v * 10) / 10 : v; if (Math.abs(v) < 1e-9 && !(k in BASE_STAT)) delete it.stats[k]; else it.stats[k] = v; };
const BASE_STAT = { dmgMin: 1, dmgMax: 1, aps: 1, range: 1, armor: 1, block: 1 };
function takeAffix(it, k) { if (k in it.stats) setStat(it, k, it.stats[k] - it.mods[k]); delete it.mods[k]; if (it.rng) delete it.rng[k]; }
function putAffix(it, k, [v, b]) { it.mods[k] = (it.mods[k] || 0) + v; it.rng ||= {}; it.rng[k] = it.rng[k] ? [it.rng[k][0] + b[0], it.rng[k][1] + b[1]] : b; setStat(it, k, (it.stats[k] || 0) + v); }
// Wyrdstone (and Sealstone with `seal`, the affix to keep): the random affixes rolled anew for the item's rarity and level
export function rerollAffixes(it, cls, seal = null) {
  const leg = it.leg ? LEGENDARIES[it.leg] : null, keep = {}, uk = nameBonusKey(it);
  it.stats ||= {}; it.mods ||= {};
  for (const k of Object.keys(it.mods)) {
    if (leg?.fixed?.[k] || k === seal) { keep[k] = [it.mods[k], it.rng?.[k] || affixRange(it, k)]; continue; }
    if (k in it.stats) setStat(it, k, it.stats[k] - it.mods[k]);   // the old ones out of the item's stats
  }
  const { mods, rng, roll } = rollMods(it.base, it.rarity | 0, it.lvl || 1, itemClsOf(it, cls), leg, keep);
  if (uk && uk !== seal) mods[uk] = (mods[uk] || 0) + roll(uk, AFFIXES[uk].r, 0.8);   // a Unique's name bonus, again
  for (const k in mods) if (!keep[k]) setStat(it, k, (it.stats[k] || 0) + mods[k]);
  it.mods = mods; it.rng = rng;
  return it;
}
// Graftstone: one more random affix, if the item has room. Returns its key, or null
export function addAffix(it, cls) {
  if (affixRoom(it) <= 0) return null;
  const options = graftOptions(it, cls);
  if (!options.length) return null;
  let r = rand() * options.reduce((a, k) => a + (AFFIXES[k].w ?? 1), 0), j = 0;
  while (j < options.length - 1 && (r -= AFFIXES[options[j]].w ?? 1) > 0) j++;
  const k = options[j]; it.stats ||= {}; it.mods ||= {};
  putAffix(it, k, rollOne(k, it.lvl || 1, AFFIXES[k].r, RARITY[it.rarity | 0].affMul));
  return k;
}
// Hollowstone: one random affix off. Returns its key, or null
export function removeAffix(it) { const L = randomAffixes(it); if (!L.length) return null; const k = pick(L); it.stats ||= {}; takeAffix(it, k); return k; }
// Crownstone: Normal -> Rare; Rare -> Unique (STONES.crown.chance). The base stats grow with the new rarity, the name
// changes, a new Unique gets its name's bonus, and new affixes fill up to the new rarity's number. Returns the new rarity, or 0 when it crumbled
export function raiseRarity(it, cls) {
  const from = it.rarity | 0; if (from >= 2 || it.leg || it.set) return null;
  if (from === 1 && rand() >= STONES.crown.chance) return 0;
  const B = BASES[it.base], to = from + 1, RR = RARITY[to], L = it.lvl || 1, tier = Math.min(4, Math.floor((L - 1) / 4));
  it.stats ||= {}; it.mods ||= {}; it.rarity = to;
  if (B.dmg) { const s = scale(L, 0.14) * RR.baseMul; it.stats.dmgMin = Math.round(B.dmg[0] * s); it.stats.dmgMax = Math.round(B.dmg[1] * s); }
  if (B.armor) it.stats.armor = Math.round(B.armor * scale(L, 0.18) * RR.baseMul) + (it.mods.armor || 0);
  if (to === 1) it.name = pick(RARE_A) + ' ' + pick(RARE_B);
  else { const suf = pick(UNIQUE_OF), k = UNIQUE_BONUS[suf]; it.name = B.names[tier] + ' ' + suf; if (k && AFFIXES[k].on.includes(it.base)) putAffix(it, k, rollOne(k, L, AFFIXES[k].r, 0.8)); }
  const want = RI(RR.affixes[0], RR.affixes[1]);
  while (randomAffixes(it).length < want && addAffix(it, cls));
  it.value = Math.round(10 * Math.pow(L, 1.3) * RR.value);
  return to;
}

// ---- the stash (17 Nov 2026): a chest in the town square shared by all of an account's characters (a guest's is their
// own). Tabs of STASH_SIZE cells; the first is free and more are bought for gold (STASH_TAB_COST[n] buys tab n+1).
// Potions stay on the belt. The server keeps it in data/stashes/ (server/stashes.js); the rules are in Sim (stash ops).
export const STASH_SIZE = 48, STASH_TABS = 6;
export const STASH_TAB_COST = [0, 250, 1000, 3000, 8000, 20000];
export const canStash = it => !!it && it.slot !== 'potion' && !it.qi;

export function restoreItem(item) {
  if (item.rarity !== 2) return migrateGem(item);
  const piece = RUNEBOUND[item.base];
  if (!piece || item.appearance !== piece.appearance) return migrateGem(item);
  if (item.set && item.set !== 'runebound') return item;
  if (item.name !== piece.name && !item.name?.startsWith(piece.name + ' of ')) return item;
  return {
    ...item,
    name: piece.name,
    rarity: SETS.runebound.rarity,
    set: 'runebound',
    leg: piece.appearance,
  };
}

// a stash read from disk (or made new): tabs of STASH_SIZE cells holding item objects or null
export function cleanStash(d) {
  const n = Math.max(1, Math.min(STASH_TABS, Array.isArray(d?.tabs) ? d.tabs.length : 1));
  const tabs = Array.from({ length: n }, (_, tab) => Array.from({ length: STASH_SIZE }, (_, index) => {
    const item = d?.tabs?.[tab]?.[index];
    return item?.uid ? restoreItem(item) : null;
  }));
  return { tabs, ver: 1 };
}

// ---- rerolling at Oswin's forge: every affix gets a new value within its range; the affixes themselves stay
// something for Oswin to reroll: an affix with a range to roll in (not itemQuality != null: since empty slots count in the
// quality, an item can have a quality with nothing to reroll)
export const canReroll = it => !!it && !isStack(it) && Object.keys(it.mods || {}).some(k => affixQuality(it, k) != null);
export const rerollCost = it => Math.round((20 + it.lvl * 6) * (1 + (RARITY[it.rarity].value - 1) * 0.15) * (1 + 3 * Math.pow((itemQuality(it) || 0) / 100, 3)));
export function rerollValues(it) {
  it.rng ||= {};
  for (const k of Object.keys(it.mods || {})) {
    const r = it.rng[k] ||= affixRange(it, k); if (!r || r[1] <= r[0]) continue;
    const A = AFFIXES[k], v = roundAff(A, r[0] + rand() * (r[1] - r[0]));
    if (it.stats && k in it.stats) it.stats[k] = (A.dec ? Math.round((it.stats[k] - it.mods[k] + v) * 10) / 10 : it.stats[k] - it.mods[k] + v);
    it.mods[k] = v;
  }
  return it;
}

export function genPotion(kind, qty = 1, tier = 1) { const T = POTION_TIERS[Math.max(1, Math.min(POTION_TIERS.length, tier)) - 1];
  return { uid: newUid(), base: kind, slot: 'potion', cls: 'any', name: `${T.size} ${POTIONS[kind].name}`, rarity: 0, lvl: T.lvl, tier: POTION_TIERS.indexOf(T) + 1, qty: Math.min(qty, BELT), stats: {}, mods: {}, value: T.price[kind] }; }

// ---- the forge (Oswin the Smith): an item goes up to +9. Every try costs gold and can fail; a failed try drops the item
// back one level (+2 failing goes back to +1; a +0 stays +0). The higher it is, the lower the chance.
//   weapons +7% damage per level, armour and shields +9% armour, necklaces and rings +5% to their bonuses and base Life and Mana
// every item's base stats are 15% higher than they roll (19 Nov 2026, the user: "boost a bit the base stats of all items,
// like armour and damage on weapons"): base armour (armour, shields, belts) and necklaces' and rings' own Life and Mana.
// Weapons got it too, then only 5% (WEAPON_BOOST) the same day (the user: weapon damage "a bit too big now"). Affixes,
// block, attack speed and range are unchanged. Applied where they're read (forged, implicitOf), so items already in bags,
// stashes and saves get it too
export const BASE_BOOST = 1.15, WEAPON_BOOST = 1.05;
// weapons hit 10% harder than their rolled damage (13 Nov 2026: players were doing too little), and WEAPON_BOOST on top;
// applied where damage is read, so weapons already in bags and saves get it too
export const WEAPON_DMG = 1.1 * WEAPON_BOOST;
export const FORGE = { max: 9, chance: [95, 90, 82, 74, 65, 55, 45, 35, 25], dmg: 0.07, armor: 0.09, aff: 0.05, gold: 1.5 };
export const upOf = it => Math.max(0, Math.min(FORGE.max, (it && it.up) | 0));

// how much a forged item sparkles (0 none to 3 most): from +7 up, more the higher it is forged. Normal and Rare items
// sparkle less (+7 and +8 the least, +9 the middle), so the full sparkle stays for Uniques and Legendaries.
export function glintLevel(item) {
  const level = Math.max(0, upOf(item) - 6);
  if (!level || (item.rarity | 0) >= 2) return level;
  return level === 3 ? 2 : 1;
}

export function forgeGlints(equip) {
  let code = 0;
  for (let index = 0; index < SLOTS.length; index++) {
    code |= glintLevel(equip[SLOTS[index]]) << (2 * index);
  }
  return code;
}

export function slotGlints(code, slot) {
  return (code >> (2 * SLOTS.indexOf(slot))) & 3;
}

export const forgeChance = it => FORGE.chance[upOf(it)] ?? 0;   // % to reach the next level
// gold for the next forging: half as much again since 19 Nov 2026 (FORGE.gold; the user: upgrades should cost more)
export const forgeCost = it => Math.round((12 + it.lvl * 5) * (1 + (RARITY[it.rarity].value - 1) * 0.12) * Math.pow(1.55, upOf(it)) * FORGE.gold);
export const canForge = it => !!it && !isStack(it) && upOf(it) < FORGE.max;
// ---- materials and salvage (15 Nov 2026). Oswin breaks gear down into Iron Scrap; Unique and Legendary gear can also
// give up a Golden Stone. Forging costs Iron Scrap on top of gold, and Unique and Legendary gear Golden Stones too.
// They also drop from bosses and guardians, Rift Stones and chests (Sim.matDrops). Kept as counts (p.mats), not in the bag.
export const MATS = {
  scrap: { name: 'Iron Scrap', col: '#c8beb0', desc: 'Metal salvaged from gear. Oswin needs it for every forging.' },
  gstone: { name: 'Golden Stone', col: '#f2c84a', desc: 'A rare stone found in Unique and Legendary gear. Needed to forge them.' },
};
const SALVAGE = { scrap: [2, 4, 8, 14], gstone: [0, 0, 0.35, 1.35] };   // Iron Scrap by rarity at item level 1; Golden Stones: the whole part is certain, the rest a chance
export const canSalvage = it => !!it && !isStack(it) && !it.qi && it.slot !== 'gem' && !isLocked(it);   // (skill gems are sold, not salvaged)
// what salvaging an item gives: { scrap, gstone (certain), chance (of one more) }
export function salvageYield(it) {
  const r = Math.max(0, Math.min(3, it.rarity | 0)), g = SALVAGE.gstone[r];
  return { scrap: Math.round(SALVAGE.scrap[r] * (1 + (it.lvl || 1) / 15)) + 2 * upOf(it), gstone: Math.floor(g), chance: +(g % 1).toFixed(2) };
}
// what the next forging costs besides gold: Iron Scrap for everything, Golden Stones for Unique (1, 2, 3 as it climbs) and Legendary (one more)
export function forgeMats(it) {
  const up = upOf(it); return { scrap: Math.round((3 + 3 * up) * (1 + (it.lvl || 1) / 30)), gstone: it.rarity >= 2 ? 1 + Math.floor(up / 3) + (it.rarity >= 3 ? 1 : 0) : 0 };
}
export const itemName = it => (upOf(it) ? `+${upOf(it)} ` : '') + it.name;
// necklaces and rings: the jewellery, whose bonuses the forge raises (and whose base stats are Life and Mana)
export const isJewel = it => it?.slot === 'amulet' || it?.slot === 'ring';
// a necklace's or ring's base maximum Life and Mana at its level, rarity and forge level: worked out, not stored, so the
// necklaces found before 19 Nov 2026 have them too. null for other items
export function implicitOf(it, up = upOf(it)) {
  const I = BASES[it?.base]?.imp; if (!I) return null;
  const k = scale(Math.max(1, it.lvl || 1), 0.18) * (RARITY[it.rarity | 0]?.baseMul || 1) * (1 + FORGE.aff * up) * BASE_BOOST;
  return { life: Math.round(I.life * k), mana: Math.round(I.mana * k) };
}
// an item's numbers at a forge level: weapon damage, base armour, base Life and Mana, its bonuses (scaled on necklaces and rings only)
export function forged(it, up = upOf(it)) {
  const s = it.stats || {}, out = { mods: {} };
  if (s.dmgMin != null) { const k = (1 + FORGE.dmg * up) * WEAPON_DMG; out.dmgMin = Math.round(s.dmgMin * k); out.dmgMax = Math.round(s.dmgMax * k); }
  if (BASES[it.base]?.armor) out.armor = Math.round((s.armor - (it.mods?.armor || 0)) * (1 + FORGE.armor * up) * BASE_BOOST);
  const imp = implicitOf(it, up); if (imp) out.imp = imp;
  const km = isJewel(it) ? 1 + FORGE.aff * up : 1;
  for (const k in it.mods || {}) { const v = it.mods[k] * km; out.mods[k] = km === 1 ? it.mods[k] : AFFIXES[k]?.dec ? Math.round(v * 10) / 10 : Math.round(v); }
  return out;
}

export const sellPrice = it => it.slot === 'stone' || it.slot === 'socket' ? 0 : Math.max(1, Math.floor((it.value || 1) * (it.slot === 'potion' ? 0.4 * (it.qty || 1) : it.slot === 'book' ? 0.25 * (it.qty || 1) : 0.25 * (1 + 0.15 * upOf(it)))));
// gear in the shops costs 2.5 times its value (18 Nov 2026, the user: too cheap; the quests alone paid for a dozen Rares by level 22); potions keep their prices
export const GEAR_PRICE = 2.5;
export const buyPrice = it => it.slot === 'potion' ? POTION_TIERS[potionTier(it) - 1].price[it.base] : it.slot === 'gem' || it.slot === 'socket' || it.slot === 'book' ? DEV_PRICE : Math.max(5, Math.round(it.value * GEAR_PRICE));   // gems and sockets: only a dev server's test stock sells them (shared/gems.js)
export const canEquip = (it, cls, level) => it && !isStack(it) && (it.cls === 'any' || it.cls === cls) && level >= it.lvl;

// The number the character models draw a worn piece by: its tier and rarity, from the look it shows (shared/looks.js).
export function armourCode(item) {
  if (!item) return 0;
  const shown = lookOf(item);
  const tier = setLookTier(shown.base, shown.appearance) ?? Math.min(4, Math.floor((shown.lvl - 1) / 4));
  return tier * 4 + shown.rarity + 1;
}

// human-readable stat lines for tooltips
export function itemLines(it) {
  const s = it.stats, L = [], f = forged(it);
  if (it.slot === 'potion') return [{ t: potionDesc(it) }];
  if (it.slot === 'book') return [];   // (game-ui.js says what it does)
  if (it.slot === 'stone') return [{ t: STONES[it.base]?.desc || '' }];
  if (s.dmgMin != null) { L.push({ t: `Damage: ${f.dmgMin}–${f.dmgMax}`, base: true }); L.push({ t: `Attacks per second: ${s.aps.toFixed(2)}`, base: true }); L.push({ t: `Range: ${s.range} m`, base: true }); }
  if (BASES[it.base]?.armor) L.push({ t: `Armour: ${f.armor}`, base: true });
  if (BASES[it.base]?.block) L.push({ t: `Chance to Block: ${BASES[it.base].block}%`, base: true });
  if (f.imp) L.push({ t: `Maximum Life: +${f.imp.life}`, base: true }, { t: `Maximum Mana: +${f.imp.mana}`, base: true });
  for (const k in it.mods) if (AFFIXES[k]) { const q = affixQuality(it, k); L.push({ t: AFFIXES[k].label(f.mods[k]), el: AFFIXES[k].el, max: q == null ? null : affixMax(it, k), q, tier: affixTier(it, k) }); }
  if (it.leg && LEGENDARIES[it.leg]) L.push({ t: LEGENDARIES[it.leg].desc, special: true });
  return L;
}

// the level of an item a creature drops for a player of level `plvl` (18 Nov 2026, the user: drops near the player's
// own level, items 3+ above it rare): 5 below to 5 above, most within 2; 3 to 5 above together about 5 in 100
const DROP_OFFSETS = [[-5, 5], [-4, 7], [-3, 9], [-2, 11], [-1, 12], [0, 13], [1, 9], [2, 6], [3, 2], [4, 1.2], [5, 0.8]];
const DROP_WSUM = DROP_OFFSETS.reduce((a, [, w]) => a + w, 0);
export function dropLevel(plvl) {
  let r = Math.random() * DROP_WSUM;
  for (const [o, w] of DROP_OFFSETS) { if ((r -= w) < 0) return Math.max(1, plvl + o); }
  return Math.max(1, plvl);
}
// loot from an enemy of level `elvl`: gold by its level; items by the killer's level (`plvl`, dropLevel), else within ±3 of the enemy's
export const POTION_DROP = 2.5;   // potions drop this many times as often as they used to (1.2 until 18 Nov 2026; the user: more potions; 4 until 19 Nov 2026, the user: fewer)
export const GOLD_DROP = 0.6, GEAR_DROP = [0.7, 0.85];   // creatures' gold (lowered 18 Nov 2026) and how much of the item roll is gear (normal, elite; 26 Nov 2026, were 0.6 and 0.75)
// grey loot (17 Dec 2026, the user: killing creatures 5 levels below you, and chests in their areas, should give much less
// loot and gold): `greyMul(your level, its level)` is 1 until you are GREY.from levels above it, then 0.5 and 0.08 less a
// level, down to 0.1 (10+ levels). It scales the chance of every item, potion, stone and gem, and the gold; the gear is at the
// creature's own level instead of yours, and rarer pieces are rarer still (greyMf). Bosses and Rift Stones are at your level,
// so it never touches them.
export const GREY = { from: 5, at: 0.5, step: 0.08, min: 0.1 };
export const greyMul = (plvl, alvl) => { const g = (plvl || 0) - (alvl || 0); return !plvl || g < GREY.from ? 1 : Math.max(GREY.min, GREY.at - GREY.step * (g - GREY.from)); };
export const greyMf = (mf, f) => f < 1 ? mf * f - 60 * (1 - f) : mf;   // f 0.5: half your magic find, less 30%; f 0.1: almost only plain items
export const DRY = { from: 10, step: 0.1 };   // bad luck protection (26 Nov 2026): from `from` kills without gear on, every kill adds `step` to the chance of a piece
export const isGear = it => !!it && SLOTS.includes(it.slot);   // a wearable item: not a potion, stone, gem, socket or material
export function rollLoot(elvl, { elite = false, mf = 0, gf = 0, cls, plvl = 0, dry = 0 } = {}) {
  const drops = [], f = greyMul(plvl, elvl), grey = f < 1;   // grey: you're 5+ levels above it (GREY)
  // a normal creature: 35% gold, 12% an item (15% of those a potion, GEAR_DROP of the rest gear); an elite: always gold and
  // one item, 25% a second item. Less gold (18 Nov 2026, the user: too much gold): 45% -> 35% of kills and 40% smaller (GOLD_DROP).
  // Gear was cut to 60% of the item roll the same day (the user: too many items) and raised to 70% on 26 Nov 2026 (the user: level 5
  // and not one piece in 59 kills), with the dry-streak rule: `dry` is the killer's kills since its last piece of gear (combat.js
  // keeps it, players.js saves it); from DRY.from dry kills on, a kill that rolled no gear gets another chance of
  // (dry - DRY.from + 1) * DRY.step, so a piece always comes within DRY.from + 1/DRY.step = 20 kills. About 11 pieces per 100
  // ordinary kills (7 from the roll itself; 6.2 before), the longest dry streak 19 (it ran past 100).
  if (Math.random() < (elite ? 1 : 0.35)) drops.push({ gold: Math.max(1, Math.round(R(3, 8) * GOLD_DROP * elvl * (elite ? 3 : 1) * (1 + gf / 100) * f)) });
  const itemChance = (elite ? 1 : 0.12) * f, n = elite ? 2 : 1, ilvl = () => grey ? Math.max(1, elvl + RI(-1, 1)) : plvl ? dropLevel(plvl) : Math.max(1, elvl + RI(-3, 3));
  for (let i = 0; i < n; i++) if (Math.random() < (i ? 0.25 * f : itemChance)) {
    if (Math.random() < 0.15) drops.push({ item: genPotion(Math.random() < 0.6 ? 'hp_potion' : 'mp_potion', 1) });
    else if (Math.random() < GEAR_DROP[elite ? 1 : 0]) drops.push({ item: genItem(ilvl(), { mf: greyMf(mf + (elite ? 40 : 0), f), cls }) });
  }
  if (!elite && !grey && dry >= DRY.from && !drops.some(d => isGear(d.item)) && Math.random() < (dry - DRY.from + 1) * DRY.step) drops.push({ item: genItem(ilvl(), { mf, cls }) });   // the dry-streak rule
  // potions drop more often (POTION_DROP: 20% more from 13 Nov 2026, four times as often from 18 Nov): the extra is its own
  // roll, so items don't drop any less. A normal kill: about 7%; an elite: one potion 75% of the time
  const potionBase = elite ? 0.15 + 0.25 * 0.15 : itemChance * 0.15;
  if (Math.random() < potionBase * (POTION_DROP - 1) * f) drops.push({ item: genPotion(Math.random() < 0.6 ? 'hp_potion' : 'mp_potion', 1) });
  if (Math.random() < (elite ? STONE_DROP.elite : STONE_DROP.creature) * f) drops.push(...stoneDrops(1));   // now and then a crafting stone
  if (!grey || Math.random() < f) drops.push(...gemDrops(elite ? 'elite' : 'creature', elvl, cls));   // rarely a skill gem or a gem socket (shared/gems.js)
  return drops;
}

// vendor stock around the player's level
export function vendorStock(level, cls) {
  const out = [];
  for (let i = 0; i < 12; i++) out.push(genItem(Math.max(1, level + RI(-1, 1)), { rarity: Math.random() < 0.25 ? 1 : Math.random() < 0.05 ? 2 : 0, cls: Math.random() < 0.7 ? cls : undefined }));
  return out;
}
