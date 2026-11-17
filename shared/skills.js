// Classes, active skill trees, passive tree, and derived character stats.
import { SLOTS, forged, SETS, setCounts, RES_CAP } from './items.js';

export const CLASSES = {
  warrior: { name: 'Warrior', life: 120, lifeLvl: 14, mana: 60, manaLvl: 5, armor: 6, attr: { str: [15, 1.5], dex: [8, 0.5], int: [5, 0.3] }, desc: 'Two-handed swords and hammers, or a sword and shield. Close-quarters brawler.' },
  archer: { name: 'Archer', life: 90, lifeLvl: 10, mana: 80, manaLvl: 7, armor: 3, attr: { str: [8, 0.5], dex: [15, 1.5], int: [10, 1] }, desc: 'Bows and crossbows. Strikes from range, kites and evades.' },
};
// Attributes (14 Nov 2026): Strength, Dexterity, Intelligence. Each class starts with some and gains more every level
// (CLASSES.attr: [at level 1, per level]); gear and the passive tree add more. Each has a main use and a smaller one,
// so none is wasted on either class. Per point:
export const ATTR = {
  // (rebalanced 14 Nov 2026: a level-42 archer was far too strong; growth per level and the effects per point both lowered)
  str: { name: 'Strength', armorPct: 0.4, meleeDmg: 0.2, desc: '+0.4% Armour; +0.2% damage with melee weapons' },
  dex: { name: 'Dexterity', rangedDmg: 0.2, asPct: 0.04, crit: 0.02, desc: '+0.2% damage with bows and crossbows; +0.04% Attack Speed and +0.02% Critical Chance' },
  int: { name: 'Intelligence', elDmg: 0.25, mana: 1, manaRegen: 0.02, desc: '+0.25% Fire, Lightning, Poison and Frost damage; +1 maximum Mana and +0.02 Mana per second' },
};

