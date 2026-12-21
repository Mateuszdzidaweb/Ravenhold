// What each number on the stats panel means and where it comes from, on hover.
import { RES_CAP, beltCap } from '../../../shared/items.js';
import { lastingStats } from '../../../shared/quests.js';
import { ATTR, ELEMENTS, armourDR } from '../../../shared/skills.js';
import { uiState } from './ui-state.js';

const TITLE_COLOR = '#e8c890';

// what each attribute gives you now
const attributeBonus = {
  str: v =>
    `+${Math.round(v * ATTR.str.life)} Life · +${(v * ATTR.str.armorPct).toFixed(0)}% Armour · +${(
      v * ATTR.str.meleeDmg
    ).toFixed(1)}% melee damage`,
  dex: v =>
    `+${(v * ATTR.dex.rangedDmg).toFixed(1)}% bow damage · +${(v * ATTR.dex.asPct).toFixed(1)}% attack speed · +${(
      v * ATTR.dex.crit
    ).toFixed(1)}% crit`,
  int: v => `+${(v * ATTR.int.elDmg).toFixed(1)}% elemental damage · +${v * ATTR.int.mana} mana`,
};

function tipHtml([title, value, text, color = TITLE_COLOR]) {
  const valueHtml = value ? `<div class="tq">${value}</div>` : '';
  return `<div class="tn" style="color:${color}">${title}</div>${valueHtml}<div class="tsep"></div><div class="ta cur-tip">${text}</div>`;
}

// Each tip below is [title, value, text, colour of the title].
function attributeTip(key, stats) {
  const { name, desc } = ATTR[key];
  const value = `<b>${stats[key]}</b> points · ${attributeBonus[key](stats[key])}`;
  return [name, value, `${desc} (per point). Your class gains some every level; gear and passives add more.`];
}

function elementDamageTip(element, stats) {
  const { name, col } = ELEMENTS[element];
  const word = name.toLowerCase();
  const text = `How much more ${word} damage your ${word} skills deal: gear with ${word} damage, plus Intelligence (+${ATTR.int.elDmg}% to every element per point).`;
  return [name, `<b>+${stats.elDmg[element]}%</b> damage`, text, col];
}

function penetrationTip(element, stats) {
  const { name, col } = ELEMENTS[element];
  const word = name.toLowerCase();
  const text = `Your ${word} hits ignore this much of a creature's ${word} resistance.`;
  return [`${name} penetration`, `<b>${stats.elPen[element]}%</b>`, text, col];
}

function elementSkillsTip(element, stats) {
  const { name, col } = ELEMENTS[element];
  const text = `Added to the level of every ${name.toLowerCase()} skill you have, past what you've spent on it.`;
  return [`${name} skills`, `<b>+${stats.elSkills[element]}</b> levels`, text, col];
}

function resistanceTip(element, stats) {
  const { name, col } = ELEMENTS[element];
  const raw = stats.resRaw[element];
  const isCapped = raw > stats.res[element];
  const value = `<b>${stats.res[element]}%</b>${isCapped ? ` (${raw}% from gear, capped)` : ''}`;
  const text = `Takes this much off the ${element} damage you take. It can't go above ${RES_CAP}%.`;
  return [`${name} resistance`, value, text, col];
}

// a stat's key on the panel is one of these and an attribute or element: 'attr-str', 'el-fire'
const TIPS_BY_PREFIX = {
  attr: attributeTip,
  el: elementDamageTip,
  pen: penetrationTip,
  skl: elementSkillsTip,
  res: resistanceTip,
};

// life, stamina, armour and movement
const bodyTips = (stats, me) => ({
  life: [
    'Life',
    `<b>${me.hp ?? stats.maxHp}</b> of ${stats.maxHp}`,
    'At 0 you fall and wake in town. It grows with your level; gear and passives add more. Healing potions and life on hit bring it back.',
    '#e86a5a',
  ],
  stamina: [
    'Stamina',
    `<b>${Math.floor(me.st ?? stats.maxSt)}</b> of ${stats.maxSt}, +${stats.stRegen} a second`,
    `Rolling (Space) spends it. It starts filling again a moment after your last roll. Gear can raise both numbers.`,
    '#8fd46a',
  ],
  armour: [
    'Armour',
    `<b>${stats.armor}</b>`,
    `Takes about <b>${Math.round(armourDR(stats.armor, me.level) * 100)}%</b> off physical hits from a level ${
      me.level
    } creature (less against stronger ones; at most 75%). It comes from your worn armour, and Strength adds ${
      ATTR.str.armorPct
    }% per point.`,
  ],
  ms: [
    'Move speed',
    `<b>${stats.ms}</b> m a second`,
    `Walking pace: 2.85 to start, faster with boots, necklaces, passives and set bonuses.${
      lastingStats(me).msPct ? ` Quests have made you ${lastingStats(me).msPct}% faster for good.` : ''
    }`,
  ],
  block: [
    'Block chance',
    `<b>${stats.block}%</b>`,
    me.cls === 'archer'
      ? 'Only shields block, and archers carry none.'
      : 'The chance a shield stops a hit. At most 60%.',
  ],
});

