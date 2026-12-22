// Moving an item's look onto another item at the glamourer in town. The item that gives its look is destroyed; the one
// that takes it keeps its own stats, rarity and name and only changes how it is drawn: its picture in the bag and the
// piece on the character. An item's look is its base, level, rarity, Legendary or set and appearance, so a taken look
// is a copy of those fields, kept under `item.look`. Everything that draws an item asks lookOf.
// No imports from items.js: items.js asks this file for an item's look, so the price table is kept here.
import { isLocked } from './item-lock.js';

export const GLAMOURER_ID = 'glamourer';

export const RUNEBOUND = {
  a_helmet: { name: 'Runebound Helm', appearance: 'runebound_helmet', tier: 5 },
  a_body: { name: 'Runebound Aegis', appearance: 'runebound_aegis', tier: 4 },
  a_gloves: { name: 'Runebound Gauntlets', appearance: 'runebound_gloves', tier: 5 },
  a_boots: { name: 'Runebound Treads', appearance: 'runebound_boots', tier: 5 },
  a_legs: { name: 'Runebound Legguards', appearance: 'runebound_legguards', tier: 5 },
  bow: { name: 'Runebound Longbow', appearance: 'runebound_bow', tier: 5 },
};

// The Raven Wanderer: a Rare archer set from the Meshy community's models. Its own tier (6) picks its fitted
// pieces and bow (shared/gear-models.js), so every piece looks the same at any item level.
export const WANDERER = {
  a_helmet: { name: "Wanderer's Hood", appearance: 'wanderer_hood', tier: 6 },
  a_body: { name: "Wanderer's Vanguard Coat", appearance: 'wanderer_armor', tier: 6 },
  a_gloves: { name: "Wanderer's Darkbound Grips", appearance: 'wanderer_gloves', tier: 6 },
  a_boots: { name: "Wanderer's Laced Boots", appearance: 'wanderer_boots', tier: 6 },
  a_legs: { name: "Wanderer's Leather Trousers", appearance: 'wanderer_trousers', tier: 6 },
  bow: { name: "Wanderer's Raven Bow", appearance: 'wanderer_bow', tier: 6 },
};

// The Blackstorm: a Unique archer set cut from one Meshy community armour, and its bow from another.
export const BLACKSTORM = {
  a_helmet: { name: 'Blackstorm Helm', appearance: 'blackstorm_helm', tier: 7 },
  a_body: { name: 'Blackstorm Cuirass', appearance: 'blackstorm_cuirass', tier: 7 },
  a_gloves: { name: 'Blackstorm Gauntlets', appearance: 'blackstorm_gauntlets', tier: 7 },
  a_boots: { name: 'Blackstorm Boots', appearance: 'blackstorm_boots', tier: 7 },
  a_legs: { name: 'Blackstorm Legplates', appearance: 'blackstorm_legs', tier: 7 },
  bow: { name: 'Blackstorm Longbow', appearance: 'blackstorm_bow', tier: 7 },
};

export const SHADOWBOW = {
  a_helmet: { name: 'Shadowbow Masked Hood', appearance: 'shadowbow_helmet', tier: 8 },
  a_body: { name: 'Shadowbow Mantle', appearance: 'shadowbow_body', tier: 8 },
  a_gloves: { name: 'Shadowbow Grips', appearance: 'shadowbow_gloves', tier: 8 },
  a_boots: { name: 'Shadowbow Treads', appearance: 'shadowbow_boots', tier: 8 },
  a_legs: { name: 'Shadowbow Trousers', appearance: 'shadowbow_legs', tier: 8 },
  bow: { name: 'Shadowbow Longbow', appearance: 'shadowbow_bow', tier: 8 },
};

// The Crimson Thorn: a Legendary warrior set cut from one Meshy community armour, its sword and
// shield from two others. Warrior bases have tiers of their own
// (WARRIOR_TIER_MODELS), so its 5 does not meet the Runebound's.
export const CRIMSON_THORN = {
  helmet: { name: 'Crimson Thorn Helm', appearance: 'thorn_helm', tier: 5 },
  body: { name: 'Crimson Thorn Warplate', appearance: 'thorn_cuirass', tier: 5 },
  gloves: { name: 'Crimson Thorn Gauntlets', appearance: 'thorn_gauntlets', tier: 5 },
  boots: { name: 'Crimson Thorn Greaves', appearance: 'thorn_greaves', tier: 5 },
  legs: { name: 'Crimson Thorn Tassets', appearance: 'thorn_belt', tier: 5 },
  sword1: { name: 'Crimson Thorn Emberfang', appearance: 'thorn_sword', tier: 5 },
  shield: { name: 'Crimson Thorn Dreadguard', appearance: 'thorn_shield', tier: 5 },
};