// kind: single (needs enemy target), selfAoe (around caster), groundAoe (at location), leap (jump to location),
//       buff (self), multishot (cone of arrows at target dir), barrage (many arrows at one target)
export const ACTIVE = {
  // warrior
  heavy: { cls: 'warrior', name: 'Heavy Strike', kind: 'single', req: 1, mana: 6, cd: 0, mult: 1.6, per: 0.15, desc: 'A crushing blow against one enemy.', tier: 0, col: 0 },
  cleave: { cls: 'warrior', name: 'Cleave', kind: 'selfAoe', req: 1, mana: 8, cd: 0, mult: 1.1, per: 0.1, radius: 3, arc: true, desc: 'Sweep your weapon through all enemies in front of you.', tier: 0, col: 1 },
  slam: { cls: 'warrior', name: 'Ground Slam', kind: 'selfAoe', req: 3, mana: 14, cd: 4, mult: 1.4, per: 0.12, radius: 4.2, desc: 'Smash the ground, hitting every enemy around you.', tier: 1, col: 1 },
  leap: { cls: 'warrior', name: 'Leap Slam', kind: 'leap', req: 6, mana: 16, cd: 5, mult: 1.2, per: 0.1, radius: 3, range: 9, desc: 'Leap to a location and slam down, hitting enemies where you land.', tier: 2, col: 0 },
  warcry: { cls: 'warrior', name: 'War Cry', kind: 'buff', req: 10, mana: 20, cd: 15, dur: 6, buff: { dmgPct: 20, armor: 30 }, per: 0.1, desc: 'Roar to gain increased damage and armour for a few seconds.', tier: 3, col: 1 },
  whirl: { cls: 'warrior', name: 'Whirlwind', kind: 'selfAoe', req: 15, mana: 25, cd: 2, mult: 0.75, per: 0.07, radius: 3.6, hits: 3, desc: 'Spin with your weapon, hitting all nearby enemies three times.', tier: 4, col: 0 },
  // archer: Power Shot for everyone; the rest are unlocked by picking them in the skill tree (PATHS below).
  // `el` is the element, `imbue` what every hit of the skill does (see Sim.imbue), `path` the level it's picked at.
  power: { cls: 'archer', name: 'Power Shot', kind: 'single', req: 1, mana: 6, cd: 0, mult: 1.7, per: 0.15, desc: 'A heavy, slow arrow that hits one enemy hard.', tier: 0, col: 0 },
  // level 2: the archer's main attacks, so no cooldown (14 Nov 2026): fired at attack speed like a basic attack, paid for in mana
  // (their damage was lowered the same day and put back: a strong character's damage came from its Legendary bow, not these)
  explode: { cls: 'archer', el: 'fire', path: 2, name: 'Explosive Arrow', kind: 'groundAoe', mana: 12, cd: 0, mult: 1.3, per: 0.12, radius: 3, range: 12, imbue: { ign: 100 }, desc: 'An arrow that bursts into flame where it lands, setting everything caught alight.' },
  larrow: { cls: 'archer', el: 'lightning', path: 2, name: 'Lightning Arrow', kind: 'fork', mana: 10, cd: 0, mult: 1.0, per: 0.1, forks: 3, share: 0.7, reach: 5, desc: 'Strikes one enemy and forks into up to three more nearby.' },
  venom: { cls: 'archer', el: 'poison', path: 2, name: 'Venom Shot', kind: 'single', mana: 8, cd: 0, mult: 1.2, per: 0.12, imbue: { psn: 2 }, desc: 'A barbed arrow that leaves two stacks of poison.' },
  iceshot: { cls: 'archer', el: 'frost', path: 2, name: 'Ice Shot', kind: 'cone', mana: 11, cd: 0, mult: 1.35, per: 0.123, share: 0.7, reach: 6, imbue: { chill: 100, frz: 15 }, desc: 'Shatters on impact; shards fly on behind the target. Everything hit is chilled.' },
  // level 5 (Multishot, Rain of Arrows and Barrage, reworked)
  incend: { cls: 'archer', el: 'fire', path: 5, name: 'Incendiary Shot', kind: 'pierce', mana: 14, cd: 4, mult: 1.5, per: 0.125, len: 12, width: 0.9, imbue: { ign: 100 }, desc: 'A burning arrow that pierces through every enemy in a line and ignites them.' },
  multi: { cls: 'archer', el: 'lightning', path: 5, name: 'Forked Volley', kind: 'multishot', mana: 10, cd: 0, mult: 0.85, per: 0.073, arrows: 5, spread: 0.7, imbue: { chain: 35 }, desc: 'A fan of five charged arrows; each may arc on to another enemy.' },
  rain: { cls: 'archer', el: 'poison', path: 5, name: 'Toxic Rain', kind: 'groundAoe', mana: 16, cd: 6, mult: 0.6, per: 0.06, radius: 4.5, range: 13, hits: 3, imbue: { psn: 1 }, desc: 'Three waves of tainted arrows fall over an area, poisoning on every wave.' },
  barrage: { cls: 'archer', el: 'frost', path: 5, name: 'Hail Barrage', kind: 'barrage', mana: 14, cd: 3, mult: 0.45, per: 0.04, arrows: 6, imbue: { chill: 40, frz: 12 }, desc: 'Six rapid frost arrows at one target, chilling it until it freezes.' },
  // level 8: ground skills
  vault: { cls: 'archer', el: 'fire', path: 8, name: 'Flame Vault', kind: 'vault', mana: 16, cd: 7, mult: 0.3, per: 0.03, range: 8, zone: { k: 'fire', r: 2.8, dur: 4, tick: 0.5 }, imbue: { ign: 100 }, desc: 'Leap up to 8 m and leave a patch of fire where you stood. Whoever follows you burns.' },
  rod: { cls: 'archer', el: 'lightning', path: 8, name: 'Storm Rod', kind: 'zone', mana: 20, cd: 10, mult: 0.75, per: 0.063, range: 12, zone: { k: 'rod', r: 6, dur: 6, tick: 0.8 }, imbue: { chain: 30 }, desc: 'Plants a charged arrow that strikes the nearest enemy every 0.8 s for 6 s. One rod at a time.' },
  gas: { cls: 'archer', el: 'poison', path: 8, name: 'Gas Arrow', kind: 'zone', mana: 14, cd: 6, mult: 0.4, per: 0.04, range: 12, zone: { k: 'gas', r: 3.5, dur: 5, tick: 1 }, desc: 'A toxic cloud for 5 s that poisons everything inside each second. Fire makes it explode.' },
  trap: { cls: 'archer', el: 'frost', path: 8, name: 'Frost Trap', kind: 'zone', mana: 14, cd: 10, mult: 0.8, per: 0.066, range: 10, rPer: 0.35, zone: { k: 'trap', r: 3.5, trigger: 2.2, arm: 0.3, dur: 20, tick: 0.1, freeze: 2.5 }, imbue: { chill: 100 }, desc: 'Sets a trap on the ground. The first enemy to step near it springs it, freezing everything within 3.5 m for 2.5 s. Each rank widens the blast. Two traps at a time.' },
  // level 11: buffs (Focus, reworked)
  kindle: { cls: 'archer', el: 'fire', path: 11, name: 'Kindle', kind: 'buff', mana: 18, cd: 15, dur: 6, buff: { dmgPct: 30 }, per: 0.1, imbue: { ign: 50 }, desc: 'For 6 s, more damage, and your arrows often set enemies alight.' },
  mark: { cls: 'archer', el: 'lightning', path: 11, name: 'Conductive Mark', kind: 'single', mana: 12, cd: 8, mult: 0.8, per: 0.08, imbue: { mark: 8 }, desc: 'Marks an enemy for 8 s: it takes 25% more damage from everyone, and every hit on it may arc to its neighbours.' },
  leech: { cls: 'archer', el: 'poison', path: 11, name: 'Leeching Venom', kind: 'buff', mana: 18, cd: 15, dur: 8, buff: { regen: 4 }, per: 0.1, leech: 0.4, imbue: { psn: 1, psnChance: 50 }, desc: 'For 8 s, half your arrows poison, and 40% of the poison damage you deal heals you.' },
  ward: { cls: 'archer', el: 'frost', path: 11, name: 'Frost Ward', kind: 'buff', mana: 18, cd: 15, dur: 6, buff: { armor: 40 }, per: 0.1, ward: true, desc: 'For 6 s, a coat of ice: more armour, and anyone who strikes you is chilled.' },
  // level 15
  meteor: { cls: 'archer', el: 'fire', path: 15, name: 'Meteor Arrow', kind: 'groundAoe', mana: 24, cd: 12, mult: 0.95, per: 0.064, radius: 3.5, range: 14, delay: 0.7, big: true, imbue: { ign: 100 }, after: { k: 'fire', r: 3, dur: 4, tick: 0.5, mult: 0.15 }, desc: 'A great burning arrow that crashes down after a moment and leaves the ground on fire.' },
  orb: { cls: 'archer', el: 'lightning', path: 15, name: 'Ball Lightning', kind: 'orb', mana: 20, cd: 6, mult: 0.55, per: 0.055, range: 14, zone: { k: 'orb', r: 3, dur: 2.6, tick: 0.25, speed: 5.5, zaps: 2 }, desc: 'Sends a slow ball of lightning drifting forward; it zaps up to two enemies near it four times a second.' },
  contagion: { cls: 'archer', el: 'poison', path: 15, name: 'Contagion Shot', kind: 'single', mana: 16, cd: 6, mult: 1.3, per: 0.13, imbue: { psn: 2, infect: 6 }, desc: 'Infects the target for 6 s: if it dies, all its poison spreads to every enemy within 5 m.' },
  nova: { cls: 'archer', el: 'frost', path: 15, name: 'Frost Nova', kind: 'selfAoe', mana: 20, cd: 12, mult: 1.0, per: 0.085, radius: 4.5, imbue: { freeze: 1.6, chill: 100 }, desc: 'A burst of ice around you that freezes every enemy within 4.5 m for 1.6 s. Your way out of a crowd.' },
  // level 20: needs three earlier picks of the same element
  phoenix: { cls: 'archer', el: 'fire', path: 20, name: 'Phoenix Arrow', kind: 'pierce', mana: 30, cd: 12, mult: 3.8, per: 0.253, len: 18, width: 1.4, big: true, imbue: { ign: 100, pyre: 4 }, desc: 'A huge flaming arrow that pierces an 18 m line. Enemies it ignites explode when they die.' },
  storm: { cls: 'archer', el: 'lightning', path: 20, name: 'Stormcaller', kind: 'buff', mana: 30, cd: 20, dur: 8, buff: { asPct: 20 }, per: 0.08, imbue: { strike: 0.6 }, desc: 'For 8 s, shoot faster, and every arrow calls down lightning on its target.' },
  bloom: { cls: 'archer', el: 'poison', path: 20, name: 'Toxic Bloom', kind: 'single', mana: 26, cd: 10, mult: 0.9, per: 0.09, bloom: true, desc: 'Bursts all the poison on the target at once, ×1.5, half of it to enemies nearby. Everyone hit deals 20% less damage for 5 s.' },
  blizzard: { cls: 'archer', el: 'frost', path: 20, name: 'Blizzard', kind: 'zone', mana: 30, cd: 20, mult: 0.18, per: 0.015, range: 13, zone: { k: 'blizzard', r: 5, dur: 5, tick: 0.5, freezeAfter: 3, freeze: 1.8 }, imbue: { chill: 100, slow: 0.35 }, desc: 'A 5 s blizzard of ice arrows. Enemies who stay in it for 3 s freeze for 1.8 s.' },
};
const EL_ORDER = ['fire', 'lightning', 'poison', 'frost'];
for (const A of Object.values(ACTIVE)) if (A.path) { A.req = A.path; A.tier = [2, 5, 8, 11, 15, 20].indexOf(A.path) + 1; A.col = EL_ORDER.indexOf(A.el); }
// archer skills go to rank 5, not 10, so each rank is worth 9/4 of a warrior rank (rank 5 = the old rank 10)
for (const A of Object.values(ACTIVE)) if (A.cls === 'archer') { A.maxRank = 5; A.per = +(A.per * 9 / 4).toFixed(4); }
// skills cost more mana than the numbers above (set when mana regenerated faster); costs are whole numbers
export const MANA_COST = 1.35;
for (const A of Object.values(ACTIVE)) A.mana = Math.round(A.mana * MANA_COST);
// how a skill is aimed, shared by the client (what it sends) and the server (what it expects):
// at a spot on the ground, at yourself, or at an enemy (everything else)
export const GROUND_KINDS = ['groundAoe', 'leap', 'zone', 'vault'], SELF_KINDS = ['selfAoe', 'buff'];
export const aimOf = s => GROUND_KINDS.includes(ACTIVE[s]?.kind) ? 'ground' : SELF_KINDS.includes(ACTIVE[s]?.kind) ? 'self' : 'enemy';
export const MAX_RANK = 10;
export const maxRank = s => ACTIVE[s]?.maxRank || MAX_RANK;
// a skill's area at a rank: its blast or ground radius, plus rPer metres for each rank above the first
export const skillRadius = (s, rank) => { const A = ACTIVE[s], base = A?.zone?.r ?? A?.radius; return base == null ? null : +(base + (A.rPer || 0) * (Math.max(1, rank) - 1)).toFixed(2); };
// a rank needs the skill's level requirement + (rank - 1)
export const rankReq = (s, rank) => ACTIVE[s].req + (rank - 1);
// every skill hits 15% harder than its table says (13 Nov 2026); everything that deals skill damage goes through here
export const SKILL_DMG = 1.15;
export const skillMult = (s, rank) => ACTIVE[s].mult ? (ACTIVE[s].mult + ACTIVE[s].per * (rank - 1)) * SKILL_DMG : 0;

