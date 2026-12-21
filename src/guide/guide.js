// /guide: the player's item guide. Everything on it is read from the game's own rules (shared/items.js, the affix lists
// in shared/maps/affixes.json, shared/skills.js, shared/sim.js), so it changes when they do. A plain page, not part of
// the game's frame: it costs the game nothing.
import { GEMS, GEM_DROP, FAM_NAME, FAM_MANY, GRADE_CAP, gemFits, gemLive, gemWhere } from '../../shared/gems.js';
import {
  RES_CAP,
  RARITY,
  RARITY_WEIGHTS,
  BASES,
  AFFIXES,
  AFFIX_TYPES,
  affixBounds,
  AFFIX_TIERS,
  TIER_COL,
  STASH_SIZE,
  STASH_TABS,
  STASH_TAB_COST,
  LEGENDARIES,
  SETS,
  SET_CHANCE,
  UNIQUE_BONUS,
  STONES,
  STONE_STACK,
  STONE_DROP,
  POTION_TIERS,
  POTION_TIME,
  BELT,
  MATS,
  FORGE,
} from '../../shared/items.js';
import { itemIconUrl } from '../../shared/item-icons.js';
import { gearPanel, startGearGuide } from './gear.js';
import { BOOK_CHANCE, BOOK_DROP } from '../../shared/books.js';
import { ACTIVE, ATTR, ELEMENTS, WAYS } from '../../shared/skills.js';
import { ENEMY } from '../../shared/sim.js';
import { ENEMY_SPAWNS, REGIONS } from '../../shared/world.js';
import { DUNGEONS } from '../../shared/dungeon.js';
import { ENEMY_SKILL } from '../../shared/sim/common.js';

