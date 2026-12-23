// A character's stats, worked out from its class, level, gear, passives and buffs (player.S). They are worked out anew
// whenever one of those changes.
import { forged, RES_CAP, setCounts, SLOTS } from '../items.js';
import { sumBonuses } from './bonuses.js';
import { ATTR, CLASSES } from './classes.js';

// Spent by rolling: how much there is, how much comes back a second, a roll's cost, and the seconds before it refills.
export const STAMINA = { max: 100, regen: 12, roll: 40, delay: 0.6 };

const WALK_SPEED = 2.85; // metres a second
const BASE = { crit: 5, critMulti: 150, regen: 1, manaRegen: 1.5 };
const UNARMED = { dmgMin: 2, dmgMax: 4, aps: 1.2, range: 1.6 };
const RANGED_WEAPONS = ['bow', 'crossbow'];
const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs', 'offhand', 'belt'];

// Bonuses that count as they are.
const PLAIN = [
  'lifeOnHit',
  'leechPct',
  'manaOnHit',
  'mf',
  'gf',
  'riposte',
  'thorns',
  'regenPct',
  'quakeEcho',
  'quakeArea',
  'ignDur',
  'chillEff',
  'psnCap',
  'chains',
  'statusDur',
  'frzOnHit',
  'ignOnHit',
  'psnOnHit',
  'shockOnHit',
  'extraArrows',
  'killHeal',
  'burstCh',
  'leapDmg',
  'secondWind',
  'statusEff',
];

// Bonuses that count up to a limit.
const LIMITED = Object.entries({
  dr: 75,
  twinCh: 50,
  evadeCh: 30,
  pierceCh: 75,
  ricoCh: 75,
  luckyHit: 30,
  potionKeep: 50,
  cdr: 40,
  stunOnHit: 30,
  ccReduce: 60,
});

// Either had or not: 1 or 0.
const SWITCHES = ['lastStand', 'ccImmune', 'noRoll', 'bloodMagic', 'momentum', 'noCrit'];

const percentMore = percent => 1 + percent / 100;
const round1 = value => +value.toFixed(1);
const round2 = value => +value.toFixed(2);

// `lasting`: what finished quests have given for good.
export function computeStats(player, lasting = {}) {
  const totals = sumBonuses(player, lasting);
  const build = {
    player,
    base: CLASSES[player.cls] || CLASSES.warrior,
    bonus: stat => totals[stat] || 0,
    weapon: player.equip?.weapon,
    offhand: player.equip?.offhand,
  };
  build.isRanged = RANGED_WEAPONS.includes(build.weapon?.base);
  build.attributes = attributesOf(build);
  return {
    ...build.attributes,
    ...vitalsOf(build),
    ...attackOf(build),
    ...defenceOf(build),
    ...elementsOf(build),
    ...bonusesAsTheyAre(build.bonus),
    sets: setCounts(player.equip),
    leg: legendariesWorn(player.equip),
  };
}

// The class's own, growing with each level, and the bonuses, in whole points.
function attributesOf({ player, base, bonus }) {
  const total = id => {
    const [atFirst, perLevel] = base.attr[id];
    return Math.floor(atFirst + perLevel * (player.level - 1) + bonus(id) + bonus('allAttr'));
  };
  return { str: total('str'), dex: total('dex'), int: total('int') };
}

function vitalsOf({ player, base, bonus, attributes: { str, int } }) {
  const levels = player.level - 1;
  const life = base.life + base.lifeLvl * levels + bonus('life') + str * ATTR.str.life;
  const mana = base.mana + base.manaLvl * levels + bonus('mana') + int * ATTR.int.mana;
  return {
    maxHp: Math.max(1, Math.round(life * percentMore(bonus('lifePct')))),
    maxMp: bonus('bloodMagic') ? 0 : Math.round(mana),
    regen: round1(BASE.regen + bonus('regen')),
    manaRegen: round1(BASE.manaRegen + bonus('manaRegen') + int * ATTR.int.manaRegen),
    manaCost: Math.max(0.5, percentMore(bonus('manaCostPct'))),
    maxSt: Math.round(STAMINA.max + bonus('stamina')),
    stRegen: round1((STAMINA.regen + bonus('stRegen')) * percentMore(bonus('stRegenPct'))),
    rollCost: Math.round(STAMINA.roll * Math.max(0.5, percentMore(bonus('rollCostPct')))),
    ms: round2(WALK_SPEED * percentMore(bonus('msPct'))),
  };
}