// weapon damage, speed and critical hits
const attackTips = (stats, me) => ({
  dmg: [
    'Damage',
    `<b>${stats.dmgMin} – ${stats.dmgMax}</b> a hit`,
    `Your ${me.cls === 'archer' ? 'bow' : 'weapon'}'s damage plus flat damage from gear, raised by % damage and by ${
      me.cls === 'archer' ? 'Dexterity (bows)' : 'Strength (melee)'
    }. Skills multiply it.`,
  ],
  aps: [
    'Attacks / sec',
    `<b>${stats.aps}</b>`,
    "How many basic attacks you make a second: your weapon's speed, raised by attack speed.",
  ],
  as: [
    'Attack speed',
    `<b>+${stats.asBonus ?? 0}%</b>`,
    `From gear, passives and Dexterity (+${ATTR.dex.asPct}% per point).`,
  ],
  crit: [
    'Critical chance',
    `<b>${stats.crit}%</b>`,
    `The chance a hit is critical. 5% to start, plus gear, passives and Dexterity (+${ATTR.dex.crit}% per point), at most 75%.`,
  ],
  critMulti: [
    'Critical damage',
    `<b>${stats.critMulti}%</b>`,
    'A critical hit deals this much of a normal hit: 150% to start, more from gear and passives.',
  ],
});

// what every hit gives or does
const onHitTips = stats => ({
  lifeOnHit: [
    'Life per hit',
    `<b>+${stats.lifeOnHit}</b> a hit`,
    'Life you get back with every hit you land (not from burning or poison). From weapons, gloves, necklaces and rings.',
    '#e86a5a',
  ],
  manaOnHit: [
    'Mana per hit',
    `<b>+${stats.manaOnHit}</b> a hit`,
    'Mana you get back with every hit you land (not from burning or poison). From weapons, gloves, necklaces and rings.',
    '#6a9ae8',
  ],
  frzOnHit: [
    'Chance to freeze',
    `<b>${stats.frzOnHit}%</b> a hit`,
    'The chance that any hit you land freezes the enemy for 1.5 s, whatever the skill. A frozen enemy takes 50% more from every hit, and breaks like ice if it dies frozen. From weapons, gloves, necklaces and rings.',
    '#9ac8e8',
  ],
  ignOnHit: [
    'Chance to ignite',
    `<b>${stats.ignOnHit}%</b> a hit`,
    'The chance that any hit you land sets the enemy burning, whatever the skill. From weapons, gloves, necklaces and rings.',
    '#e8904a',
  ],
  psnOnHit: [
    'Chance to poison',
    `<b>${stats.psnOnHit}%</b> a hit`,
    'The chance that any hit you land poisons the enemy (a stack), whatever the skill. From weapons, gloves, necklaces and rings.',
    '#a8b04a',
  ],
  shockOnHit: [
    'Chance to shock',
    `<b>${stats.shockOnHit}%</b> a hit`,
    'The chance that any hit you land Shocks the enemy, whatever the skill: it is stunned for half a second and the next hit on it deals 40% more. From weapons, gloves, necklaces and rings.',
    '#9ab8ff',
  ],
});

// burning, chills, poison and arcs
const statusTips = stats => ({
  ignDur: [
    'Ignite duration',
    `<b>+${stats.ignDur}%</b>`,
    'Burning from your fire lasts this much longer.',
    ELEMENTS.fire.col,
  ],
  chillEff: [
    'Chill effect',
    `<b>+${stats.chillEff}%</b>`,
    'Your chills slow creatures this much more.',
    ELEMENTS.frost.col,
  ],
  psnCap: [
    'Poison stacks',
    `<b>+${stats.psnCap}</b>`,
    'More of your poisons can stack on one creature.',
    ELEMENTS.poison.col,
  ],
  chains: [
    'Lightning arcs',
    `<b>+${stats.chains}</b>`,
    'Your lightning jumps to this many more creatures.',
    ELEMENTS.lightning.col,
  ],
  statusDur: [
    'Status duration',
    `<b>+${stats.statusDur}%</b>`,
    'Burning, chills, shocks and poisons from you last this much longer.',
  ],
});

// finding things, and the belt
const findTips = (stats, me) => ({
  mf: ['Item rarity', `<b>+${stats.mf}%</b>`, 'Raises the chance that what drops is Magic, Rare or better.'],
  gf: ['Gold found', `<b>+${stats.gf}%</b>`, 'More gold from creatures and chests.'],
  belt: [
    'Potion belt',
    `<b>${beltCap(me.equip, 'hp_potion')}</b> healing · <b>${beltCap(me.equip, 'mp_potion')}</b> mana`,
    'How many potions of each kind you can drink from the bar (Q and E). A better belt holds more.',
  ],
});

export function statTip(key) {
  const me = uiState.me;
  const stats = me?.stats;
  if (!stats) return '';
  const [prefix, name] = key.split('-');
  if (name) return tipHtml(TIPS_BY_PREFIX[prefix](name, stats));
  const tips = {
    ...bodyTips(stats, me),
    ...attackTips(stats, me),
    ...onHitTips(stats),
    ...statusTips(stats),
    ...findTips(stats, me),
  };
  return tips[key] ? tipHtml(tips[key]) : '';
}