const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (a, b) => Math.round((a / b) * 1000) / 10;
const rc = r => `r${r}`;
const img = (src, cls = '') =>
  src ? `<img class="${cls}" src="${src}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '';

const ORDER = [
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

const TYPES = [
  ...ORDER.filter(t => AFFIX_TYPES.includes(t)),
  ...AFFIX_TYPES.filter(affixType => !ORDER.includes(affixType)),
];

const SHORT = {
  sword1: 'One-handed Sword',
  sword2: 'Two-handed Sword',
  hammer: 'Two-handed Hammer',
  amulet: 'Necklace',
};

const typeName = t => SHORT[t] || BASES[t].label;
const leather = t => BASES['a_' + t];

// short names for the chips on the cards (the full line is in the chip's tooltip and the Affixes table); a new affix
// without one here shows its full line
const AFF_SHORT = {
  life: 'Life',
  mana: 'Mana',
  armor: 'Armour',
  frostRes: 'Frost Resistance',
  fireRes: 'Fire Resistance',
  flatDmg: 'Added Damage',
  dmgPct: 'Increased Damage',
  asPct: 'Attack Speed',
  crit: 'Critical Chance',
  critMulti: 'Critical Multiplier',
  msPct: 'Movement Speed',
  regen: 'Life per second',
  manaRegen: 'Mana per second',
  stamina: 'Stamina',
  stRegen: 'Stamina per second',
  lifeOnHit: 'Life per Hit',
  manaOnHit: 'Mana per Hit',
  block: 'Block Chance',
  mf: 'Item Rarity',
  gf: 'Gold found',
  str: 'Strength',
  dex: 'Dexterity',
  int: 'Intelligence',
  allAttr: 'All Attributes',
  fireDmg: 'Fire Damage',
  lightDmg: 'Lightning Damage',
  psnDmg: 'Poison Damage',
  frostDmg: 'Frost Damage',
  firePen: 'Fire Penetration',
  lightPen: 'Lightning Penetration',
  psnPen: 'Poison Penetration',
  frostPen: 'Frost Penetration',
  fireSkills: '+1 Fire skills',
  lightSkills: '+1 Lightning skills',
  psnSkills: '+1 Poison skills',
  frostSkills: '+1 Frost skills',
  evadeCh: 'Evasion',
  furyDmg: 'Fury Damage',
  bulwarkDmg: 'Bulwark Damage',
  quakeDmg: 'Earthbreaker Damage',
  furySkills: '+1 Fury skills',
  bulwarkSkills: '+1 Bulwark skills',
  quakeSkills: '+1 Earthbreaker skills',
  ignDur: 'Ignite Duration',
  chillEff: 'Chill Effect',
  psnCap: 'Poison Stacks',
  chains: 'Lightning Chains',
  frzOnHit: 'Chance to Freeze',
  ignOnHit: 'Chance to Ignite',
  psnOnHit: 'Chance to Poison',
  shockOnHit: 'Chance to Shock',
  hpPots: 'Healing Potion slots',
  mpPots: 'Mana Potion slots',
  stRegenPct: 'Stamina Regeneration',
};

const affLabel = k => AFF_SHORT[k] || AFFIXES[k].label('#');

const rangeTxt = (k, lvl) => {
  const affix = AFFIXES[k];
  const [a, b] = affixBounds(k, lvl, affix.r, 1);
  return (a === b ? `${a}` : `${a}–${b}`) + (affix.pct ? '%' : '');
};

const EL = { fire: 'Fire', lightning: 'Lightning', poison: 'Poison', frost: 'Frost' };

// ---- the sections, in order: [id, menu name, html]
const S = [];

const sec = (id, name, title, intro, body) =>
  S.push([
    id,
    name,
    `<section id="${id}"><h2>${title}</h2>${intro ? `<p class="lead">${intro}</p>` : ''}${body}</section>`,
  ]);

// ---- 1. the basics: rarity, level, class, quality
{
  const tot = RARITY_WEIGHTS.reduce((a, b) => a + b, 0);
  const cnt = r => {
    const [a, b] = RARITY[r].affixes;
    return a === b ? `${a}` : `${a}–${b}`;
  };
  const rar = RARITY.map(
    (rarity, index) => `<div class="rcard ${rc(index)}"><h3>${rarity.name}</h3>
    <p><b>${index === 3 ? '2 of its own + 2' : cnt(index)}</b> affix${index === 0 ? '' : 'es'}${
      index === 2 ? ', plus its name’s bonus' : ''
    }</p>
    <p>${
      rarity.baseMul > 1
        ? `+${Math.round((rarity.baseMul - 1) * 100)}% base damage or armour`
        : 'Plain base damage or armour'
    }${rarity.affMul > 1 ? `; affixes ${Math.round((rarity.affMul - 1) * 100)}% stronger` : ''}</p>
    <p class="odds">${pct(RARITY_WEIGHTS[index], tot)}% of gear drops${
      index === 3 ? ` (1 in ${Math.round(tot / RARITY_WEIGHTS[index])})` : ''
    }</p></div>`,
  ).join('');
  sec(
    'basics',
    'Basics',
    'How gear works',
    'Every piece of gear has a type (bow, helmet, belt…), a rarity, a level and a few random <b>affixes</b>: the bonus lines under its base stats. Hover an item in your bag to see all of it.',
    `<div class="rgrid">${rar}</div>
    <div class="cols">
      <div class="box"><h3>Item level</h3><p>An item’s level is also the level you need to wear it. Gear drops within 3 levels of the creature that dropped it, and higher-level gear rolls bigger numbers on everything.</p>
        <p>The name of a Normal or Unique item tells you its band: <i>Short Bow</i> is level 1–4, <i>Warden Bow</i> 17 and up.</p></div>
      <div class="box"><h3>Class</h3><p><b>Archers</b> use bows, crossbows and leather armour. <b>Warriors</b> use swords, hammers, shields and plate. Necklaces and belts are for both.</p>
        <p>Fire, Lightning, Poison and Frost affixes follow the archer’s skill tree, so they only roll on archer gear.</p></div>
      <div class="box"><h3>Tiers and quality</h3><p>Every affix shows its <b>tier</b>: where its number sits in what it could have rolled on that item. <b>T1</b> is the top fifth, <b>T${AFFIX_TIERS}</b> the bottom.
        A T1 roll is worth keeping: seal it with a Sealstone and roll the rest.</p>
        <p class="qrow">${Array.from(
          { length: AFFIX_TIERS },
          (_, i) => `<span style="color:${TIER_COL[i + 1]}">T${i + 1}</span>`,
        ).join(' ')}</p>
        <p>The small % in the corner of an item is all its rolls together: 0% means every affix rolled its lowest, 100% its highest. An empty affix slot counts as 0%, so only an item with all the affixes its rarity allows can be 100%; a <b>Graftstone</b> fills one.</p></div>
      <div class="box"><h3>Resistances</h3><p>Some creatures strike partly with an element, and armour does nothing against that part. <b>Frost</b>: Frostfang Glacier's creatures and the Frostfang wolves (icy-blue numbers when you're hit). <b>Fire</b>: the Ashen Bears and the Hollow Deep's cultists and king (orange numbers).
        <b>Frost Resistance</b> and <b>Fire Resistance</b> take their share off; Frost Resistance also makes Chill wear off sooner. They roll on armour, shields, necklaces and rings, and stop at <b>${RES_CAP}%</b>.</p></div>
      <div class="box"><h3>Item Rarity and Gold found</h3><p><b>Item Rarity</b> raises the chance of everything better than Normal: +50% makes each of them roughly half as likely again. <b>Gold found</b> raises the gold you pick up.</p>
        <p>Elites drop better loot, and bosses better still.</p></div>
    </div>`,
  );
}

sec(
  'gear',
  'Gear',
  'Equipment catalogue',
  'Browse every base tier, set piece and named Legendary. Each card shows the 3D shape before dyes and effects. ' +
    'Shared pieces reuse another model; generated pieces are built in game. Select a picture to enlarge it. ' +
    'Stats use the nearest level in each tier, before forging and random rolls. Rare names and Unique suffixes vary.',
  gearPanel,
);

// ---- 3. affixes
{
  const GROUPS = [
    ['Life and defence', ['life', 'mana', 'armor', 'frostRes', 'fireRes', 'regen', 'manaRegen', 'block']],
    ['Offence', ['flatDmg', 'dmgPct', 'asPct', 'crit', 'critMulti', 'lifeOnHit', 'manaOnHit']],
    ['Status chances (any skill)', ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']],
    ['Movement and stamina', ['msPct', 'stamina', 'stRegen', 'stRegenPct']],
    ['Attributes', ['str', 'dex', 'int', 'allAttr']],
    ['Loot', ['mf', 'gf']],
    ['Potions', ['hpPots', 'mpPots']],
    ['Archer elements', Object.keys(AFFIXES).filter(key => AFFIXES[key].el && AFFIXES[key].cls === 'archer')],
    ['Warrior paths', Object.keys(AFFIXES).filter(key => AFFIXES[key].el && AFFIXES[key].cls === 'warrior')],
  ];
  const seen = new Set(GROUPS.flatMap(group => group[1]));
  const rest = Object.keys(AFFIXES).filter(key => !seen.has(key));
  if (rest.length) GROUPS.push(['Other', rest]);
  const on = k => {
    const L = TYPES.filter(
      type =>
        AFFIXES[k].on.includes(type) &&
        !(AFFIXES[k].cls === 'archer' && BASES[type].cls === 'warrior' && !leather(type)),
    );
    if (L.length === TYPES.length) return 'Any item';
    return L.length ? L.map(typeName).join(', ') : '<span class="none">nothing at the moment</span>';
  };
  const note = k => {
    const affix = AFFIXES[k];
    const n = [];
    if (affix.w != null && affix.w < 1) n.push(affix.w <= 0.3 ? 'very rare' : 'rarer');
    if (ATTR[k]) n.push(`each point: ${ATTR[k].desc}`);
    if (k === 'allAttr') n.push('Strength, Dexterity and Intelligence each');
    return n.length ? `<small class="nt">${esc(n.join(' · '))}</small>` : '';
  };
  // what each affix does for each class: [archer, warrior], each [role, words]; role d damage, s survival, u utility, -
  // no use. Class-only affixes say so for the other class
  const D = 'd';
  const S = 's';
  const U = 'u';
  const NO = ['-', 'No use'];
  const FOR = {
    life: [
      [S, 'More life'],
      [S, 'More life'],
    ],
    mana: [
      [U, 'More mana for skills'],
      [U, 'More mana for skills'],
    ],
    armor: [
      [S, 'Less damage from hits'],
      [S, 'Less damage from hits'],
    ],
    frostRes: [
      [S, 'Less frost damage; shorter Chill on you'],
      [S, 'Less frost damage; shorter Chill on you'],
    ],
    fireRes: [
      [S, 'Less fire damage'],
      [S, 'Less fire damage'],
    ],
    regen: [
      [S, 'Life back over time'],
      [S, 'Life back over time'],
    ],
    manaRegen: [
      [U, 'Mana back over time'],
      [U, 'Mana back over time'],
    ],
    block: [NO, [S, 'Blocks whole hits (with a shield)']],
    flatDmg: [
      [D, 'Bow damage'],
      [D, 'Weapon damage'],
    ],
    dmgPct: [
      [D, 'All your damage'],
      [D, 'All your damage'],
    ],
    asPct: [
      [D, 'Shoot faster'],
      [D, 'Swing faster'],
    ],
    crit: [
      [D, 'More critical hits'],
      [D, 'More critical hits'],
    ],
    critMulti: [
      [D, 'Harder critical hits'],
      [D, 'Harder critical hits'],
    ],
    lifeOnHit: [
      [S, 'Life back with every hit'],
      [S, 'Life back with every hit'],
    ],
    manaOnHit: [
      [U, 'Mana back with every hit'],
      [U, 'Mana back with every hit'],
    ],
    frzOnHit: [
      [U, 'Freezes enemies in place'],
      [U, 'Freezes enemies in place'],
    ],
    ignOnHit: [
      [D, 'Sets enemies burning'],
      [D, 'Sets enemies burning'],
    ],
    psnOnHit: [
      [D, 'Poisons enemies'],
      [D, 'Poisons enemies'],
    ],
    shockOnHit: [
      [D, 'Shocked enemies take more damage'],
      [D, 'Shocked enemies take more damage'],
    ],
    msPct: [
      [U, 'Walk faster: easier to keep away'],
      [U, 'Walk faster'],
    ],
    stamina: [
      [U, 'More rolls before you tire'],
      [U, 'More rolls before you tire'],
    ],
    stRegen: [
      [U, 'Stamina back faster'],
      [U, 'Stamina back faster'],
    ],
    stRegenPct: [
      [U, 'Stamina back faster'],
      [U, 'Stamina back faster'],
    ],
    str: [
      [S, 'Life and armour (its melee damage is no use with a bow)'],
      [S, 'Life, armour and some melee damage'],
    ],
    dex: [
      [D, 'Bow damage, a little attack speed and crit'],
      [D, 'A little attack speed and crit (its bow damage is no use)'],
    ],
    int: [
      [D, 'Fire, lightning, poison and frost damage; mana'],
      [U, 'Mana and mana back; stronger burns'],
    ],
    allAttr: [
      [D, 'All three: life, bow damage, elements'],
      [S, 'All three: life, armour, mana'],
    ],
    mf: [
      [U, 'Rarer items drop'],
      [U, 'Rarer items drop'],
    ],
    gf: [
      [U, 'More gold drops'],
      [U, 'More gold drops'],
    ],
    hpPots: [
      [S, 'More healing potions on the belt'],
      [S, 'More healing potions on the belt'],
    ],
    mpPots: [
      [U, 'More mana potions on the belt'],
      [U, 'More mana potions on the belt'],
    ],
    evadeCh: [
      [S, 'Some hits miss you completely'],
      [S, 'Some hits miss you completely'],
    ],
    ignDur: [[D, 'Burns last longer'], NO],
    chillEff: [[U, 'Chilled enemies are slower'], NO],
    psnCap: [[D, 'More poison stacks on one enemy'], NO],
    chains: [[D, 'Lightning jumps to one more enemy'], NO],
  };
  const EL_NAME = {
    fire: 'Fire',
    lightning: 'Lightning',
    poison: 'Poison',
    frost: 'Frost',
    fury: 'Fury',
    bulwark: 'Bulwark',
    quake: 'Earthbreaker',
  };
  const forCls = (k, ci) => {
    const affix = AFFIXES[k];
    const mine = ci ? 'warrior' : 'archer';
    if (affix.cls && affix.cls !== mine) return NO;
    if (FOR[k]) return FOR[k][ci];
    const n = EL_NAME[affix.el];
    if (!n) return ['u', ''];
    if (/Pen$/.test(k)) return [D, `${n} skills ignore some of an enemy's resistance`];
    if (/Skills$/.test(k)) return [D, `${n} skills one rank stronger`];
    return [D, `More damage from ${n} skills${affix.el === 'fire' ? ' and burns' : ''}`];
  };
  const ROLE = { d: 'Damage', s: 'Survival', u: 'Utility', '-': '' };
  const forTd = (k, ci) => {
    const [r, t] = forCls(k, ci);
    return `<td class="for for-${r === '-' ? 'no' : r}">${r !== '-' ? `<b>${ROLE[r]}</b> ` : ''}${esc(t)}</td>`;
  };
  const rows = GROUPS.map(
    ([g, keys]) =>
      `<tbody><tr class="grp"><th colspan="6">${g}</th></tr>${keys
        .filter(key => AFFIXES[key])
        .map(
          key => `<tr data-q="${esc(
            (
              AFFIXES[key].label('#') +
              ' ' +
              g +
              ' ' +
              (AFFIXES[key].el || '') +
              ' ' +
              [0, 1]
                .map(ci => {
                  const [r, t] = forCls(key, ci);
                  return (ci ? 'warrior ' : 'archer ') + (ROLE[r] || '') + ' ' + t;
                })
                .join(' ')
            ).toLowerCase(),
          )}">
    <td class="an${AFFIXES[key].el ? ' el-' + AFFIXES[key].el : ''}">${esc(AFFIXES[key].label('#'))}${note(
            key,
          )}</td><td class="num">${rangeTxt(key, 1)}</td><td class="num">${rangeTxt(key, 30)}</td>${forTd(
            key,
            0,
          )}${forTd(key, 1)}<td class="on">${on(key)}</td></tr>`,
        )
        .join('')}</tbody>`,
  ).join('');
  sec(
    'affixes',
    'Affixes',
    'Affixes',
    `Each item picks its affixes at random from its type’s list, never the same one twice. The <b>Archer</b> and <b>Warrior</b> columns say what each one does for that class, and whether it is for <b>damage</b>, <b>survival</b> or <b>utility</b>: look for the damage ones to hit harder, the survival ones (Strength, Life, Armour, Evasion) to last longer. The <b>#</b> is the rolled number: the table shows what it can be on a Normal or Rare item at level 1 and level 30. Life and Armour grow the most with level; Attack Speed and the crits barely grow, so a low-level item can still roll them well (Uniques roll ${Math.round(
      (RARITY[2].affMul - 1) * 100,
    )}% higher, Legendaries ${Math.round((RARITY[3].affMul - 1) * 100)}%).`,
    `<input id="afind" type="search" placeholder="Find an affix…" aria-label="Find an affix"><div class="tscroll"><table class="aff"><thead><tr><th>Affix</th><th>Level 1</th><th>Level 30</th><th>Archer</th><th>Warrior</th><th>Rolls on</th></tr></thead>${rows}</table></div>`,
  );
}