// ---------------------------------------------------------------- passive tree
// Reworked 14 Nov 2026 (the old one was six straight lines of 7 nodes). You start at the centre; six branches radiate
// out. Each has a spine of small nodes, three clusters hanging off it (each round a notable), and a keystone at the tip
// with a big trade-off. Attribute nodes (+5 to the branch's attribute: Strength for Might and Fortitude, Dexterity for
// Agility and Precision, Intelligence for Fortune and Arcana) sit beyond each cluster and across the spine from it. Bridges join neighbouring branches at the third and fourth rings. One point a level; a node
// needs a neighbour you already have (canAllocate). Positions are in tree units (the drawing is src/ui/game-ui.js).
export const BRANCHES = [
  { key: 'might', name: 'Might', col: '#d0453a', glyph: 'swords', attr: 'str', small: { dmgPct: 3 },
    notes: [{ name: 'Brutality', dmgPct: 12, flatDmg: 2 }, { name: 'Bloodletter', dmgPct: 8, lifeOnHit: 2 }, { name: 'Executioner', critMulti: 20, dmgPct: 6 }],
    key_: { name: "Berserker's Oath", desc: 'Fight with abandon: far more damage and faster swings, but your armour counts for less.', dmgPct: 30, asPct: 10, armorPct: -25 } },
  { key: 'fort', name: 'Fortitude', col: '#d39a3a', glyph: 'heart', attr: 'str', small: { life: 10 },
    notes: [{ name: 'Iron Hide', life: 40, armor: 20 }, { name: 'Second Wind', regen: 3, life: 25 }, { name: 'Bulwark', armor: 35, str: 8 }],
    key_: { name: 'Unbreakable', desc: 'A wall of a body: more life and armour, but you move a little slower.', lifePct: 15, armorPct: 25, msPct: -8 } },
  { key: 'agi', name: 'Agility', col: '#6fb04a', glyph: 'boot', attr: 'dex', small: { asPct: 1.5 },
    notes: [{ name: 'Fleetfoot', msPct: 8, asPct: 5 }, { name: 'Quickdraw', asPct: 8, dex: 6 }, { name: 'Wind Dancer', stRegen: 4, stamina: 30, msPct: 5 }],
    key_: { name: 'Blur', desc: 'Faster than anything on the field, at the cost of a thinner skin.', asPct: 15, msPct: 12, lifePct: -10 } },
  { key: 'prec', name: 'Precision', col: '#4a8ad8', glyph: 'star', attr: 'dex', small: { crit: 1.2 },
    notes: [{ name: 'Deadeye', crit: 5, critMulti: 25 }, { name: 'Weak Spot', critMulti: 35 }, { name: 'Hawk Eye', crit: 4, dex: 6 }],
    key_: { name: "Assassin's Mark", desc: 'Everything rides on the critical hit: far more of them, and far harder, but ordinary hits are weaker.', crit: 10, critMulti: 50, dmgPct: -10 } },
  { key: 'fortune', name: 'Fortune', col: '#a8c040', glyph: 'gem', attr: 'int', small: { mf: 4, gf: 6 },
    notes: [{ name: 'Treasure Hunter', mf: 15, gf: 25 }, { name: 'Golden Touch', gf: 40 }, { name: 'Lucky Find', mf: 20 }],
    key_: { name: "Fate's Favour", desc: 'The world turns your way: rarer loot, more gold, and the odd lucky strike.', mf: 30, gf: 40, crit: 3 } },
  { key: 'arcana', name: 'Arcana', col: '#9a5ad0', glyph: 'drop', attr: 'int', small: { mana: 8, manaRegen: 0.3 },
    notes: [{ name: 'Wellspring', mana: 35, manaRegen: 1.5 }, { name: 'Elemental Focus', fireDmg: 6, lightDmg: 6, psnDmg: 6, frostDmg: 6 }, { name: 'Lingering Spells', statusDur: 15, int: 6 }],
    key_: { name: 'Archmage', desc: 'Mind over matter: much stronger elements and a deep well of mana.', int: 20, fireDmg: 15, lightDmg: 15, psnDmg: 15, frostDmg: 15, mana: 50 } },
];
const statsOf = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'name' && k !== 'desc'));
const scaleStats = (o, k) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, Math.round(v * k * 10) / 10]));
export const PASSIVES = { root: { x: 0, y: 0, name: 'Origin', stats: {}, links: [], kind: 'root' } };
{
  const D = Math.PI / 180, link = (a, b) => { PASSIVES[a].links.push(b); PASSIVES[b].links.push(a); };
  const put = (id, r, ang, o) => { PASSIVES[id] = { x: Math.round(Math.cos(ang * D) * r), y: Math.round(Math.sin(ang * D) * r), links: [], ...o }; return id; };
  BRANCHES.forEach((B, k) => {
    const A = k * 60 - 90, S = { ...B.small };   // this branch's angle (Might at the top), and its small node
    // the spine: four small nodes out from the centre, the third one stronger, then the keystone at the tip
    const spine = [190, 265, 345, 430].map((r, i) => put(`${B.key}${i + 1}`, r, A, { name: i === 2 ? `Greater ${B.name}` : B.name, stats: i === 2 ? scaleStats(S, 2) : S, branch: k, kind: 'small' }));
    link('root', spine[0]); for (let i = 1; i < 4; i++) link(spine[i - 1], spine[i]);
    const ks = put(`${B.key}K`, 520, A, { name: B.key_.name, desc: B.key_.desc, stats: statsOf(B.key_), branch: k, kind: 'keystone' }); link(spine[3], ks);
    // three clusters: off the 2nd, 3rd and 4th spine nodes, on alternating sides; a short path of smalls to a notable, and one beyond it
    B.notes.forEach((N, j) => {
      // the same side for every branch at a ring, so neighbours' clusters never meet in the gap between them
      const from = spine[j + 1], side = j % 2 ? -1 : 1, r0 = [265, 345, 430][j], da = side * [13, 10, 8][j];
      const c1 = put(`${B.key}c${j}a`, r0 + 12, A + da, { name: B.name, stats: S, branch: k, kind: 'small' });
      const c2 = put(`${B.key}c${j}b`, r0 + 44, A + da * 1.5, { name: B.name, stats: S, branch: k, kind: 'small' });
      const n = put(`${B.key}n${j}`, r0 + 68, A + da * 2.1, { name: N.name, stats: statsOf(N), branch: k, kind: 'notable' });
      const c3 = put(`${B.key}c${j}c`, r0 + 104, A + da * 1.7, { name: B.name, stats: S, branch: k, kind: 'small' });
      link(from, c1); link(c1, c2); link(c2, n); link(n, c3);
      // +5 to the branch's attribute: one beyond the cluster, one across the spine from it
      const AT = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' }[B.attr], a1 = put(`${B.key}a${j}`, r0 + 140, A + da * 1.3, { name: AT, stats: { [B.attr]: 5 }, branch: k, kind: 'attr' });
      const a2 = put(`${B.key}s${j}`, r0 + 24, A - da * 0.8, { name: AT, stats: { [B.attr]: 5 }, branch: k, kind: 'attr' });
      link(c3, a1); link(from, a2);
    });
  });
  // bridges between neighbours: a mixed node at the 3rd and 4th rings, halfway round, joined to both spines
  BRANCHES.forEach((B, k) => {
    const nb = BRANCHES[(k + 1) % 6], A = k * 60 - 60;
    for (const [r, i] of [[392, 3], [470, 4]]) {
      const id = put(`${B.key}-${nb.key}${i}`, r, A, { name: `${B.name} & ${nb.name}`, stats: { ...scaleStats(B.small, 0.6), ...scaleStats(nb.small, 0.6) }, bridge: true, kind: 'small' });
      link(`${B.key}${i}`, id); link(id, `${nb.key}${i}`);
    }
  });
}
export const TREE_NODES = Object.keys(PASSIVES).length;
export const canAllocate = (have, id) => !have.has(id) && PASSIVES[id] && PASSIVES[id].links.some(l => have.has(l));