// The Gravetalon: a Unique warrior set cut from one Meshy community armour, and its axe from another model. An axe
// is no base of its own: it is swung as a two-handed hammer, and `kind` is what it is called.
export const GRAVETALON = {
  helmet: { name: 'Gravetalon Helm', appearance: 'talon_helm', tier: 6 },
  body: { name: 'Gravetalon Cuirass', appearance: 'talon_cuirass', tier: 6 },
  gloves: { name: 'Gravetalon Bracers', appearance: 'talon_bracers', tier: 6 },
  boots: { name: 'Gravetalon Boots', appearance: 'talon_boots', tier: 6 },
  legs: { name: 'Gravetalon Tassets', appearance: 'talon_belt', tier: 6 },
  hammer: { name: 'Gravetalon Reaver', appearance: 'talon_axe', tier: 6, kind: 'Two-handed Axe' },
};

const SET_LOOKS = [RUNEBOUND, WANDERER, BLACKSTORM, SHADOWBOW, CRIMSON_THORN, GRAVETALON];

// The tier a set piece's own look is drawn at, or null for an item drawn by its level.
export function setLookTier(base, appearance) {
  return setLook(base, appearance)?.tier ?? null;
}

// What a set piece is called instead of its base's own label, or null.
export function setLookKind(base, appearance) {
  return setLook(base, appearance)?.kind ?? null;
}

function setLook(base, appearance) {
  if (!appearance) return null;
  return SET_LOOKS.map(looks => looks[base]).find(entry => entry?.appearance === appearance);
}

// What decides how an item is drawn. `name` is only for the tooltip: where the look came from.
const LOOK_FIELDS = ['lvl', 'rarity', 'leg', 'set', 'appearance', 'cls'];

// gold for a change, by the rarity of the item that takes the look (Normal, Rare, Unique, Legendary)
const PRICE_BASE = 25;
const PRICE_PER_LEVEL = 6;
const PRICE_BY_RARITY = [1, 1.3, 1.7, 2.2];

export function weaponLook(weapon) {
  const shown = lookOf(weapon);
  return shown?.leg || shown?.set || undefined;
}

// The fields an item is drawn from: its own, or the look it was given.
export function lookOf(item) {
  if (!item?.look) return item;
  return { ...item, ...item.look };
}

// The look the source gives: what it shows now, even if it was given that look itself.
export function takeLook(source) {
  const shown = lookOf(source);
  const look = { name: source.look?.name || source.name };
  for (const field of LOOK_FIELDS) {
    if (shown[field] != null) look[field] = shown[field];
  }
  return look;
}

export function lookTransferCost(target) {
  const rarityFactor = PRICE_BY_RARITY[target.rarity] ?? PRICE_BY_RARITY.at(-1);
  return Math.round((PRICE_BASE + (target.lvl || 1) * PRICE_PER_LEVEL) * rarityFactor);
}

// Why these two can't swap a look, or null when they can. `isGear` comes from items.js.
export function lookProblem(source, target, isGear) {
  if (!source || !target) return 'Choose an item for each place';
  if (source === target || source.uid === target.uid) return 'Choose two different items';
  if (!isGear(source) || !isGear(target)) return 'Only equipment can change its look';
  if (source.base !== target.base) {
    return 'Both items must be the same kind, for example two body armours';
  }
  if (isLocked(source)) {
    return 'The item whose look you keep is locked. Unlock it first: it would be destroyed';
  }
  if (sameLook(lookOf(source), lookOf(target))) return 'They already look the same';
  return null;
}

function sameLook(first, second) {
  return (
    LOOK_FIELDS.every(field => (first[field] ?? null) === (second[field] ?? null)) &&
    tierOf(first.lvl) === tierOf(second.lvl)
  );
}

// Levels draw in tiers of four (item-icons.js tierOf): two items in one tier and rarity look alike.
function tierOf(level) {
  return Math.min(4, Math.floor(((level || 1) - 1) / 4));
}