// ---- 4. crafting stones
{
  const tot = Object.values(STONES).reduce((a, s) => a + s.w, 0);
  const how = {
    wyrd: 'Use it when an item has the right base but the wrong affixes.',
    graft: 'Use it on an item that hasn’t got all the affixes its rarity allows.',
    hollow: 'Use it to clear out a bad affix, then add a better one with a Graftstone. Which affix goes is random.',
    crown:
      'A Normal item always becomes Rare and gains affixes to match. A Rare that becomes Unique gets a new name and its name’s bonus.',
    seal: 'Drop it on an item and a small menu asks which affix to keep, showing each one’s tier. Keep your T1 and roll the rest.',
  };
  const cards = Object.entries(STONES)
    .map(
      ([k, s]) => `<article class="stone" style="--sc:${s.col}"><div class="si">${img(
        `/img/items/${k}stone.png`,
      )}</div><div>
    <h3>${s.name}</h3><p>${esc(s.desc)}</p><p class="dim">${how[k] || ''}</p><p class="odds">${pct(
        s.w,
        tot,
      )}% of stones found</p></div></article>`,
    )
    .join('');
  sec(
    'stones',
    'Stones',
    'Crafting stones',
    `Stones stack up to ${STONE_STACK} in one bag slot. <b>Drag a stone onto an item</b>, in your bag or worn, to use it; while you drag, the items it can work on glow in its colour. A stone that can’t work on an item is not used up.`,
    `<div class="sgrid">${cards}</div>
    <div class="cols"><div class="box"><h3>Where they drop</h3><ul>
      <li>Rift Stones: ${STONE_DROP.stone[0]}–${STONE_DROP.stone[1]} each</li><li>Dungeon guardians: ${
      STONE_DROP.mini[0]
    }–${STONE_DROP.mini[1]}</li><li>Bosses: ${STONE_DROP.boss[0]}–${STONE_DROP.boss[1]}</li>
      <li>Any creature: a ${Math.round(STONE_DROP.creature * 100)}% chance of one; elites ${Math.round(
      STONE_DROP.elite * 100,
    )}%</li></ul></div>
    <div class="box"><h3>What stones never touch</h3><p>A Legendary’s own two bonuses and a Unique’s name bonus always stay. Stones change affixes, not the item’s level, base damage or armour (except a Crownstone, which raises its rarity).</p>
      <p>Stones can’t be sold, and don’t work on potions, quest items or other stones.</p></div></div>`,
  );
}