export const STAT_LABEL = {
  life: v => `+${v} maximum Life`, mana: v => `+${v} maximum Mana`, armor: v => `+${v} Armour`, dmgPct: v => `+${v}% increased Damage`, flatDmg: v => `Adds +${v} Damage`,
  asPct: v => `+${v}% Attack Speed`, crit: v => `+${v}% Critical Chance`, critMulti: v => `+${v}% Critical Multiplier`, msPct: v => `+${v}% Movement Speed`,
  mf: v => `+${v}% Rarity of Items found`, gf: v => `+${v}% Gold found`, manaRegen: v => `+${v} Mana Regeneration`, regen: v => `+${v} Life Regeneration`,
  stamina: v => `+${v} maximum Stamina`, stRegen: v => `+${v} Stamina Regeneration`, stRegenPct: v => `+${v}% Stamina Regeneration`,
  hpPots: v => `+${v} Healing Potions on the belt`, mpPots: v => `+${v} Mana Potions on the belt`,
  str: v => `+${v} Strength`, dex: v => `+${v} Dexterity`, int: v => `+${v} Intelligence`, allAttr: v => `+${v} to all Attributes`,
  lifePct: v => `+${v}% maximum Life`, armorPct: v => `+${v}% Armour`, statusDur: v => `+${v}% Status duration`,
  fireDmg: v => `+${v}% Fire Damage`, lightDmg: v => `+${v}% Lightning Damage`, psnDmg: v => `+${v}% Poison Damage`, frostDmg: v => `+${v}% Frost Damage`,
  firePen: v => `+${v}% Fire Penetration`, lightPen: v => `+${v}% Lightning Penetration`, psnPen: v => `+${v}% Poison Penetration`, frostPen: v => `+${v}% Frost Penetration`,
  fireSkills: v => `+${v} Fire skills`, lightSkills: v => `+${v} Lightning skills`, psnSkills: v => `+${v} Poison skills`, frostSkills: v => `+${v} Frost skills`,
  ignDur: v => `+${v}% Ignite duration`, chillEff: v => `+${v}% Chill strength`, psnCap: v => `+${v} Poison stacks`, chains: v => `+${v} Lightning arcs`,
  lifeOnHit: v => `+${v} Life per Hit`, block: v => `+${v}% Block`,
};

