// The bonuses gear can roll (affixes), and which kinds of gear roll which.
import POOLS from '../maps/affixes.json' with { type: 'json' };
import { BASES } from './bases.js';

// The most resistance to an element anyone can have, in %.
export const RES_CAP = 75;

// An affix:
//   label    what the tooltip says
//   r, g     the range it rolls in at item level 1, and its growth with each level
//   w        how often it comes up against the others (1 when left out)
//   dec      kept to one decimal, not whole
//   pct      a percentage
//   cls, el  the only class it rolls for; the element or path it belongs to
//   on       the bases that roll it: from shared/maps/affixes.json, edited at /editor/affixes (applyAffixPools)
export const AFFIXES = {
  // Life and Armour grow fast, Attack Speed and the crits hardly: a high-level item's worth is in its defences, and a
  // low one can still roll speed.
  life: { label: v => `+${v} to maximum Life`, r: [7, 14], g: 0.26 },
  mana: { label: v => `+${v} to maximum Mana`, r: [5, 10], g: 0.2 },
  armor: { label: v => `+${v} to Armour`, r: [4, 10], g: 0.24 },
  flatDmg: { label: v => `Adds +${v} Damage`, r: [1, 3], g: 0.2 },
  dmgPct: { label: v => `+${v}% increased Damage`, r: [6, 14], g: 0.03, pct: true },
  asPct: { label: v => `+${v}% increased Attack Speed`, r: [3, 7], g: 0.01, pct: true },
  crit: { label: v => `+${v}% Critical Strike Chance`, r: [1, 3], g: 0.02, pct: true },
  critMulti: { label: v => `+${v}% Critical Strike Multiplier`, r: [8, 18], g: 0.02, pct: true },
  // the way to move faster than the base pace
  msPct: { label: v => `+${v}% increased Movement Speed`, r: [6, 14], g: 0.02, pct: true },
  regen: { label: v => `Regenerate ${v} Life per second`, r: [0.5, 1.5], g: 0.15, dec: true },
  // kept low: at twice this, mana came back too fast
  manaRegen: { label: v => `Regenerate ${v} Mana per second`, r: [0.3, 0.8], g: 0.06, dec: true },
  stamina: { label: v => `+${v} to maximum Stamina`, r: [8, 16], g: 0.2 }, // more rolls before you're winded
  stRegen: { label: v => `Regenerate ${v} Stamina per second`, r: [1, 3], g: 0.1, dec: true },
  lifeOnHit: { label: v => `Gain ${v} Life per Hit`, r: [1, 3], g: 0.15 },
  // on each hit that isn't damage over time, like Life per Hit; smaller, as mana pools are
  manaOnHit: { label: v => `Gain ${v} Mana per Hit`, r: [1, 2], g: 0.08 },
  block: { label: v => `+${v}% Chance to Block`, r: [3, 7], g: 0.02, pct: true },
  // kept low, as a full set adds up, and rarer to roll
  mf: { label: v => `+${v}% increased Rarity of Items found`, r: [3, 7], g: 0.015, pct: true, w: 0.6 },
  gf: { label: v => `+${v}% increased Gold found`, r: [5, 12], g: 0.015, pct: true, w: 0.6 },
  // attributes (what they do: skills.js ATTR). Not tied to a class: each is some use to both.
  // Strength also gives life and Dexterity more bow damage, so that attributes are worth building round
  str: { label: v => `+${v} to Strength`, r: [3, 7], g: 0.09 },
  dex: { label: v => `+${v} to Dexterity`, r: [3, 7], g: 0.09 },
  int: { label: v => `+${v} to Intelligence`, r: [3, 7], g: 0.09 },
  allAttr: { label: v => `+${v} to all Attributes`, r: [1, 3], g: 0.08, w: 0.3 },
  // the archer's elements: gear that follows the skill tree. They roll only on items found by archers (or for no class
  // in particular), mostly on bows, crossbows, gloves, helmets and necklaces; `w` is how often they come up against the
  // other affixes (1 = as often). How each works: Sim.damage, Sim.ignite / poison / chill, Sim.imbue.
  fireDmg: { label: v => `+${v}% Fire Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'fire' },
  lightDmg: { label: v => `+${v}% Lightning Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'lightning' },
  psnDmg: { label: v => `+${v}% Poison Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'poison' },
  frostDmg: { label: v => `+${v}% Frost Damage`, r: [6, 12], g: 0.02, pct: true, cls: 'archer', el: 'frost' },
  firePen: {
    label: v => `Fire Damage ignores ${v}% of enemy Fire Resistance`,
    r: [5, 10],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'fire',
  },
  lightPen: {
    label: v => `Lightning Damage ignores ${v}% of enemy Lightning Resistance`,
    r: [5, 10],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'lightning',
  },
  psnPen: {
    label: v => `Poison Damage ignores ${v}% of enemy Poison Resistance`,
    r: [5, 10],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'poison',
  },
  frostPen: {
    label: v => `Frost Damage ignores ${v}% of enemy Frost Resistance`,
    r: [5, 10],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'frost',
  },
  fireSkills: { label: v => `+${v} to Fire skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'fire' },
  lightSkills: { label: v => `+${v} to Lightning skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'lightning' },
  psnSkills: { label: v => `+${v} to Poison skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'poison' },
  frostSkills: { label: v => `+${v} to Frost skills`, r: [1, 1], g: 0, cls: 'archer', w: 0.3, el: 'frost' },
  ignDur: {
    label: v => `Your Ignites last ${v}% longer`,
    r: [12, 24],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'fire',
  },
  chillEff: {
    label: v => `Your Chill slows ${v}% more`,
    r: [10, 20],
    g: 0.02,
    pct: true,
    cls: 'archer',
    w: 0.6,
    el: 'frost',
  },
  psnCap: {
    label: v => `+${v} to maximum Poison stacks on an enemy`,
    r: [1, 1],
    g: 0,
    cls: 'archer',
    w: 0.5,
    el: 'poison',
  },
  chains: {
    label: v => `Your Lightning arcs to ${v} more ${v > 1 ? 'enemies' : 'enemy'}`,
    r: [1, 1],
    g: 0,
    cls: 'archer',
    w: 0.5,
    el: 'lightning',
  },
  // a defence for both classes (warriors too): a chance to evade a creature's hit completely, as the tree's Evasion
  // (capped at 30% in all; Sim.damage). On helmets, body armour, gloves and boots
  evadeCh: { label: v => `+${v}% chance to evade a hit`, r: [4, 8], g: 0.02, pct: true, w: 0.7 },
  // the warrior's paths: his gear follows his skill tree like the archer's elements do: more damage with one path's
  // skills, or their levels. Warrior items only (and items for no class in particular), on his weapons, shields,
  // gloves, helmets, necklaces and rings. How: Sim.damage (wayDmg), rankOf
  furyDmg: { label: v => `+${v}% damage with Fury skills`, r: [8, 14], g: 0.02, pct: true, cls: 'warrior', el: 'fury' },
  bulwarkDmg: {
    label: v => `+${v}% damage with Bulwark skills`,
    r: [8, 14],
    g: 0.02,
    pct: true,
    cls: 'warrior',
    el: 'bulwark',
  },
  quakeDmg: {
    label: v => `+${v}% damage with Earthbreaker skills`,
    r: [8, 14],
    g: 0.02,
    pct: true,
    cls: 'warrior',
    el: 'quake',
  },
  furySkills: { label: v => `+${v} to Fury skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'fury' },
  bulwarkSkills: { label: v => `+${v} to Bulwark skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'bulwark' },
  quakeSkills: { label: v => `+${v} to Earthbreaker skills`, r: [1, 1], g: 0, cls: 'warrior', w: 0.3, el: 'quake' },
  // status chances on any hit, whatever the skill's element: offensive items only (weapons, gloves, rings, necklaces),
  // both classes. How each works: Sim.gearProcs
  frzOnHit: { label: v => `${v}% chance to Freeze on Hit`, r: [2, 4], g: 0.01, pct: true, w: 0.5 },
  ignOnHit: { label: v => `${v}% chance to Ignite on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  psnOnHit: { label: v => `${v}% chance to Poison on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  shockOnHit: { label: v => `${v}% chance to Shock on Hit`, r: [4, 8], g: 0.015, pct: true, w: 0.5 },
  // resistances, Frost first: the glacier's creatures turn part of each blow to frost (`frost` in shared/bestiary.js),
  // which armour doesn't stop and this does; it also shortens Chill on you. Capped at RES_CAP
  frostRes: { label: v => `+${v}% Frost Resistance`, r: [4, 8], g: 0.02, pct: true },
  // and fire: the Ashen Bears and the Hollow Deep's cultists and king strike partly with fire (ENEMY `fire`)
  fireRes: { label: v => `+${v}% Fire Resistance`, r: [4, 8], g: 0.02, pct: true },
  // the belt's own, and the only ones it rolls: more potions on the belt, stamina back faster
  hpPots: { label: v => `+${v} to maximum Healing Potions`, r: [1, 2], g: 0.04 },
  mpPots: { label: v => `+${v} to maximum Mana Potions`, r: [1, 2], g: 0.04 },
  stRegenPct: { label: v => `+${v}% increased Stamina Regeneration`, r: [8, 16], g: 0.02, pct: true },
};

export const AFFIX_TYPES = Object.keys(BASES).filter(base => !base.startsWith('a_'));

// `file`: { pools: { base: [affix keys] } }. The archer's leather rolls what the plate of its slot does. Called again
// when /editor/affixes saves, on dev servers only.
export function applyAffixPools({ pools }) {
  for (const affix of Object.values(AFFIXES)) {
    affix.on = [];
  }
  for (const [base, keys] of Object.entries(pools || {})) {
    const bases = [base, `a_${base}`].filter(name => BASES[name]);
    if (!BASES[base]) continue;
    for (const key of keys) {
      AFFIXES[key]?.on.push(...bases);
    }
  }
}

applyAffixPools(POOLS);

// The affixes that gear of this base can roll. `cls` may be missing: then those of every class.
export function affixesFor(base, cls) {
  return Object.keys(AFFIXES).filter(key => {
    const affix = AFFIXES[key];
    return affix.on.includes(base) && (!affix.cls || !cls || affix.cls === cls);
  });
}

export const weightOf = key => AFFIXES[key].w ?? 1;

export const roundAffix = (affix, value) =>
  affix.dec ? Math.round(value * 10) / 10 : Math.max(1, Math.round(value));