// ---- 4a. gem sockets and skill gems (shared/gems.js)
{
  // (the gems in play; GEM_FAMS_LIVE)
  const live = Object.entries(GEMS).filter(([k]) => gemLive(k));
  const aside = live.length < Object.keys(GEMS).length;
  const sigs = live.filter(([, g]) => g.fam === 'sig');
  const arrows = live.filter(([, g]) => g.fam === 'arrow');
  const reacts = live.filter(([, g]) => g.fam === 'react');
  const mights = live.filter(([, g]) => g.fam === 'might');
  const names = l => l.map(([, g]) => `<b>${g.name}</b>`).join(l.length > 2 ? ', ' : ' and ');
  const tot = live.reduce((a, [, g]) => a + g.w, 0);
  // which skills a gem fits: the archer's skills by level and element, each gem's list from the game's own rule
  // (gemFits), and the other way round; the set-aside gems in a folded list with what they do and where they would fit
  const EL_ORDER = ['fire', 'lightning', 'poison', 'frost'];
  const SKILLS = Object.entries(ACTIVE).sort(
    (a, b) =>
      (a[1].cls === 'warrior') - (b[1].cls === 'warrior') ||
      (a[1].path || 0) - (b[1].path || 0) ||
      EL_ORDER.indexOf(a[1].el) - EL_ORDER.indexOf(b[1].el),
  ); /* (both classes) */
  const skillTag = (s, A) =>
    `<span class="gsk" style="--ec:${(ELEMENTS[A.el] || WAYS[A.el])?.col || '#e8c88a'}">${esc(A.name)}</span>`;
  const fitting = k => SKILLS.filter(([s, A]) => gemFits(k, A.kind, A.el, s));
  const fitsLine = k => {
    const f = fitting(k);
    if (f.length === SKILLS.length) return '<b>Fits every skill.</b>';
    return f.length ? `<b>Fits:</b> ${f.map(([s, A]) => skillTag(s, A)).join(', ')}` : '<b>Fits no skill.</b>';
  };
  const famLine = (k, g) =>
    g.fam || g.descFor
      ? `<b>${g.fam ? FAM_NAME[g.fam] : 'Reads the skill it sits in'}</b>${
          g.fam && !FAM_MANY.has(g.fam) ? ' · one per skill' : ''
        } · ${esc(gemWhere(k))}`
      : '<b>Skill gem</b> · any skill';
  const cards = live
    .map(
      ([k, g]) => `<article class="stone gem" style="--sc:${g.col}"><div class="si">${img(
        `/img/items/gem_${k}.png`,
      )}</div><div>
    <h3>${g.name} Gem</h3><p class="dim">${famLine(k, g)}</p><p class="fits">${fitsLine(k)}</p><p>${esc(
        g.desc(1),
      )}</p>${
        GRADE_CAP > 1 ? `<p class="dim">Grade II: ${esc(g.desc(2))}<br>Grade III: ${esc(g.desc(3))}</p>` : ''
      }<p class="odds">${pct(g.w, tot)}% of gems found</p></div></article>`,
    )
    .join('');
  const bySkill = `<details><summary>Which gems fit each skill</summary><div class="bys">${SKILLS.map(([s, A]) => {
    const gs = live.filter(([k]) => gemFits(k, A.kind, A.el, s));
    return `<div>${skillTag(s, A)}<small>${A.cls === 'warrior' ? 'warrior, ' : ''}${
      A.path ? `level ${A.path}` : 'base attack'
    }</small>${
      gs.length
        ? gs.map(([, g]) => `<b style="color:${g.col}">${g.name}</b>`).join(', ')
        : '<span class="dim">no gem in play fits it</span>'
    }</div>`;
  }).join('')}</div></details>`;
  const asideL = Object.entries(GEMS).filter(([k]) => !gemLive(k));
  const asideBlock = asideL.length
    ? `<details><summary>${
        asideL.length
      } more gems, set aside for now</summary><p class="dim">These don't drop and can't be set into a skill for now; one you still hold does nothing, so trade it to Idony the Lapidary in town, three for one gem in play. What they do (at grade I) and where they would fit:</p>
    <div class="alist">${asideL
      .map(
        ([k, g]) =>
          `<div class="arow" style="--sc:${g.col}">${img(`/img/items/gem_${k}.png`)}<div><b class="an">${
            g.name
          } Gem</b> <span class="dim">${famLine(k, g)}</span><br>${esc(g.desc(1))}<br>${fitsLine(k)}</div></div>`,
      )
      .join('')}</div></details>`
    : '';
  // how to play each gem in play: one line each, by gem id; a gem with no line is left out
  const PLAY = {
    multiply:
      'Two arrows for the price of one: the plain damage gem for any arrow skill. On Lightning Arrow it is a second bolt.',
    pierce:
      'Line them up: the arrow carries on through everything behind its target, for half the hit. Best in corridors and against a pack coming at you.',
    tether:
      'Plant the pair across the way the pack takes to you; the line of lightning between the rods does the work.',
    mantle: 'The Blizzard walks with you: keep moving through the pack and let it freeze whatever follows.',
    shower: 'Smaller meteors, one after another: aim at the middle of a pack. The ground burns under the first.',
    comet: 'Vault into the pack rather than away from it: the landing sets everything round you alight.',
    vortex:
      'Pull them in, then burst: cast the nova with your back to a wall and follow with Ice Shot on the frozen heap.',
    miasma: 'Kill things inside the cloud and it spreads itself: aim it where the pack will die, not where it stands.',
    cascade:
      'Lightning Arrow leaps on from the first enemy, Ice Shot grows bursting crystals: pick a target with company.',
    cluster: 'Bomblets spread the blast wider: aim at the middle of a pack. Against one enemy it is the same arrow.',
    singularity:
      'The ball drags the pack along: send it through them towards your Storm Rod or trap and they arrive bunched and held.',
    minefield:
      'Four small mines, each by one of the enemies nearest the spot: cast it at a pack and each mine springs on its own, twice.',
    beacon: 'For parties: cast the buff standing with your allies and they get it too, as long and as strong.',
    shatter:
      'Freeze with Frost Trap or Frost Nova, then kill with Ice Shot: a frozen kill chills the rest for the next shot.',
    wildfire:
      'Wants enemies that burn a while before they die: Incendiary Shot through a pack, then watch the burn jump.',
    overload:
      'Build Shock with Forked Volley, then hit with Lightning Arrow: the fifth stack bursts on the whole pack.',
    rot: 'Stack poison with Venom Shot or Toxic Rain, then hit the most poisoned target with Widow’s Snare.',
    return:
      'Stand so the way back is worth it: with enemies between you and the target every one is struck twice, and a piercing line pays twice over.',
    fuse: 'Keep hitting the same enemy: the fuses add up and go off together a second after you stop, on everything round it. Hits fast, bursts big.',
    savagery:
      'The plain damage gem for the warrior: whatever attack you use most, a third harder for a little more mana.',
    bloodthirst:
      'Life back with every hit: on Cleave or Whirlwind each enemy in the sweep heals you, so the bigger the pack the safer you are.',
    momentum:
      "Shorter cooldowns: put it on the skill you wait for most, Leap Slam, Tremor or Titan's Fall, and it comes round a quarter sooner.",
    reverb: 'A chance the attack strikes again by itself a moment later, for free: best on a big hit with a cooldown.',
    cull: 'Finishes what you start: a hit that leaves an enemy under a fifth of its life kills it. Saves the last swings on every pack; does nothing to bosses.',
    ballista:
      "Casting the skill plants a turret a step ahead of you instead of firing. For six seconds it looses the skill at the nearest enemy within 12 m every 0.6 s, from its own spot, at 65/75/85% of the hit, and turns to face each target; then it is gone. On a skill with a cooldown it shoots three times over the cooldown instead. Plant it and get on with something else. One turret at a time, so a second cast replaces the first; the cast costs half again as much mana; the other gem in the skill works from the turret too (Multiply's second arrow, Pierce's line, Return's way back, Fuse's fuses). Best with a skill you would otherwise spam.",
  };
  const playTag = (k, g) => {
    if (g.skills) return Object.values(g.skills).join(', ');
    if (g.el) return `${g.el} skills`;
    if (g.fam === 'arrow') return 'arrow skills';
    return g.fam === 'might' ? 'warrior attacks' : 'any skill';
  };
  const playList = `<ul class="howto">${live
    .filter(([k]) => PLAY[k])
    .map(
      ([k, g]) =>
        `<li><b style="color:${g.col}">${g.name}</b> <span class="dim">${esc(playTag(k, g))}</span><br>${esc(
          PLAY[k],
        )}</li>`,
    )
    .join('')}</ul>`;
  const D = GEM_DROP;
  const pc = v => Math.round(v * 100) + '%';
  sec(
    'gems',
    'Gems',
    'Gem sockets and skill gems',
    `A skill can hold up to <b>two gems</b>, each changing what it does or how it is used. First it needs sockets: a <b>Gem Socket I</b> opens a skill's first socket and a <b>Gem Socket II</b> its second (it needs the first). Open <b>Skills (K)</b>: under a learned skill sit its two sockets; click a locked one to open it with a socket from your bag, click an empty one to choose a gem from your bag, and click a gem to take it out again (it goes back to your bag, free). A gem kind goes into a skill once, but the same kind may sit in different skills.<br>
    ${
      GRADE_CAP > 1
        ? `Gems come in three grades, <b>I, II and III</b>, found at higher levels (and a grade up from guardians and bosses): the same effect, about one and a half and twice as strong. They sell for 120, 400 and 1,200 gold and can't be salvaged.`
        : `<b>For now every gem is grade I</b>: the grades II and III (the same effect, about one and a half and twice as strong) come later. A gem sells for 120 gold and can't be salvaged.`
    }${
      aside
        ? ` <b>For now ${live.length} gems are in the game</b>: ${sigs.length} signature gems, each made for one skill (Cascade for two, a different thing on each; Beacon for the four buffs), ${arrows.length} arrow gems for any skill that shoots arrows at enemies, ${reacts.length} reaction gems, one for each element, for every skill of that element that hits enemies, and ${mights.length} might gems for any of the warrior's attacks; the general gems are set aside, and one you still hold does nothing.`
        : ''
    }`,
    `<div class="sgrid">${cards}</div>${bySkill}${asideBlock}
    <div class="cols"><div class="box"><h3>Where they drop</h3><ul>
      <li>Bosses: a gem every time (a grade up) and a second one ${pc(
        D.boss.gem2,
      )} of the time; a Gem Socket I every time, a Socket II ${pc(D.boss.s2)}</li>
      <li>Dungeon guardians: a gem ${pc(D.mini.gem)} (a grade up); Socket I ${pc(D.mini.s1)}, Socket II ${pc(
      D.mini.s2,
    )}</li>
      <li>Rift Stones: a gem ${pc(D.stone.gem)}; Socket I ${pc(D.stone.s1)}, Socket II ${pc(D.stone.s2)}</li>
      <li>Iron-bound chests: a gem ${pc(D.iron.gem)}, Socket I ${pc(D.iron.s1)}, Socket II ${pc(
      D.iron.s2,
    )}; wooden chests a gem ${pc(D.wood.gem)}, Socket I ${pc(D.wood.s1)}</li>
      <li>Any creature: a gem ${(D.creature.gem * 100).toFixed(1)}% (elites ${pc(D.elite.gem)}), a Socket I ${(
      D.creature.s1 * 100
    ).toFixed(1)}% (elites ${pc(D.elite.s1)}); a Socket II from elites ${(D.elite.s2 * 100).toFixed(1)}%</li>
      <li><b>Idony the Lapidary</b>, at the stall east of the well: hand her any three gems, of any kind or grade (the set-aside ones too), and she gives you one gem of a kind in play, never one of the three${
        GRADE_CAP > 1 ? ', at the lowest of their grades' : ''
      }</li></ul></div>
    <div class="box"><h3>Building with gems</h3>${
      aside
        ? `<p>A signature gem names the skill it fits (Cascade two, Beacon the four buffs): put it into that skill and nothing else takes it. ${sigs
            .map(([, g]) => `<b>${g.name}</b> ${Object.values(g.skills || {}).join(', ')}`)
            .join(' · ')}.</p><p>${names(
            arrows,
          )} go on any skill that shoots arrows at enemies, any two of them at once: Multiply and Pierce together are two arrows that fly on through everything in their way; Return brings the arrow back for a second pass; Fuse makes every hit count again a second later; Ballista plants the whole skill on a turret, and the skill\'s other gem fires from it too.</p>${
            reacts.length
              ? `<p>A reaction gem plays on the statuses your skills leave, and fits every skill of its element that hits enemies: ${reacts
                  .map(([, g]) => `<b>${g.name}</b> (${ELEMENTS[g.el].name.toLowerCase()})`)
                  .join(
                    ', ',
                  )}. Set the status up with one skill and cash it in with another: Frost Trap or Frost Nova to freeze, then Ice Shot with Shatter; Forked Volley to Shock, then Lightning Arrow with Overload; Venom Shot to stack poison, then Widow’s Snare with Rot. Wildfire wants a crowd that burns for a while, not one you kill in a hit.</p>`
              : ''
          }${
            mights.length
              ? `<p>The warrior's might gems go on any of his attacks, beside the skill's own signature gem, any two at once: ${names(
                  mights,
                )}. Savagery on the skill you lean on, Momentum on one with a long cooldown, Bloodthirst on a sweep that hits many (a heal for every enemy it hits), Cull to finish packs.</p>`
              : ''
          }`
        : `<p>Your main attack wants damage and speed (Brutality, Haste, Overcharge, Echo); a boss killer takes Executioner and Siphon; a crowd skill Reach and Multiply; a status skill Lingering. Thrift keeps a costly skill going. Frenzy on the skill you cast most keeps you fast.</p>`
    }
      <p>Sockets stay on a skill when you reset the tree; the gems come back to your bag.</p>${playList}</div></div>`,
  );
}

// ---- 5. potions
{
  const row = (T, i) => `<tr><td><span class="pots">${img(`/img/potions/hp_${i + 1}.webp`)}${img(
    `/img/potions/mp_${i + 1}.webp`,
  )}</span> ${T.size}</td><td class="num">${T.lvl}</td>
    <td>${Math.round(T.hp[0] * 100)}% of life +${T.hp[1]}</td><td>${Math.round(T.mp[0] * 100)}% of mana +${
    T.mp[1]
  }</td></tr>`;
  sec(
    'bounties',
    'Bounties',
    'The bounty board',
    `A notice board just inside the east gate posts <b>three contracts a day</b> for you: a cull of a kind that lives at your level, one or two of the bigger beasts, and a <b>hunt</b> for a named creature. New contracts go up at dawn.`,
    `
    <ul><li><b>Take</b> a contract at the board: up to three at a time, one hunt among them. Your contracts show on the quest tracker, and the map marks the region to hunt in, or the named creature itself, where it was last seen.</li>
    <li>A <b>hunt</b>'s creature is spawned for you when you take the contract: a level above you, with two and a half times the life and a harder bite, so bring potions. If someone else kills it, it comes back; only your kill counts.</li>
    <li><b>Claim</b> the reward back at the board: gold and experience for every contract, Iron Scrap for a cull, a Golden Stone for a beast, and a Rare piece of your class's gear for a hunt.</li>
    <li>A contract you have taken stays yours past dawn; the ones you leave on the board are replaced. Abandon one from the board if you want its place back.</li></ul>`,
  );
  sec(
    'ranks',
    'Skill ranks',
    'Skill ranks and skill books',
    `A skill starts weak and grows with you. Skill points take it from rank 1 to <b>10</b>, one point and one character level a rank; one more point masters it, at <b>M1</b>, with no level needed. From there only <b>skill books</b> raise it, to <b>M10</b> and at last <b>P</b>: perfect. A mastered skill looks better, and a perfect one better still.`,
    `<ul class="plain"><li>There is a book for every skill. Right-click one in your bag, or use the button in the Skills window. It is used up whether or not it works.</li>
    <li>The chance it works: ${BOOK_CHANCE.map(
      (c, index) => `M${index + 1} to ${index < 9 ? 'M' + (index + 2) : 'P'} <b>${c}%</b>`,
    ).join(', ')}.</li>
    <li>Where they drop: bosses always (often two), dungeon guardians ${BOOK_DROP.mini.n * 100}%, Rift Stones ${
      BOOK_DROP.stone.n * 100
    }%, iron chests ${BOOK_DROP.iron.n * 100}%, wooden chests ${BOOK_DROP.wood.n * 100}%, elites ${
      BOOK_DROP.elite.n * 100
    }%, other enemies ${BOOK_DROP.creature.n * 100}%. Most are for skills you know.</li>
    <li>Resetting the tree gives back the skill points. What books taught is remembered: reach M1 again and it returns.</li></ul>`,
  );
  sec(
    'warrior',
    'Warrior',
    "The warrior's two ways",
    `A warrior starts with <b>Heavy Strike</b> and, from level 2, chooses at each tree level between a <b>Bulwark</b> skill and a <b>Fury</b> skill in the Skills window's tree. Two picks of a way master it, three unlock its level-20 skill.`,
    `
    <ul><li><b>Bulwark</b> holds the line: Shield Bash and Ground Slam stun, Shield Wall adds armour and life, Riposte strikes back at whatever hits you, Shield Charge runs an enemy down, and Unbreakable cuts all damage taken and regrows life. Its mastery, Iron Constitution, gives life and armour for good.</li>
    <li><b>Fury</b> ends fights: Cleave and Whirlwind sweep, Leap Slam closes the distance, War Cry adds damage and attack and movement speed, Execute doubles against a dying enemy and resets on a kill, and Berserker Rage does all of it at once with leech. Its mastery, Battle Fury, gives damage and attack speed for good.</li>
    <li>Each warrior skill has its own gem (Sunder, Concussion, Aftershock, Rally, Wide Arc, Shockwave, Cyclone, Headsman, Trample, Counter), and only warriors find them; Beacon works on his buffs too.</li></ul>`,
  );
  sec(
    'potions',
    'Potions',
    'Potions',
    `Drink a Healing Potion with <b>Q</b> and a Mana Potion with <b>E</b> (both keys can be changed in Settings). A potion restores over ${POTION_TIME} seconds, and being hit doesn’t stop it.`,
    `<div class="tscroll"><table class="aff pt"><thead><tr><th>Bottle</th><th>From level</th><th>Healing Potion</th><th>Mana Potion</th></tr></thead><tbody>${POTION_TIERS.map(
      row,
    ).join('')}</tbody></table></div>
    <div class="cols"><div class="box"><h3>Your belt</h3><p>You carry up to <b>${BELT}</b> of each kind. Belts can roll <i>+1 or +2 to maximum Healing (or Mana) Potions</i> to carry more.</p></div>
    <div class="box"><h3>Bigger bottles</h3><p>Mira sells bigger bottles once you reach their level. After you buy one, that size is yours: every potion you find or are given from then on is that size too.</p></div></div>`,
  );
}