// ---------------------------------------------------------------- derived stats
// stamina, spent by rolling (Space) so it can't be done all the time; boots, body armour, helmets and necklaces can add to it
const BASES_RANGED = ['bow', 'crossbow'];
export const STAMINA = { max: 100, regen: 12, roll: 40, delay: 0.6 };   // pool, per second, a roll's cost, pause before it refills
export function computeStats(p) {
  const C = CLASSES[p.cls] || CLASSES.warrior, add = {};
  const acc = o => { for (const k in o) if (typeof o[k] === 'number') add[k] = (add[k] || 0) + o[k]; };
  for (const sl of SLOTS) { const it = p.equip?.[sl]; if (it) acc(it.slot === 'amulet' && it.up ? forged(it).mods : it.mods); }   // a forged necklace's bonuses are stronger
  for (const id of p.passives || []) acc(PASSIVES[id]?.stats || {});
  for (const b of p.buffs || []) acc(b.stats);
  // set bonuses: each threshold reached adds its stats (msPct, extraArrows, statusDur)
  const sets = setCounts(p.equip);
  for (const [id, n] of Object.entries(sets)) for (const [need, st] of Object.entries(SETS[id]?.bonus || {})) if (n >= +need) acc(st);
  // Legendaries worn: their special effects (Sim checks S.leg.<id>)
  const leg = {}; for (const sl of SLOTS) { const it = p.equip?.[sl]; if (it?.leg) leg[it.leg] = 1; }
  const w = p.equip?.weapon, sh = p.equip?.offhand;
  // attributes: the class's own (growing with level), plus gear and passives
  const at = k => Math.floor((C.attr?.[k]?.[0] || 0) + (C.attr?.[k]?.[1] || 0) * (p.level - 1) + (add[k] || 0) + (add.allAttr || 0));   // whole points
  const str = at('str'), dex = at('dex'), int = at('int'), isRanged = !!(w && BASES_RANGED.includes(w.base));
  let armor = C.armor + (add.armor || 0);
  for (const sl of ['helmet', 'body', 'gloves', 'boots', 'offhand', 'belt']) { const it = p.equip?.[sl]; if (it?.stats.armor) armor += forged(it).armor ?? (it.stats.armor - (it.mods.armor || 0)); }   // base armour, with its forge level
  armor *= 1 + str * ATTR.str.armorPct / 100;                                                            // Strength
  armor = Math.max(0, armor * (1 + (add.armorPct || 0) / 100));                                           // keystones: ± % armour
  const dmgMul = 1 + ((add.dmgPct || 0) + (isRanged ? dex * ATTR.dex.rangedDmg : str * ATTR.str.meleeDmg)) / 100;   // Dexterity for bows, Strength in melee
  const elInt = int * ATTR.int.elDmg;                                                                     // Intelligence
  const S = {
    maxHp: Math.max(1, Math.round((C.life + C.lifeLvl * (p.level - 1) + (add.life || 0)) * (1 + (add.lifePct || 0) / 100))),
    maxMp: Math.round(C.mana + C.manaLvl * (p.level - 1) + (add.mana || 0) + int * ATTR.int.mana),
    armor: Math.round(armor),
    dmgMin: Math.round(((w ? forged(w).dmgMin : 2) + (add.flatDmg || 0)) * dmgMul),
    dmgMax: Math.round(((w ? forged(w).dmgMax : 4) + (add.flatDmg || 0)) * dmgMul),
    aps: +((w ? w.stats.aps : 1.2) * (1 + ((add.asPct || 0) + dex * ATTR.dex.asPct) / 100)).toFixed(2),
    asBonus: +((add.asPct || 0) + dex * ATTR.dex.asPct).toFixed(1),   // % attack speed from gear, passives and Dexterity (for the character sheet)
    range: w ? w.stats.range : 1.6,
    ranged: !!(w && (w.base === 'bow' || w.base === 'crossbow')),
    weapon: w ? w.base : null, shield: !!sh,
    crit: Math.min(75, +(5 + (add.crit || 0) + dex * ATTR.dex.crit).toFixed(1)), critMulti: 150 + (add.critMulti || 0),
    ms: +(2.85 * (1 + (add.msPct || 0) / 100)).toFixed(2), // base walking pace 2.85 m/s; boots, necklaces and Agility raise it
    regen: +(1 + (add.regen || 0)).toFixed(1), manaRegen: +(1.5 + (add.manaRegen || 0) + int * ATTR.int.manaRegen).toFixed(1), // base 1.5 mana a second (2.8 before 15 Nov 2026: mana came back too fast)
    maxSt: Math.round(STAMINA.max + (add.stamina || 0)), stRegen: +((STAMINA.regen + (add.stRegen || 0)) * (1 + (add.stRegenPct || 0) / 100)).toFixed(1),   // stamina: what rolling spends
    lifeOnHit: add.lifeOnHit || 0, mf: add.mf || 0, gf: add.gf || 0,
    block: sh ? Math.min(60, sh.stats.block || 0) : 0,   // a shield's own block bonus is already in its stats
    // the archer's elements (items: EL_STATS): % more damage, resistance ignored, skill levels; and status tweaks
    elDmg: { fire: +((add.fireDmg || 0) + elInt).toFixed(1), lightning: +((add.lightDmg || 0) + elInt).toFixed(1), poison: +((add.psnDmg || 0) + elInt).toFixed(1), frost: +((add.frostDmg || 0) + elInt).toFixed(1) },
    str, dex, int,
    elPen: { fire: add.firePen || 0, lightning: add.lightPen || 0, poison: add.psnPen || 0, frost: add.frostPen || 0 },
    elSkills: { fire: add.fireSkills || 0, lightning: add.lightSkills || 0, poison: add.psnSkills || 0, frost: add.frostSkills || 0 },
    // resistances (17 Nov 2026): what's taken off elemental damage you take (Sim.damage), capped; resRaw before the cap
    res: { frost: Math.min(RES_CAP, add.frostRes || 0), fire: Math.min(RES_CAP, add.fireRes || 0) }, resRaw: { frost: add.frostRes || 0, fire: add.fireRes || 0 },
    ignDur: add.ignDur || 0, chillEff: add.chillEff || 0, psnCap: add.psnCap || 0, chains: add.chains || 0, statusDur: add.statusDur || 0, extraArrows: add.extraArrows || 0,
    sets, leg,
  };
  return S;
}
// damage reduction from armour vs. an attacker's level
export const armourDR = (armor, atkLvl) => Math.min(0.75, armor / (armor + 50 + 12 * atkLvl));