function attackOf({ base, bonus, weapon, offhand, isRanged, attributes: { str, dex } }) {
  const { dmgMin, dmgMax } = weapon ? forged(weapon) : UNARMED;
  const { aps, range } = weapon ? weapon.stats : UNARMED;
  const fromAttribute = isRanged ? dex * ATTR.dex.rangedDmg : str * ATTR.str.meleeDmg;
  const damage = percentMore(bonus('dmgPct') + fromAttribute);
  const speed = bonus('asPct') + bonus(isRanged ? 'bowAs' : 'meleeAs') + dex * ATTR.dex.asPct;
  const crit = Math.min(75, round1(BASE.crit + bonus('crit') + dex * ATTR.dex.crit));
  return {
    dmgMin: Math.round((dmgMin + bonus('flatDmg')) * damage),
    dmgMax: Math.round((dmgMax + bonus('flatDmg')) * damage),
    aps: round2(aps * (base.apsMul || 1) * percentMore(speed)),
    asBonus: round1(speed), // for the character sheet
    range,
    ranged: isRanged,
    weapon: weapon ? weapon.base : null,
    shield: !!offhand,
    crit: bonus('noCrit') ? 0 : crit,
    critMulti: BASE.critMulti + (bonus('critMulti') + (isRanged ? 0 : bonus('meleeCritMulti'))),
  };
}

function defenceOf({ player, base, bonus, offhand, attributes: { str } }) {
  const fromStrength = percentMore(str * ATTR.str.armorPct);
  const percent = bonus('armorPct') + (offhand ? bonus('shieldArmorPct') : 0);
  const armor = armourWorn(player.equip, base.armor + bonus('armor')) * fromStrength * percentMore(percent);
  return {
    armor: Math.round(Math.max(0, armor)),
    // the shield's own bonus is already in its stats
    block: offhand ? Math.min(60, (offhand.stats.block || 0) + bonus('block') - (offhand.mods?.block || 0)) : 0,
    res: { frost: Math.min(RES_CAP, bonus('frostRes')), fire: Math.min(RES_CAP, bonus('fireRes')) },
    resRaw: { frost: bonus('frostRes'), fire: bonus('fireRes') },
  };
}

// Added to `start`: each piece's own armour, with its forging. Its armour bonus is counted with the others.
function armourWorn(equip, start) {
  let armour = start;
  for (const slot of ARMOUR_SLOTS) {
    const item = equip?.[slot];
    if (item?.stats.armor) armour += forged(item).armor ?? item.stats.armor - (item.mods.armor || 0);
  }
  return armour;
}

// More damage, resistance ignored and skill levels, by element; the same for the warrior's ways.
function elementsOf({ bonus, attributes: { int } }) {
  const damage = stat => round1(bonus(stat) + int * ATTR.int.elDmg);
  return {
    elDmg: {
      fire: damage('fireDmg'),
      lightning: damage('lightDmg'),
      poison: damage('psnDmg'),
      frost: damage('frostDmg'),
    },
    elPen: {
      fire: bonus('firePen'),
      lightning: bonus('lightPen'),
      poison: bonus('psnPen'),
      frost: bonus('frostPen'),
    },
    elSkills: {
      fire: bonus('fireSkills'),
      lightning: bonus('lightSkills'),
      poison: bonus('psnSkills'),
      frost: bonus('frostSkills'),
      fury: bonus('furySkills'),
      bulwark: bonus('bulwarkSkills'),
      quake: bonus('quakeSkills'),
    },
    wayDmg: { fury: bonus('furyDmg'), bulwark: bonus('bulwarkDmg'), quake: bonus('quakeDmg') },
  };
}

function bonusesAsTheyAre(bonus) {
  const stats = {};
  for (const stat of PLAIN) stats[stat] = bonus(stat);
  for (const [stat, limit] of LIMITED) stats[stat] = Math.min(limit, bonus(stat));
  for (const stat of SWITCHES) stats[stat] = bonus(stat) ? 1 : 0;
  return stats;
}

// Their special effects are looked up by id: S.leg.nightfall.
function legendariesWorn(equip) {
  const worn = {};
  for (const slot of SLOTS) {
    const id = equip?.[slot]?.leg;
    if (id) worn[id] = 1;
  }
  return worn;
}

// The share of a blow that armour takes, against an attacker of that level.
export const armourDR = (armour, level) => Math.min(0.75, armour / (armour + 50 + 12 * level));