// ---- 6. materials, the forge and salvage
{
  const MI = {
    scrap:
      '<svg viewBox="0 0 48 48"><path d="M8 32 L20 26 L30 30 L18 36Z" fill="#8a847a" stroke="#222"/><path d="M8 32 L18 36 L18 41 L8 37Z" fill="#5a554e" stroke="#222"/><path d="M18 36 L30 30 L30 35 L18 41Z" fill="#6e6860" stroke="#222"/><path d="M22 20 L34 15 L42 19 L30 24Z" fill="#9a948a" stroke="#222"/></svg>',
    gstone:
      '<svg viewBox="0 0 48 48"><path d="M24 4 L38 18 L24 44 L10 18Z" fill="#c8901a" stroke="#3a2600" stroke-width="1.5"/><path d="M24 4 L30 18 L24 44 L18 18Z" fill="#f2c84a"/><path d="M10 18 H38" stroke="#7a5208" stroke-width="1.5"/></svg>',
  };
  const mats = Object.entries(MATS)
    .map(
      ([k, m]) =>
        `<article class="stone" style="--sc:${m.col}"><div class="si">${MI[k] || ''}</div><div><h3>${
          m.name
        }</h3><p>${esc(m.desc)}</p></div></article>`,
    )
    .join('');
  const chance = FORGE.chance
    .map((c, index) => `<td><small>+${index} → +${index + 1}</small><b>${c}%</b></td>`)
    .join('');
  sec(
    'forge',
    'Forge',
    'Materials, the forge and salvage',
    'Oswin the Smith, in town, does three things with your gear. Materials don’t take bag space: they’re counted under your bag.',
    `<div class="sgrid two">${mats}</div>
    <div class="cols">
      <div class="box"><h3>Forge</h3><p>Raises an item one step, up to <b>+${
        FORGE.max
      }</b>. Each step makes weapons deal <b>${Math.round(
      FORGE.dmg * 100,
    )}%</b> more damage, armour and shields give <b>${Math.round(
      FORGE.armor * 100,
    )}%</b> more armour, and necklaces’ affixes grow <b>${Math.round(FORGE.aff * 100)}%</b>.</p>
        <p>It costs gold and Iron Scrap (Uniques and Legendaries need Golden Stones too), and can fail: a failed try drops the item back one step.</p></div>
      <div class="box"><h3>Reroll</h3><p>Gives every affix a new number within its range; the affixes themselves stay. It can go up or down, and costs more the better the item already is. To change <i>which</i> affixes an item has, use crafting stones.</p></div>
      <div class="box"><h3>Salvage</h3><p>Breaks gear down into Iron Scrap: more for higher rarity, level and forge steps. Uniques have a 1 in 3 chance of a Golden Stone; Legendaries always give one, sometimes two.</p></div>
    </div>
    <h3 class="sub">Chance of each forge step</h3><div class="tscroll"><table class="fc"><tr>${chance}</tr></table></div>`,
  );
}