// ---------------------------------------------------------------- archer skill tree (docs/archer-paths.md)
// At each tree level an archer unlocks one of four element skills (at rank 1, for free); skill points
// then raise its rank like any skill. Two picks in an element give every arrow that element's
// mastery (MASTERY); three unlock its level-20 skill.
export const ELEMENTS = {
  fire: { name: 'Fire', col: '#e8823a' },
  lightning: { name: 'Lightning', col: '#9ab4ff' },
  poison: { name: 'Poison', col: '#a6b04a' },
  frost: { name: 'Frost', col: '#c4d6de' },
};
export const PATH_LEVELS = [2, 5, 8, 11, 15, 20];
export const PATHS = Object.fromEntries(PATH_LEVELS.map(l => [l, Object.fromEntries(Object.entries(ACTIVE).filter(([, A]) => A.path === l).map(([id, A]) => [A.el, id]))]));
// what a mastered element adds to every hit (percent chances)
export const MASTERY = {
  fire: { name: 'Ember Arrows', imbue: { ign: 20 }, desc: 'Every hit has a 20% chance to set the enemy alight.' },
  lightning: { name: 'Static Arrows', imbue: { chain: 20 }, desc: 'Every hit has a 20% chance to arc on to a nearby enemy.' },
  poison: { name: 'Venom Arrows', imbue: { psn: 1, psnChance: 30 }, desc: 'Every hit has a 30% chance to add a stack of poison.' },
  frost: { name: 'Frost Arrows', imbue: { chill: 25, frz: 10 }, desc: 'Every hit has a 25% chance to chill; chilled enemies may freeze.' },
};
export const MASTERY_PICKS = 2, CAPSTONE_PICKS = 3;
// how the statuses work (seconds, shares of damage, caps)
export const TALENT = {
  ignite: { share: 0.6, dur: 4 },
  chain: { share: 0.6, range: 5 },
  poison: { share: 0.4, dur: 4, cap: 6 },
  chill: { slow: 0.25, dur: 2, freezeChance: 10, freeze: 2.5, immune: 4, frozenDmg: 30 },   // freeze: seconds frozen when a chilled enemy freezes (14 Nov 2026: 2.5, was 1.8) // frozenDmg: % more damage a frozen enemy takes
};
const picksOf = (picks, el, below = 99) => PATH_LEVELS.filter(l => l < below && picks[l] === el).length;
export const masteries = p => p.cls !== 'archer' ? [] : EL_ORDER.filter(el => picksOf(p.paths || {}, el) >= MASTERY_PICKS);
// can this archer take `el` at tree level `lvl`? Levels are taken in order; level 20 needs 3 picks of that element
export function canPickPath(p, lvl, el) {
  lvl = +lvl; const picks = p.paths || {};
  if (typeof el !== 'string' || !Object.hasOwn(PATHS[lvl] || {}, el) || p.cls !== 'archer' || p.level < lvl || picks[lvl]) return false;
  if (!PATH_LEVELS.filter(l => l < lvl).every(l => picks[l])) return false;
  return lvl !== 20 || picksOf(picks, el, 20) >= CAPSTONE_PICKS;
}
// resetting the tree: costs gold that grows with level, and is only done in town (Sim.handle 'respec')
export const respecCost = p => 20 * p.level;
export const hasTreePicks = p => Object.keys(p.paths || {}).length > 0;
// tree choices waiting to be made (for the badge)
export const pathsWaiting = p => PATH_LEVELS.filter(l => Object.keys(ELEMENTS).some(el => canPickPath(p, l, el))).length;