// ---- 7. Legendaries and sets
{
  const bossName = id => ENEMY[id]?.name || id;
  const fixed = L =>
    Object.entries(L.fixed || {})
      .map(
        ([k, r]) =>
          `<span class="chip${AFFIXES[k].el ? ' el-' + AFFIXES[k].el : ''}">${esc(
            AFFIXES[k].label(r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`),
          )}</span>`,
      )
      .join('');
  const cards = Object.entries(LEGENDARIES)
    .map(([id, L]) => {
      const b = L.bases ? L.bases[L.bases.length - 1] : L.base;
      const icon = itemIconUrl(b, L.minLevel || 13, 3, BASES[b].cls || 'archer', { ...L, leg: id });
      let who;
      if (L.bases) {
        who = 'Both classes';
      } else if (BASES[L.base].cls === 'archer') {
        who = 'Archers';
      } else if (BASES[L.base].cls === 'warrior') {
        who = 'Warriors';
      } else {
        who = 'Both classes';
      }
      return `<article class="leg"><div class="gi">${img(icon)}</div><div class="gb">
      <h3>${esc(L.name)}</h3><p class="who">${esc(typeName(L.base.replace(/^a_/, '')))} · ${who}${
        L.boss ? ` · only from ${esc(bossName(L.boss))}` : ''
      }</p>
      <p class="fx">${esc(L.desc)}</p><div class="can">${fixed(
        L,
      )}<span class="chip more">+ 2 random affixes</span></div></div></article>`;
    })
    .join('');
  const sets = Object.values(SETS)
    .map(
      set => `<div class="box set" style="--sc:${set.color}"><h3>${esc(set.name)}</h3>
    <p class="who">${set.cls === 'archer' ? 'Archers' : 'Warriors'} · ${RARITY[set.rarity ?? 2].name}
    · ${Object.keys(set.pieces).length} pieces${set.minLevel ? ' · Level ' + set.minLevel + '+' : ''}</p>
    <p>${Object.values(set.pieces).map(esc).join(' · ')}</p><ul>${Object.entries(set.text)
        .map(([n, t]) => `<li><b>${n} pieces:</b> ${esc(t)}</li>`)
        .join('')}</ul></div>`,
    )
    .join('');
  const ub = Object.entries(UNIQUE_BONUS)
    .map(([suf, k]) => `<tr><td><i>…${esc(suf)}</i></td><td>${esc(AFFIXES[k].label('#'))}</td></tr>`)
    .join('');
  sec(
    'legendary',
    'Legendaries',
    'Legendaries, Uniques and sets',
    'A <b class="r3">Legendary</b> is always the same hand-made item: its name, its special effect and its two own bonuses never change, and it rolls two random affixes besides. Some only drop from one boss.',
    `<div class="ggrid">${cards}</div>
    <div class="cols"><div class="box"><h3 class="r2">Unique name bonuses</h3><p>A Unique’s name says which bonus it always carries, on top of its random affixes (if its type can roll that affix).</p><table class="ub">${ub}</table></div>
    ${sets}<div class="box"><h3>Set pieces</h3>
      <p>Runebound pieces enter the Archer’s regular Legendary pool at item level 15.
      They have two fixed bonuses and two random affixes. Find their models and stats in <a href="#gear">Gear</a>.</p>
      <p>Each matching Unique set has a ${Math.round(SET_CHANCE * 100)}% chance on a Unique of its type for its class.
      Set bonuses stack as you equip more pieces.</p></div></div>`,
  );
}

// ---- 7b. the bestiary. Read from the creature list
// (shared/sim/common.js) and the map's spawns (shared/maps/town.json, shared/maps/dungeons.json), so a creature moved
// in the map editor moves here too. Pictures: public/img/bestiary/<kind>.webp, each drawn by the game itself (its
// model, tint and idle pose)
{
  // places on the main map that aren't regions (docs/design/world.md): a spawn inside one is named by it, else by the
  // nearest region
  const LANDMARKS = [
    ['The old battlefield', 118, 10, 15],
    ['The burned hamlet', 83, 34, 13],
    ['The old graveyard', 137, -86, 13],
    ['The ruined shrine', 116, -86, 9],
    ['The ruined watchtower', 135, -62, 12],
  ];
  const place = (x, z) => {
    const landmark = LANDMARKS.find(([, lx, lz, r]) => Math.hypot(x - lx, z - lz) < r);
    if (landmark) return landmark[0];
    let best = null;
    let nearestDistance = 2.6;
    for (const region of REGIONS) {
      const d = Math.hypot(x - region.x, z - region.z) / region.r;
      if (d < nearestDistance) {
        nearestDistance = d;
        best = region;
      }
    }
    return best ? best.name : 'The Wilds';
  };
  // kind -> {place: count}; kind -> [[dungeon, where]]
  const wild = {};
  const deep = {};
  for (const enemySpawn of ENEMY_SPAWNS) {
    if (!ENEMY[enemySpawn.kind]) continue;
    const n = place(enemySpawn.x, enemySpawn.z);
    (wild[enemySpawn.kind] ||= {})[n] = (wild[enemySpawn.kind][n] || 0) + 1;
  }
  for (const dungeon of Object.values(DUNGEONS)) {
    const kinds = new Set();
    JSON.stringify(dungeon, (k, v) => {
      if (k === 'kind' && typeof v === 'string' && ENEMY[v]) kinds.add(v);
      return v;
    });
    for (const kind of kinds) {
      const M = dungeon.minis?.find(m => m.kind === kind);
      (deep[kind] ||= []).push([
        dungeon.name,
        dungeon.boss?.kind === kind
          ? 'its boss, at the very end'
          : M
          ? `guards ${M.place ? 'the ' + M.place.replace(/^the /i, '') : 'a Frost Rune'}`
          : '',
        dungeon.minLevel,
      ]);
    }
  }
  const order = Object.keys(ENEMY).filter(key => (wild[key] || deep[key]) && !ENEMY[key].stone && !ENEMY[key].still);
  const tags = d =>
    [
      d.boss
        ? '<span class="chip boss">Boss</span>'
        : d.mini
        ? '<span class="chip boss">Guardian</span>'
        : d.elite
        ? '<span class="chip elite">Elite</span>'
        : '',
      d.ranged ? `<span class="chip">${d.arrow ? 'Shoots arrows' : 'Throws from range'}</span>` : '',
      d.pack ? '<span class="chip">Comes in packs</span>' : '',
      d.frost ? '<span class="chip el-frost">Frost in its blows</span>' : '',
      d.fire ? '<span class="chip el-fire">Fire in its blows</span>' : '',
      ...Object.entries(d.resist || {}).map(
        ([el, v]) => `<span class="chip el-${el}">Resists ${EL[el] || el} ${v}%</span>`,
      ),
    ]
      .filter(Boolean)
      .join('');
  const card = k => {
    const enemy = ENEMY[k];
    const W = Object.entries(wild[k] || {})
      .sort((a, b) => b[1] - a[1])
      .map(([n]) => n);
    const G = deep[k] || [];
    const where = [
      ...G.map(
        ([n, w, level]) =>
          `<li><b>${esc(n)}</b>${w ? `: ${esc(w)}` : ''}${level > 1 ? ` <small>(level ${level}+)</small>` : ''}</li>`,
      ),
      ...(W.length
        ? [
            `<li>${W.slice(0, 5)
              .map((n, index) => (index ? esc(n) : `<b>${esc(n)}</b>`))
              .join(', ')}${W.length > 5 ? ` and ${W.length - 5} more place${W.length > 6 ? 's' : ''}` : ''}</li>`,
          ]
        : []),
    ].join('');
    return `<article class="gear beast" id="e-${k}"><div class="gi">${img(
      `/img/bestiary/${k}.webp`,
    )}</div><div class="gb">
      <h3>${esc(enemy.name)}</h3><div class="can">${tags(enemy)}</div>${(ENEMY_SKILL[k] || [])
      .map(K => `<p class="esk"><b>${esc(K.n)}</b>: ${esc(K.txt)}</p>`)
      .join('')}<p class="who">Where to find it</p><ul class="where">${where}</ul></div></article>`;
  };
  const grp = (title, ks) =>
    ks.length ? `<h3 class="sub">${title}</h3><div class="ggrid">${ks.map(card).join('')}</div>` : '';
  const dgOnly = k => !wild[k] && deep[k];
  const inDg = n => k => dgOnly(k) && deep[k][0][0] === n;
  sec(
    'bestiary',
    'Enemies',
    'Enemies and where to find them',
    'Out in the wilds creatures leave you alone until you strike one; then its pack joins in. They grow to your level, so anywhere is worth a fight. In the dungeons they attack on sight. The first place named is where you find most of them. Each has a skill of its own: a red shape on the ground warns you first, so step or roll out of it. A stun or a freeze lasts a second or so, and you can drink a potion through it.',
    grp(
      'The wilds',
      order.filter(k => wild[k]),
    ) +
      Object.values(DUNGEONS)
        .map(dungeon =>
          grp(
            esc(dungeon.name) +
              ` <small>· its door ${
                dungeon.mouth ? 'in ' + esc(place(dungeon.mouth.x, dungeon.mouth.z)) : 'in the wilds'
              }${dungeon.minLevel > 1 ? ` · level ${dungeon.minLevel}+` : ''}</small>`,
            order.filter(inDg(dungeon.name)),
          ),
        )
        .join(''),
  );
}

// ---- 8. tips: loot filter, bag, quest items
sec(
  'tips',
  'Tips',
  'Stash, bag and loot',
  '',
  `<div class="cols">
    <div class="box"><h3>Loot filter</h3><p>In the Help panel (<b>H</b>), choose <b>Loot: All / Hide Normal / Unique+</b> to hide lesser gear on the ground. Gold, potions, materials, stones and quest items always show. Hold <b>Alt</b> to see everything.</p></div>
    <div class="box"><h3>Your house and stash</h3><p>Your house is by the market square: the door with the gold house on the map. Nobody else can come in. The iron-bound chest inside is your stash. It holds ${STASH_SIZE} items a tab and is shared by every character on your account, so you can pass gear between them (a guest character has its own).
      Your first tab is free; more cost ${STASH_TAB_COST.slice(1)
        .map(c => c.toLocaleString('en-US'))
        .join(
          ', ',
        )} gold, up to ${STASH_TABS}. Drag items across or right-click to send them. Potions stay on your belt.</p></div>
    <div class="box"><h3>Your bag</h3><p>Open it with <b>I</b>. Hover an item to read it, click it for its options, right-click to wear it (or, at a shop, to sell it). Drag an item out onto the ground to drop it.</p></div>
    <div class="box"><h3>Quest items</h3><p>Things a quest asks you to collect, like a Frost Rune. Only you can see and pick up yours, and only while the quest still needs them.</p></div>
  </div>`,
);

$('#guide').innerHTML =
  `<div class="hero"><h1>Item Guide</h1><p>Everything you can find in Ravenhold and what it does. This page reads the game’s own rules, so it is always up to date.</p></div>` +
  S.map(s => s[2]).join('');
$('#toc').innerHTML = S.map(([id, n]) => `<a href="#${id}">${n}</a>`).join('');
startGearGuide($('#gear'));

// the affix finder
$('#afind').addEventListener('input', event => {
  const q = event.target.value.trim().toLowerCase();
  for (const element of document.querySelectorAll('table.aff:not(.pt) tbody')) {
    let any = false;
    for (const tr of element.querySelectorAll('tr[data-q]')) {
      const show = !q || tr.dataset.q.includes(q);
      tr.hidden = !show;
      any ||= show;
    }
    element.hidden = !any;
  }
});

// the menu marks the section you're reading
const links = [...document.querySelectorAll('#toc a')];

const io = new IntersectionObserver(
  es => {
    for (const e of es) {
      if (e.isIntersecting) {
        for (const link of links) {
          link.classList.toggle('on', link.hash === '#' + e.target.id);
        }
      }
    }
  },
  { rootMargin: '-30% 0px -65% 0px' },
);

document.querySelectorAll('main section').forEach(element => io.observe(element));
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
