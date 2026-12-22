// npm run balance:story -- --build=archer:fire [--side=all|none] [--out=file.json] — a bot plays Act 1 from a new
// character
// to the end of the story through the real simulation (shared/sim.js), the way a player would:
// - it walks everywhere (and uses the waystones once lit), fights whatever comes at it with its build's skills, drinks
//     potions below 40% life, rolls back from melee (archer), dies and wakes like anyone;
// - it picks up what falls, puts on anything that makes it stronger (a damage x toughness score), sells the rest and
// keeps
//     its potion belt full at the nearest trader, buys an upgrade from the smith when it can afford one;
// - it spends skill points (its path's skills, the newest first up to their cap) and passive points (a route of
// notables
//     per build), picking its path's skill at every path level;
// - it takes every mission it can at its level (--side=none: the main story only, grinding when the story waits on a
// level).
// Writes what it saw: per level the time, deaths and gear; per mission the time and deaths; fights by kind (normal,
// elite, boss): time to kill and life lost. A step that takes more than 25 minutes of game time is pushed through and
// reported.
import fs from 'node:fs';
import { Sim, TICK, INV_SIZE } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, PASSIVES, canAllocate, aimOf, POINT_RANKS, rankReq } from '../shared/skills.js';
import { QUESTS, ACT1, QUEST_NPCS, questState, stepOf, stepGoal } from '../shared/quests.js';
import { VENDORS, PORTALS, REGIONS } from '../shared/world.js';
import {
  canEquip,
  POTION_TIERS,
  buyPrice,
  BASES,
  canSalvage,
  canForge,
  forgeCost,
  SLOTS,
  upOf,
  genItem,
  genPotion,
  withSeed,
  AFFIXES,
} from '../shared/items.js';
import { WAYSTONES, WAY, litWays } from '../shared/waystones.js';
import { GLACIER } from '../shared/glacier.js';
import { xpNeed } from '../shared/sim/character.js';
import { CHEST_RULES } from '../shared/chests.js';
import { genGem, genSocket } from '../shared/gems.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [CLS, EL] = arg('build', 'archer:fire').split(':');
const SIDE = arg('side', 'all') !== 'none';
const OUT = arg('out', null);
const MAXH = +arg('hours', 12);
const STEP_LIMIT = 25 * 60; // s of game time before a step is pushed through
const ROOT = { archer: 'power', warrior: 'heavy' }[CLS];

// passive routes: the notables a player of that build heads for (each reached by the shortest way)
const ROUTES = {
  'archer:fire': [
    'n_quickdraw',
    'n_kindling',
    'n_deadeye',
    'm_twinshot',
    'n_weakspot',
    'n_killerinstinct',
    'n_clearmind',
    'n_lightstep',
    'm_piercingshots',
    'n_wellspring',
    'm_quickenedmind',
  ],
  'archer:lightning': [
    'n_quickdraw',
    'n_staticfield',
    'n_forkedpath',
    'n_deadeye',
    'm_twinshot',
    'n_statictouch',
    'n_killerinstinct',
    'n_weakspot',
    'm_ricochet',
    'n_clearmind',
    'n_wellspring',
  ],
  'archer:poison': [
    'n_quickdraw',
    'n_creepingrot',
    'n_venomtips',
    'n_deadeye',
    'm_twinshot',
    'n_weakspot',
    'n_killerinstinct',
    'n_clearmind',
    'n_wellspring',
    'm_piercingshots',
  ],
  'archer:frost': [
    'n_quickdraw',
    'n_hoarfrost',
    'n_deadeye',
    'm_twinshot',
    'n_weakspot',
    'n_killerinstinct',
    'n_clearmind',
    'n_lightstep',
    'm_evasion',
    'n_wellspring',
  ],
  'warrior:fury': [
    'n_brutality',
    'n_warpath',
    'n_battlerhythm',
    'm_bloodthirst',
    'n_cleavingedge',
    'n_ironhide',
    'n_thickskin',
    'm_laststand',
    'n_unyielding',
  ],
  'warrior:bulwark': [
    'n_ironhide',
    'n_thickskin',
    'n_brutality',
    'n_unyielding',
    'm_thorns',
    'n_shieldwalldrill',
    'm_laststand',
    'n_warpath',
    'm_bloodthirst',
    'n_vigour',
  ],
  'warrior:quake': [
    'n_seismicforce',
    'n_brutality',
    'n_bedrock',
    'n_ironhide',
    'n_warpath',
    'm_bloodthirst',
    'n_thickskin',
    'n_unyielding',
    'm_laststand',
  ],
};

// --route=a,b,c: another route (the arena's passive tests); --route=none or --only=id: no route at all
// --gear (a test of how much gear matters): good (magic and rare at the level, the default), basic (plain items at
// the level), old (magic items 10 levels down), starter (only what a new character wears; in a full run: never changes
// gear)
const GEAR = arg('gear', 'good');
const ROUTE_ARG = arg('route', null);
const ONLY = arg('only', null);
const NOPASS = ROUTE_ARG === 'none' || !!ONLY;
const ROUTE = ROUTE_ARG && !NOPASS ? ROUTE_ARG.split(',') : ROUTES[`${CLS}:${EL}`];
if (!ROUTE) throw new Error('unknown build ' + CLS + ':' + EL);

let sim = new Sim();
let p = sim.addPlayer('p1', 'Bot', 0, CLS, null);
sim.attachStash(p, 'g:bot', null);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const stats = {
  xp: { quest: 0, wild: 0, dungeon: 0, clear: 0, other: 0 },
  deaths: 0,
  kills: 0,
  potsDrunk: 0,
  potsBought: 0,
  goldSpent: 0,
  gearBought: 0,
  levels: [],
  quests: [],
  fights: { normal: [], elite: [], boss: [] },
  stuck: [],
  log: [],
};

const say = s => {
  stats.log.push(`${(sim.time / 60).toFixed(1).padStart(6)}m L${p.level} ${s}`);
  if (process.env.TRACE) console.log(stats.log.at(-1));
};

// ---- the clock: every tick the bot thinks (fight, potion), then the world moves
// { t0, hp0, foes: Set, maxHp, pots0, kind }
let fightOn = null;
const xpBuf = [];
const potCount = () => p.inv.find(item => item?.base === 'hp_potion')?.qty || 0;

function tick(extraFoes) {
  think(extraFoes);
  sim.tick(TICK);
  for (const event of sim.events) {
    if (event.id !== 'p1') continue;
    if (event.e === 'lvl') {
      spend();
      levelRecord();
    } else if (event.e === 'xp') {
      xpBuf.push(event.amt);
    } else if (event.e === 'deny') {
      stats.lastDeny = event.msg;
    } else if (event.e === 'questdone') {
      stats.xp.quest += xpBuf.pop() || 0;
    } else if (event.e === 'firstclear') {
      stats.xp.clear += xpBuf.pop() || 0;
    } else if (event.e === 'death' || event.e === 'died') {
      /* counted below */
    }
  }
  for (const a of xpBuf) {
    stats.xp[p.dg ? 'dungeon' : p.zone === 'town' ? 'wild' : 'other'] += a;
  }
  xpBuf.length = 0;
  sim.events.length = 0;
  if (p.hp <= 0 && !p._dead) {
    p._dead = true;
    stats.deaths++;
    say(`DIED (${fightOn ? [...fightOn.foes].map(foe => foe.kind + '@' + foe.level).join(' ') : '?'})`);
    endFight(true);
  }
  if (p.hp > 0 && p._dead) p._dead = false;
  if (sim.time > MAXH * 3600) throw new Error('out of time');
}

const wait = s => {
  for (let t = 0; t < s; t += TICK) {
    tick();
  }
};

// ---- fighting: whatever has its eye on him (or on the one he escorts), the nearest first
const threats = extra => {
  const out = [];
  for (const entity of sim.ents.values()) {
    if (
      entity.kind !== 'player' &&
      entity.kind !== 'escort' &&
      entity.hp > 0 &&
      entity.zone === p.zone &&
      !entity.def?.stone &&
      !(entity._ign > sim.time) &&
      (entity.aggro === p.id || (extra && extra.has(entity)))
    ) {
      out.push(entity);
    }
  }
  return out.sort((a, b) => d2(a, p) - d2(b, p));
};

const kindOf = e => {
  if (e.def?.boss || e.def?.mini) return 'boss';
  return e.def?.elite || /pack_leader|captain|cave_bear|storm_bear|warlord/.test(e.kind) ? 'elite' : 'normal';
};

function startFight(foes) {
  fightOn = { t0: sim.time, hp0: p.hp, taken: 0, last: p.hp, foes: new Set(foes), pots0: potCount() };
}

function endFight(died) {
  if (!fightOn) return;
  const F = fightOn;
  fightOn = null;
  const dead = [...F.foes].filter(foe => foe.hp <= 0 || died);
  const worst = [...F.foes].reduce(
    (a, e) => ({ normal: 0, elite: 1, boss: 2 }[kindOf(e)] > { normal: 0, elite: 1, boss: 2 }[a] ? kindOf(e) : a),
    'normal',
  );
  stats.fights[worst].push({
    L: p.level,
    t: +(sim.time - F.t0).toFixed(1),
    n: F.foes.size,
    lost: +(F.taken / p.maxHp).toFixed(2),
    pots: Math.max(0, F.pots0 - potCount()),
    died: !!died,
    who: [...F.foes]
      .map(foe => foe.kind)
      .filter((k, index, a) => a.indexOf(k) === index)
      .join(','),
  });
  stats.kills += dead.length;
}

const mine = () => Object.keys(p.skills).filter(key => ACTIVE[key] && key !== ROOT);
const cost = s => ACTIVE[s].mana * (p.S.manaCost ?? 1);
// what he may spend on skills: mana, or with Blood Magic the life above 45% (a player keeps a margin)
const purse = () => (p.S.bloodMagic ? p.hp - p.maxHp * 0.45 : p.mp);

function think(extra) {
  if (p.hp <= 0) return;
  const live = threats(extra);
  if (fightOn) {
    if (p.hp < fightOn.last) fightOn.taken += fightOn.last - p.hp;
    fightOn.last = p.hp;
    for (const e of live) {
      fightOn.foes.add(e);
    }
    if (!live.length) {
      endFight(false);
    }
    // nothing of theirs has lost life for 15 s: he can't reach them (across water, behind a wall); he walks off as a
    // player would
    else {
      const sum = live.reduce((a, e) => a + e.hp, 0);
      if (sum < (fightOn.sum ?? Infinity) - 0.5 || fightOn.taken > (fightOn.tk ?? 0) + 0.5) {
        fightOn.sum = Math.min(sum, fightOn.sum ?? Infinity);
        fightOn.tk = fightOn.taken;
        fightOn.hurtT = sim.time;
      } else if (sim.time - (fightOn.hurtT ?? fightOn.t0) > 15) {
        for (const e of live) {
          e._ign = sim.time + 90;
        }
        stats.ignored = (stats.ignored || 0) + live.length;
        fightOn.hurtT = sim.time;
        return;
      }
    }
  } else if (live.length) startFight(live);
  if (!live.length) return;
  // (Blood Magic: mana potions heal life)
  if (
    p.S.bloodMagic &&
    p.hp < p.maxHp * 0.4 &&
    !(p.potCd > 0) &&
    !potCount() &&
    p.inv.find(item => item?.base === 'mp_potion')?.qty
  ) {
    sim.handle('p1', { t: 'potion', kind: 'mp' });
    stats.potsDrunk++;
  }
  if (p.hp < p.maxHp * 0.4 && !(p.potCd > 0) && potCount()) {
    sim.handle('p1', { t: 'potion', kind: 'hp' });
    stats.potsDrunk++;
  }
  if (p.mp < p.maxMp * 0.15 && !(p.potCd > 0) && p.inv.find(item => item?.base === 'mp_potion')?.qty) {
    sim.handle('p1', { t: 'potion', kind: 'mp' });
  }
  const n0 = live[0];
  const close = !n0.def?.ranged && d2(n0, p) < (n0.def?.reach || 1.6) + 1.0;
  if (CLS === 'archer' && close && !(p.rollCd > 0) && p.st >= 45 && !p.roll) {
    const angle = Math.atan2(p.x - n0.x, p.z - n0.z);
    sim.handle('p1', { t: 'roll', x: p.x + Math.sin(angle) * 5, z: p.z + Math.cos(angle) * 5 });
    return;
  }
  if (p.skill || p.roll || p.tpCast > 0) return;
  const reach = CLS === 'archer' ? 12 : 4;
  const inRange = live.filter(e => d2(e, p) < reach);
  const boss = live.find(e => e.def?.boss || e.def?.mini);
  const pillar =
    live.some(e => e.kind === 'crystal_matron') &&
    [...sim.ents.values()]
      .filter(entity => entity.kind === 'crystal_pillar' && entity.hp > 0 && entity.zone === p.zone)
      .sort((a, b) => d2(a, p) - d2(b, p))[0];
  const tgt = pillar || (boss && d2(boss, p) < 13 ? boss : n0);
  const cluster = () => {
    let best = tgt;
    let bn = 0;
    for (const e of inRange) {
      const n = inRange.filter(o => d2(o, e) < 3).length;
      if (n > bn) {
        bn = n;
        best = e;
      }
    }
    return best;
  };
  for (const s of mine()) {
    const skill = ACTIVE[s];
    if (!(skill.cd > 0) || p.cds[s] > 0 || purse() < cost(s)) continue;
    if (skill.kind === 'vault') continue;
    const aim = aimOf(s);
    if (aim === 'self') {
      if (
        skill.kind === 'selfAoe' &&
        live.filter(e => d2(e, p) < (skill.radius || 4)).length < (CLS === 'warrior' ? 1 : 2)
      ) {
        continue;
      }
      if (skill.kind === 'buff' && !inRange.length) continue;
      if (!inRange.length && skill.kind !== 'buff') continue;
      sim.handle('p1', { t: 'cast', s });
      return;
    }
    if (skill.kind === 'leap') {
      if (d2(tgt, p) > 3 && d2(tgt, p) < 11) {
        sim.handle('p1', { t: 'cast', s, x: tgt.x, z: tgt.z });
        return;
      }
      continue;
    }
    if (!inRange.length) continue;
    if (aim === 'ground') {
      const c = cluster();
      sim.handle('p1', { t: 'cast', s, x: c.x, z: c.z });
      return;
    }
    sim.handle('p1', { t: 'cast', s, id: tgt.id });
    return;
  }
  const filler = mine().find(s => !(ACTIVE[s].cd > 0)) || ROOT;
  if (filler && purse() >= cost(filler) && d2(tgt, p) < reach) {
    const aim = aimOf(filler);
    sim.handle(
      'p1',
      aim === 'ground'
        ? { t: 'cast', s: filler, x: cluster().x, z: cluster().z }
        : aim === 'self'
        ? { t: 'cast', s: filler }
        : { t: 'cast', s: filler, id: tgt.id },
    );
    return;
  }
  if (p.target !== tgt.id) sim.handle('p1', { t: 'attack', id: tgt.id });
}

// fight until nothing is on him (or `secs` pass)
function clear(secs = 120, extra) {
  const time = sim.time;
  while (sim.time - time < secs && p.hp > 0 && threats(extra).length) {
    tick(extra);
  }
}

const waitAlive = () => {
  let n = 0;
  while (p.hp <= 0 && n++ < 20 * 60) {
    tick();
  }
};

// ---- walking (and fighting whatever comes): to x, z in his zone; long ways by waystone when that saves ground
function walkTo(x, z, r = 1.6, limit = 600) {
  waitAlive();
  if (p.zone === 'town' && !p.dg) viaWaystone(x, z);
  const time = sim.time;
  let last = { x: p.x, z: p.z, t: sim.time };
  sim.handle('p1', { t: 'move', x, z });
  while (Math.hypot(p.x - x, p.z - z) > r && sim.time - time < limit) {
    if (p.hp <= 0) {
      waitAlive();
      if (p.zone === 'town' && !p.dg) viaWaystone(x, z);
      sim.handle('p1', { t: 'move', x, z });
      continue;
    }
    if (threats().length) {
      clear();
      pickUpLoot();
      sim.handle('p1', { t: 'move', x, z });
      continue;
    }
    tick();
    if (sim.time - last.t > 2) {
      if (Math.hypot(p.x - last.x, p.z - last.z) < 0.5) {
        sim.handle('p1', { t: 'move', x: x + (Math.random() - 0.5), z: z + (Math.random() - 0.5) });
      }
      last = { x: p.x, z: p.z, t: sim.time };
    }
  }
  return Math.hypot(p.x - x, p.z - z) <= r + 0.5;
}

function viaWaystone(x, z) {
  const lit = litWays(p);
  if (lit.length < 2) return;
  const A = lit.slice().sort((a, b) => d2(a, p) - d2(b, p))[0];
  const B = lit.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  if (A === B || d2(A, p) + Math.hypot(B.x - x, B.z - z) + 15 > Math.hypot(p.x - x, p.z - z)) {
    return;
  }
  const L = sim.wayLanding(A);
  sim.handle('p1', { t: 'move', x: L.x, z: L.z });
  const time = sim.time;
  while (d2(A, p) > WAY.reach - 0.3 && sim.time - time < 300) {
    if (p.hp <= 0) return;
    if (threats().length) {
      clear();
      sim.handle('p1', { t: 'move', x: L.x, z: L.z });
      continue;
    }
    tick();
  }
  wait(4.5);
  sim.handle('p1', { t: 'way', to: B.id });
  tick();
  say(`waystone ${A.id} -> ${B.id}`);
}

const goOut = () => {
  if (String(p.zone).startsWith('home')) {
    const portal = PORTALS.find(portal => portal.id === 'home-out');
    walkTo(portal.x, portal.z, 1.2);
    sim.handle('p1', { t: 'portal', id: 'home-out' });
    wait(3);
  }
  if (p.dg) {
    sim.leaveDungeon(p);
    tick();
  }
};

const goHome = () => {
  if (String(p.zone).startsWith('home')) return;
  goOut();
  const portal = PORTALS.find(portal => portal.id === 'home-in');
  walkTo(portal.x, portal.z + 0.8, 1.2);
  sim.handle('p1', { t: 'portal', id: 'home-in' });
  wait(3);
};

// ---- loot and gear
function pickUpLoot(rad = 16) {
  for (let k = 0; k < 12; k++) {
    const l = [...sim.loot.values()]
      .filter(
        l =>
          l.zone === p.zone &&
          (!l.own || l.own === 'p1') &&
          (!l.qi || l.owner === 'p1') &&
          !l.rune &&
          d2(l, p) < rad &&
          !l._skip,
      )
      .sort((a, b) => d2(a, p) - d2(b, p))[0];
    if (!l) break;
    if (l.item && SLOTS.includes(l.item.slot) && freeSlots() === 0) {
      // a full bag: throw out the worst spare piece for a better one, as a player would
      const w = p.inv
        .map((item, index) => [item, index])
        .filter(([item]) => item && SLOTS.includes(item.slot) && !item.qi && tryItem(item) <= 0.005)
        .sort((a, b) => a[0].lvl + 3 * a[0].rarity - (b[0].lvl + 3 * b[0].rarity))[0];
      if (w && w[0].lvl + 3 * w[0].rarity < l.item.lvl + 3 * l.item.rarity) {
        sim.handle('p1', { t: 'inv', op: 'drop', a: { c: 'inv', i: w[1] } });
        for (const L of sim.loot.values()) {
          if (L.item === w[0]) L._skip = true;
        }
        stats.junked = (stats.junked || 0) + 1;
      }
    }
    if (l.item && l.item.slot !== 'potion' && freeSlots() === 0) {
      l._skip = true;
      stats.lootSkip = (stats.lootSkip || 0) + 1;
      continue;
    }
    if (l.item && l.item.slot && l.item.slot !== 'potion' && l.item.lvl) {
      stats.gearSeen = (stats.gearSeen || 0) + 1;
      stats.gearLvl = (stats.gearLvl || 0) + l.item.lvl - p.level;
    }
    sim.handle('p1', { t: 'pickup', id: l.id });
    const time = sim.time;
    while (sim.loot.has(l.id) && sim.time - time < 8 && p.hp > 0) {
      if (threats().length) clear();
      tick();
      if (!p.pickup && sim.loot.has(l.id)) break;
    }
    if (sim.loot.has(l.id)) l._skip = true;
  }
  upgradeGear();
}

const freeSlots = () => p.inv.filter(x => !x).length;

// (the path's:)
const score = () => {
  const stats = p.S;
  const el = CLS === 'archer' ? stats.elDmg?.[EL] || 0 : stats.wayDmg?.[EL] || 0;
  const off =
    ((stats.dmgMin + stats.dmgMax) / 2) *
    stats.aps *
    (1 + (stats.crit / 100) * (stats.critMulti / 100 - 1)) *
    (1 + el / 100) *
    (1 + 0.12 * (stats.elSkills?.[EL] || 0));
  const res = stats.res
    ? Object.values(stats.res).reduce((a, v) => a + Math.min(75, v), 0) / Math.max(1, Object.keys(stats.res).length)
    : 0;
  const def =
    (stats.maxHp *
      (1 + stats.armor / (stats.armor + 40 + 12 * p.level)) *
      (1 + res / 150) *
      (1 + (stats.block || 0) / 200)) /
    (1 - (stats.evadeCh || 0) / 100); // (evasion:)
  return Math.pow(off, CLS === 'archer' ? 0.65 : 0.5) * Math.pow(def, CLS === 'archer' ? 0.35 : 0.5);
};

function tryItem(item) {
  // how much stronger he'd be wearing `it` (measured: on, recalc, off)
  if (!item || !canEquip(item, p.cls, p.level) || item.slot === 'potion' || item.slot === 'stone' || !item.slot) {
    return -1;
  }
  // (a two-hander takes the shield off; a shield takes a two-hander off: measured that way)
  const slot = item.slot;
  const was = p.equip[slot];
  const two = b => BASES[b?.base]?.hands === 2;
  const off = slot === 'weapon' && two(item) && p.equip.offhand;
  const wpn = slot === 'offhand' && two(p.equip.weapon) && p.equip.weapon;
  const s0 = score();
  if (wpn && CLS === 'archer') return -1;
  p.equip[slot] = item;
  if (off) p.equip.offhand = null;
  if (wpn) p.equip.weapon = null;
  sim.recalc(p);
  const s1 = score();
  p.equip[slot] = was;
  if (off) p.equip.offhand = off;
  if (wpn) p.equip.weapon = wpn;
  sim.recalc(p);
  return s1 / s0 - 1;
}

function upgradeGear() {
  if (GEAR === 'starter') return;
  for (let k = 0; k < 8; k++) {
    let best = null;
    p.inv.forEach((item, index) => {
      const g = tryItem(item);
      if (g > 0.005 && (!best || g > best.g)) best = { i: index, g, it: item };
    });
    if (!best) return;
    const hp = p.hp / p.maxHp;
    sim.handle('p1', { t: 'inv', op: 'equip', i: best.i });
    p.hp = Math.min(p.maxHp, p.hp);
    // refused
    if (p.inv[best.i] === best.it) return;
    say(
      `equips ${best.it.name} (${best.it.slot}, ilvl ${best.it.lvl}, r${best.it.rarity}, +${(best.g * 100).toFixed(
        0,
      )}%)`,
    );
    void hp;
  }
}

// at a trader: sell what isn't an upgrade, fill the potion belt with the biggest bottle he may buy, maybe buy gear from
// the smith
const TRADERS = VENDORS.filter(vendor => (vendor.kind === 'potions' || vendor.kind === 'gear') && !vendor.zone);

function shop() {
  goOut();
  const V = TRADERS.slice().sort((a, b) => d2(a, p) - d2(b, p))[0];
  walkTo(V.x + 1.2, V.z, 1.5);
  for (let index = 0; index < INV_SIZE; index++) {
    const item = p.inv[index];
    if (item && item.slot && !['potion', 'stone', 'socket', 'book'].includes(item.slot) && tryItem(item) <= 0.005) {
      const gold = p.gold;
      sim.handle('p1', { t: 'inv', op: 'sell', v: V.id, i: index });
      if (p.gold > gold) stats.sold = (stats.sold || 0) + 1;
    }
  }
  const vendor =
    VENDORS.find(vendor => vendor.kind === 'potions' && d2(vendor, p) < 4.5) || (V.kind === 'potions' ? V : null);
  const potV = vendor || TRADERS.filter(trader => trader.kind === 'potions').sort((a, b) => d2(a, p) - d2(b, p))[0];
  if (!vendor) walkTo(potV.x + 1.2, potV.z, 1.5);
  const tier = POTION_TIERS.reduce((a, T, i) => (p.level >= T.lvl ? i : a), 0);
  for (const [kind, off] of [
    ['hp', 0],
    ['mp', 1],
  ]) {
    for (let n = 0; n < 12; n++) {
      const gold = p.gold;
      const q = p.inv.find(item => item?.base === kind + '_potion')?.qty || 0;
      sim.handle('p1', { t: 'inv', op: 'buy', v: potV.id, i: tier * 2 + off });
      if (p.gold >= gold) break;
      stats.goldSpent += gold - p.gold;
      if (kind === 'hp') stats.potsBought++;
      if ((p.inv.find(item => item?.base === kind + '_potion')?.qty || 0) <= q) break;
    }
  }
  // the smith's stock (Oswin's in town, the quartermaster's at the watch post): the best upgrade he can afford keeping
  // 40% of his gold
  smith(40);
  anvil();
}

// Oswin's anvil, as a player with spare gold would use it: salvage what isn't an upgrade for Iron Scrap, then forge the
// worn gear (the weapon first: its cost counts half), keeping 600 gold and stopping at 30 tries a visit
function anvil() {
  if (GEAR === 'starter') return;
  const vendor = VENDORS.find(vendor => vendor.id === 'smith');
  if (p.zone !== 'town' || d2(vendor, p) > 70 || p.gold < 1500) return;
  walkTo(vendor.x + 1.2, vendor.z, 1.5);
  for (let index = 0; index < INV_SIZE; index++) {
    const item = p.inv[index];
    if (item && canSalvage(item) && SLOTS.includes(item.slot) && tryItem(item) <= 0.005) {
      sim.handle('p1', { t: 'inv', op: 'salvage', i: index });
    }
  }
  for (let k = 0; k < 30; k++) {
    const pick = SLOTS.map(slot => p.equip[slot])
      .filter(item => item && canForge(item))
      .map(item => ({ it: item, c: forgeCost(item) * (item.slot === 'weapon' ? 0.5 : 1) }))
      .sort((a, b) => a.c - b.c)[0];
    if (!pick || p.gold < forgeCost(pick.it) + 600) break;
    const gold = p.gold;
    sim.handle('p1', { t: 'inv', op: 'forge', a: { c: 'eq', i: pick.it.slot } });
    if (p.gold >= gold) break;
    stats.goldSpent += gold - p.gold;
    stats.forged = (stats.forged || 0) + 1;
  }
}

// the smith's stock: the best upgrade he can afford, keeping 40% of his gold (after a mission, once a level, when one
// is near)
function smith(near) {
  if (GEAR === 'starter') return;
  const G = VENDORS.filter(vendor => vendor.kind === 'gear').sort((a, b) => d2(a, p) - d2(b, p))[0];
  stats.smithL = p.level;
  if (d2(G, p) < near && p.zone === 'town') {
    walkTo(G.x + 1.2, G.z, 1.5);
    let best = null;
    (p.vendor || []).forEach((item, index) => {
      const price = buyPrice(item);
      const g = tryItem(item);
      if (g > 0.04 && price <= p.gold * 0.6 && (!best || g / price > best.v)) {
        best = { i: index, it: item, v: g / price, price };
      }
    });
    if (best && freeSlots()) {
      const gold = p.gold;
      sim.handle('p1', { t: 'inv', op: 'buy', v: G.id, i: best.i, uid: best.it.uid });
      if (p.gold < gold) {
        stats.goldSpent += gold - p.gold;
        stats.gearBought++;
        say(`buys ${best.it.name} for ${gold - p.gold} gold`);
        upgradeGear();
      }
    }
  }
}

const needShop = () => freeSlots() < 3 || potCount() < 2;

// ---- points
function spend() {
  for (const pathLevel of PATH_LEVELS) {
    if (p.level >= pathLevel && !p.paths[pathLevel]) {
      sim.handle('p1', { t: 'path', lvl: pathLevel, el: EL });
    }
  }
  // skill points: the newest path skill first (up to what its level allows), then the others, the root last
  for (let k = 0; k < 40 && p.skillPts > 0; k++) {
    const order = [...PATH_LEVELS]
      .reverse()
      .map(pathLevel => p.paths[pathLevel] && PATHS[pathLevel][p.paths[pathLevel]])
      .filter(Boolean)
      .concat(ROOT);
    const s = order.find(
      s =>
        (p.skills[s] || 0) < POINT_RANKS &&
        p.level >= rankReq(s, (p.skills[s] || 0) + 1) &&
        (p.skills[s] || s === ROOT),
    );
    if (!s) break;
    const skillPts = p.skillPts;
    sim.handle('p1', { t: 'learn', s });
    if (p.skillPts === skillPts) break;
  }
  for (let k = 0; k < 40 && p.passivePts > 0 && !NOPASS; k++) {
    const goal = ROUTE.find(n => PASSIVES[n] && !p.passives.has(n));
    let id = goal;
    if (!goal) {
      id = Object.keys(PASSIVES).find(
        key =>
          !p.passives.has(key) &&
          canAllocate(p.passives, key) &&
          /life|dmg|crit/i.test(JSON.stringify(PASSIVES[key].stats || '')),
      );
      if (!id) break;
    }
    const passivePts = p.passivePts;
    sim.handle('p1', { t: 'passive', id, route: true });
    if (p.passivePts === passivePts) {
      const step = Object.keys(PASSIVES).find(x => !p.passives.has(x) && canAllocate(p.passives, x));
      if (!step) break;
      sim.handle('p1', { t: 'passive', id: step });
      if (p.passivePts === passivePts) break;
    }
  }
}

function levelRecord() {
  const eq = Object.values(p.equip).filter(Boolean);
  stats.levels.push({
    L: p.level,
    min: +(sim.time / 60).toFixed(1),
    deaths: stats.deaths,
    quests: Object.keys(p.quests).length,
    gold: p.gold,
    ilvl: +(eq.reduce((a, i) => a + (i.lvl || 0), 0) / Math.max(1, eq.length)).toFixed(1),
    rarity: +(eq.reduce((a, i) => a + (i.rarity || 0), 0) / Math.max(1, eq.length)).toFixed(2),
    hp: p.maxHp,
    score: +score().toFixed(1),
  });
  say(`LEVEL ${p.level}`);
}

// ---- hunting: kill creatures of `kinds` (any kind when null) until `done`
function hunt(kinds, done, { dg = null, limit = STEP_LIMIT, near = null } = {}) {
  const time = sim.time;
  while (!done() && sim.time - time < limit) {
    waitAlive();
    if (needShop() && !dg) shop();
    const cand = [...sim.ents.values()]
      .filter(
        entity =>
          entity.kind !== 'player' &&
          entity.kind !== 'escort' &&
          entity.hp > 0 &&
          !entity.def?.stone &&
          !(entity._ign > sim.time) &&
          entity.zone === p.zone &&
          (dg ? entity.dg === p.dg : !entity.dg) &&
          (!kinds || kinds.includes(entity.kind)),
      )
      .sort((a, b) => d2(a, near || p) - d2(b, near || p));
    if (!cand.length) {
      wait(5);
      continue;
    }
    const e = cand[0];
    if (d2(e, p) > 14) {
      walkTo(e.x, e.z, CLS === 'archer' ? 9 : 3, 400);
      if (e.hp <= 0) {
        pickUpLoot();
        continue;
      }
    }
    sim.handle('p1', { t: 'attack', id: e.id });
    const ext = new Set([e]);
    const time = sim.time;
    while ((e.hp > 0 || threats().length) && p.hp > 0 && sim.time - time < 180) {
      tick(ext);
    }
    pickUpLoot();
  }
  return done();
}

// ---- the missions
function playStep(id) {
  const st = stepOf(p, id);
  const n0 = () => p.qstate[id]?.n || 0;
  const same = () => stepOf(p, id) === st && p.qstate[id];
  const time = sim.time;
  const timeLeft = () => STEP_LIMIT - (sim.time - time);
  switch (st.type) {
    case 'reach':
      goOut();
      walkTo(st.x, st.z, Math.max(1, (st.r || 2) - 0.5));
      wait(0.6);
      break;
    case 'way': {
      goOut();
      const waystone = WAYSTONES.find(waystone => waystone.id === st.id);
      const L = sim.wayLanding(waystone);
      walkTo(L.x, L.z, 1);
      wait(0.6);
      break;
    }
    case 'travel': {
      goOut();
      const lit = litWays(p);
      const A = lit.slice().sort((a, b) => d2(a, p) - d2(b, p))[0];
      const L = sim.wayLanding(A);
      walkTo(L.x, L.z, 1);
      wait(4.5);
      sim.handle('p1', { t: 'way', to: lit.find(w => w !== A).id });
      wait(1);
      break;
    }
    case 'talk': {
      goOut();
      const questNpc = QUEST_NPCS[st.npc];
      walkTo(questNpc.x, questNpc.z, 2.5);
      sim.handle('p1', { t: 'talk', npc: st.npc });
      tick();
      break;
    }
    case 'kill':
      hunt(st.kinds, () => !same(), { limit: timeLeft() });
      break;
    case 'loot':
      hunt(
        st.kinds,
        () => {
          pickUpLoot();
          return !same();
        },
        { limit: timeLeft() },
      );
      break;
    case 'collect': {
      if (st.zone === 'home') goHome();
      else goOut();
      st.spots.forEach(([x, z], index) => {
        if (p.qstate[id]?.got?.includes(index)) return;
        walkTo(x, z, 1.2);
        sim.handle('p1', { t: 'gather', q: id, i: index });
        wait(1.5);
      });
      break;
    }
    case 'equip': {
      upgradeGear();
      const index = p.inv.findIndex(
        item =>
          item && item.slot && !['potion', 'weapon', 'stone'].includes(item.slot) && canEquip(item, p.cls, p.level),
      );
      if (index >= 0) sim.handle('p1', { t: 'inv', op: 'equip', i: index });
      tick();
      break;
    }
    case 'learn':
      spend();
      if (same() && p.skillPts > 0) sim.handle('p1', { t: 'learn', s: ROOT });
      tick();
      break;
    case 'bind': {
      const s = mine()[0] || ROOT;
      sim.handle('p1', { t: 'bind', key: 'k5', s });
      sim.handle('p1', { t: 'bind', key: 'k1', s });
      tick();
      break;
    }
    case 'passive':
      spend();
      tick();
      break;
    case 'potion': {
      if (p.hp >= p.maxHp) p.hp = Math.max(1, p.hp - 1);
      sim.handle('p1', { t: 'potion', kind: 'hp' });
      stats.potsDrunk++;
      wait(1);
      break;
    }
    case 'cast':
      hunt(null, () => !same(), { limit: timeLeft() });
      break;
    case 'tut': {
      if (st.k === 'roll') {
        sim.handle('p1', { t: 'roll', x: p.x + 3, z: p.z });
        wait(1);
      } else if (st.k === 'portal') {
        goOut();
        if (p.x < 45) walkTo(60, 4);
        sim.handle('p1', { t: 'townportal' });
        wait(6);
      } else if (st.k === 'pickup') {
        pickUpLoot(20);
      } else {
        sim.handle('p1', { t: 'tut', k: st.k });
        tick();
      }
      break;
    }
    case 'buy': {
      goOut();
      const vendor = VENDORS.find(vendor => vendor.id === 'herbalist');
      walkTo(vendor.x + 1.2, vendor.z, 1.5);
      for (const i of [0, 1]) {
        if (same()) {
          sim.handle('p1', { t: 'inv', op: 'buy', v: vendor.id, i });
          tick();
        }
      }
      if (same()) {
        stats.notes = [
          ...(stats.notes || []),
          `provisions/buy at L${p.level}: both potions refused (belt full), ${p.gold} gold`,
        ];
        const vendor = VENDORS.find(vendor => vendor.id === 'smith');
        walkTo(vendor.x + 1.2, vendor.z, 1.5);
        const j = (p.vendor || []).map((item, index) => [index, buyPrice(item)]).sort((a, b) => a[1] - b[1])[0];
        if (j && j[1] <= p.gold) {
          sim.handle('p1', { t: 'inv', op: 'buy', v: vendor.id, i: j[0], uid: p.vendor[j[0]].uid });
          tick();
        } else {
          stats.notes.push(`cheapest smith item ${j?.[1]} gold > ${p.gold}`);
        }
      }
      if (same()) {
        p.hp = Math.max(1, p.hp - 1);
        sim.handle('p1', { t: 'potion', kind: 'hp' });
        wait(1);
        walkTo(vendor.x + 1.2, vendor.z, 1.5);
        sim.handle('p1', { t: 'inv', op: 'buy', v: vendor.id, i: 0 });
        tick();
      }
      break;
    }
    case 'sell': {
      goOut();
      const vendor = VENDORS.find(vendor => vendor.id === 'herbalist');
      walkTo(vendor.x + 1.2, vendor.z, 1.5);
      const index = p.inv.findIndex(item => item && item.slot && !['potion', 'stone'].includes(item.slot));
      if (index >= 0) sim.handle('p1', { t: 'inv', op: 'sell', v: vendor.id, i: index });
      tick();
      break;
    }
    case 'salvage': {
      goOut();
      const vendor = VENDORS.find(vendor => vendor.id === 'smith');
      walkTo(vendor.x + 1.2, vendor.z, 1.5);
      for (let k = 0; k < (st.goal || 1); k++) {
        if (
          p.inv.findIndex(item => item && item.slot && !['potion', 'stone', 'socket', 'book'].includes(item.slot)) < 0
        ) {
          const j = (p.vendor || []).map((item, index) => [index, buyPrice(item)]).sort((a, b) => a[1] - b[1])[0];
          if (j && j[1] <= p.gold) {
            sim.handle('p1', { t: 'inv', op: 'buy', v: vendor.id, i: j[0], uid: p.vendor[j[0]].uid });
          } else {
            stats.notes = [
              ...(stats.notes || []),
              `salvage step at L${p.level}: nothing to salvage and ${p.gold} gold`,
            ];
          }
        }
        const index = p.inv.findIndex(
          item => item && item.slot && !['potion', 'stone', 'socket', 'book'].includes(item.slot),
        );
        if (index >= 0) sim.handle('p1', { t: 'inv', op: 'salvage', i: index });
        tick();
      }
      break;
    }
    case 'forge': {
      goOut();
      const vendor = VENDORS.find(vendor => vendor.id === 'smith');
      walkTo(vendor.x + 1.2, vendor.z, 1.5);
      for (let k = 0; k < (st.goal || 1) && same(); k++) {
        const gold = p.gold;
        sim.handle('p1', { t: 'inv', op: 'forge', a: { c: 'eq', i: 'weapon' } });
        tick();
        if (p.gold === gold) break;
        stats.goldSpent += gold - p.gold;
      }
      break;
    }
    case 'craft': {
      const j =
        [
          p.inv.findIndex(item => item?.slot === 'stone' && item.base === 'wyrd'),
          p.inv.findIndex(item => item?.slot === 'stone'),
        ].find(i => i >= 0) ?? -1;
      if (j >= 0) {
        sim.handle('p1', { t: 'inv', op: 'move', a: { c: 'inv', i: j }, b: { c: 'eq', i: 'weapon' } });
      }
      tick();
      break;
    }
    case 'home':
      goHome();
      break;
    case 'stash': {
      goHome();
      const portal = PORTALS.find(portal => portal.zone === 'home');
      void portal;
      const index = p.inv.findIndex(
        item => item && item.slot && !['potion', 'stone', 'socket', 'book'].includes(item.slot) && tryItem(item) <= 0,
      );
      const k = index >= 0 ? index : p.inv.findIndex(item => item && item.slot !== 'potion');
      if (k >= 0) {
        sim.handle('p1', { t: 'inv', op: 'deposit', i: k, tab: 0 });
      } else {
        stats.notes = [...(stats.notes || []), `stash step at L${p.level}: nothing in the bag but potions`];
      }
      tick();
      break;
    }
    case 'chest': {
      goOut();
      const want = c =>
        !c.open &&
        c.zone === 'town' &&
        !c.dg &&
        (!st.region ||
          REGIONS.find(
            region => region.id === st.region && Math.hypot(c.x - region.x, c.z - region.z) < region.r * 1.25,
          )) &&
        (!st.kind || c.kind === st.kind);
      // (a player reads the creatures' levels: a chest guarded by anything 3+ levels above him counts as 60 m further
      // off)
      const risk = c =>
        [...sim.ents.values()].some(
          entity =>
            entity.kind !== 'player' &&
            entity.hp > 0 &&
            entity.zone === c.zone &&
            !entity.dg &&
            entity.level > p.level + 2 &&
            Math.hypot(entity.x - c.x, entity.z - c.z) < 14,
        )
          ? 60
          : 0;
      const c = [...sim.chests.values()].filter(want).sort((a, b) => d2(a, p) + risk(a) - d2(b, p) - risk(b))[0];
      if (!c) {
        wait(20);
        break;
      }
      walkTo(c.x + 0.8, c.z, 1.3);
      clear();
      const guards = () =>
        [...sim.ents.values()].filter(
          entity =>
            entity.kind !== 'player' &&
            entity.kind !== 'escort' &&
            entity.hp > 0 &&
            entity.zone === c.zone &&
            Math.hypot(entity.x - c.x, entity.z - c.z) < CHEST_RULES.guard,
        );
      // its guards first, as a player must
      if (guards().length) hunt(null, () => !guards().length, { limit: 300, near: c });
      walkTo(c.x + 0.8, c.z, 1.3);
      sim.handle('p1', { t: 'chest', id: c.id });
      wait(2.5);
      clear();
      pickUpLoot();
      break;
    }
    case 'stone': {
      if (st.dk && !p.dg) {
        goOut();
        const portal = PORTALS.find(portal => portal.id === (st.dk === 'cave' ? 'cave-in' : 'glacier-in'));
        walkTo(portal.x, portal.z, 1.2);
        sim.handle('p1', { t: 'portal', id: portal.id });
        wait(12);
        stats.notes = [...(stats.notes || []), `back into ${st.dk} for its Rift Stone at L${p.level}`];
        if (!p.dg) break;
      }
      const e = [...sim.ents.values()]
        .filter(
          entity =>
            entity.def?.stone && entity.hp > 0 && (st.dk ? entity.dg === p.dg : !entity.dg && entity.zone === p.zone),
        )
        .sort((a, b) => d2(a, p) - d2(b, p))[0];
      if (!e) {
        if (st.dk) {
          hunt(
            null,
            () =>
              !same() ||
              [...sim.ents.values()].some(entity => entity.def?.stone && entity.hp > 0 && entity.dg === p.dg),
            {
              dg: p.dg,
              limit: 120,
            },
          );
        } else {
          wait(20);
        }
        break;
      }
      if (d2(e, p) > 10) walkTo(e.x, e.z, CLS === 'archer' ? 8 : 5, 600);
      sim.handle('p1', { t: 'attack', id: e.id });
      const time = sim.time;
      const ext = new Set([e]);
      while ((e.hp > 0 || threats().length) && p.hp > 0 && sim.time - time < 240) {
        if (!p.target && !p.skill && e.hp > 0 && !threats().length) {
          sim.handle('p1', { t: 'attack', id: e.id });
        }
        tick(ext);
      }
      pickUpLoot();
      break;
    }
    case 'escort': {
      const time = sim.time;
      while (same() && sim.time - time < timeLeft()) {
        const x = [...sim.ents.values()].find(entity => entity.kind === 'escort' && entity.owner === 'p1');
        if (!x) {
          wait(1);
          if (![...sim.ents.values()].some(entity => entity.kind === 'escort' && entity.owner === 'p1')) {
            break;
          }
          continue;
        }
        const near = new Set(
          [...sim.ents.values()].filter(
            entity =>
              entity.kind !== 'player' &&
              entity.kind !== 'escort' &&
              entity.hp > 0 &&
              entity.zone === p.zone &&
              !entity.def?.stone &&
              (entity.aggro === x.id || d2(entity, x) < 7),
          ),
        );
        if (near.size) {
          const tg = [...near].sort((a, b) => d2(a, p) - d2(b, p))[0];
          if (p.target !== tg.id && !p.skill) sim.handle('p1', { t: 'attack', id: tg.id });
          tick(near);
        } else {
          if (d2(x, p) > 2.5) sim.handle('p1', { t: 'move', x: x.x - 1, z: x.z });
          tick();
        }
        if (p.hp <= 0) waitAlive();
      }
      break;
    }
    case 'dungeon':
      if (st.ev === 'enter') {
        goOut();
        const portal = PORTALS.find(portal => portal.id === (st.dk === 'cave' ? 'cave-in' : 'glacier-in'));
        walkTo(portal.x, portal.z, 1.2);
        sim.handle('p1', { t: 'portal', id: portal.id });
        wait(12);
      } else if (st.dk === 'cave') {
        if (!p.dg) {
          const portal = PORTALS.find(portal => portal.id === 'cave-in');
          walkTo(portal.x, portal.z, 1.2);
          sim.handle('p1', { t: 'portal', id: portal.id });
          wait(12);
        }
        for (let n = 0; n < 6 && same() && timeLeft() > 0; n++) {
          if (!p.dg) {
            const portal = PORTALS.find(portal => portal.id === 'cave-in');
            walkTo(portal.x, portal.z, 1.2);
            sim.handle('p1', { t: 'portal', id: portal.id });
            wait(12);
            if (n) {
              stats.notes = [
                ...(stats.notes || []),
                `back into the Hollow Deep after a death at L${p.level} (a fresh copy)`,
              ];
            }
          }
          hunt(null, () => !same() || !p.dg, { dg: p.dg, limit: timeLeft() });
        }
      } else {
        glacierStep(st, same, timeLeft);
      }
      break;
    default:
      say('unknown step ' + st.type);
      wait(5);
  }
}

function glacierStep(st, same, timeLeft) {
  if (!p.dg) {
    const portal = PORTALS.find(portal => portal.id === 'glacier-in');
    walkTo(portal.x, portal.z, 1.2);
    sim.handle('p1', { t: 'portal', id: portal.id });
    wait(12);
  }
  const D = () => sim.dungeons.get(p.dg);
  if (!D()) return;
  const time = sim.time;
  if (st.ev === 'icewall') {
    for (const brazier of GLACIER.braziers) {
      if (!same() || sim.time - time > timeLeft()) break;
      walkTo(brazier.x + 1.2, brazier.z, 1.4, 600);
      clear();
      walkTo(brazier.x + 1.2, brazier.z, 1.4, 120);
      sim.handle('p1', { t: 'interact' });
      wait(2);
    }
  } else if (st.ev === 'rune') {
    for (const k of ['crystal_matron', 'bridge_warden', 'pale_herald']) {
      if (!same()) break;
      const entity = [...sim.ents.values()].find(entity => entity.dg === p.dg && entity.kind === k && entity.hp > 0);
      if (!entity) continue;
      hunt([k], () => entity.hp <= 0, { dg: p.dg, limit: Math.max(60, timeLeft() / 2), near: entity });
      for (const l of [...sim.loot.values()]) {
        if (l.rune && l.owner === 'p1') {
          walkTo(l.x, l.z, 1);
          sim.handle('p1', { t: 'pickup', id: l.id });
          wait(2);
        }
      }
    }
  } else if (st.ev === 'boss') {
    hunt(['frost_colossus'], () => !same(), { dg: p.dg, limit: timeLeft() });
  }
  if (!same()) {
    pickUpLoot();
  }
  if (st.ev === 'boss' && !same()) goOut();
}

// ---- the arena ("test the passive tree skills' different combinations [...] not too weak or
// overpowered"): --arena=L makes a level-L character of the build as the road would (paths, skill points, two quest
// passive points), its passives by --route (the shortest ways), --route=none (none) or --only=id (that one node alone,
// outside the rules, to see what it is worth by itself), seeded gear (the same pool for every variant of a class: magic
// and rare, two levels below), a full potion belt. It fights --scen (pack: eight mixed creatures of its level; elite:
// Warlord Brannoc a level above with two bandits) --runs times, each in a fresh world, with the same brain as on the
// road; one JSON line a fight.
const ARCH = [
  'flatDmg',
  'dmgPct',
  'asPct',
  'crit',
  'critMulti',
  'dex',
  'life',
  'armor',
  'lifeOnHit',
  'manaOnHit',
  'allAttr',
  'int',
];

const AFFIX_WANT = {
  'archer:fire': [...ARCH, 'fireDmg', 'firePen', 'fireSkills', 'ignDur', 'ignOnHit'],
  'archer:lightning': [...ARCH, 'lightDmg', 'lightPen', 'lightSkills', 'chains', 'shockOnHit'],
  'archer:poison': [...ARCH, 'psnDmg', 'psnPen', 'psnSkills', 'psnCap', 'psnOnHit'],
  'archer:frost': [...ARCH, 'frostDmg', 'frostPen', 'frostSkills', 'chillEff', 'frzOnHit'],
  warrior: [
    'flatDmg',
    'dmgPct',
    'asPct',
    'crit',
    'critMulti',
    'str',
    'life',
    'armor',
    'lifeOnHit',
    'manaOnHit',
    'regen',
    'block',
    'allAttr',
  ],
};

for (const w of ['fury', 'bulwark', 'quake']) {
  AFFIX_WANT['warrior:' + w] = [...AFFIX_WANT.warrior, w + 'Dmg', w + 'Skills'];
}
const ARENA = +arg('arena', 0);

if (ARENA) {
  arena();
  process.exit(0);
}

function arenaChar() {
  sim = new Sim();
  p = sim.addPlayer('p1', 'Bot', 0, CLS, null);
  sim.attachStash(p, 'g:bot', null);
  let need = 0;
  for (let l = 1; l < ARENA; l++) {
    need += xpNeed(l);
  }
  sim.giveXp(p, need);
  sim.events.length = 0;
  p.passivePts += 2;
  spend();
  if (ONLY) {
    if (!PASSIVES[ONLY]) throw new Error('no passive ' + ONLY);
    p.passives = new Set(['root', ONLY]);
  }
  const gl = GEAR === 'old' ? Math.max(1, ARENA - 10) : ARENA - 2;
  const gr = k => {
    if (GEAR === 'basic') return 0;
    if (GEAR === 'old') return 1;
    return k % 4 === 0 ? 2 : 1;
  };
  // --gear=right / wrong: the same rarities and levels as good, but the affixes only from those the build wants
  // (right) or only from those it has no use for (wrong: other elements, gold and rarity found, speed, stamina,
  // mana...)
  const W0 = Object.fromEntries(Object.entries(AFFIXES).map(([k, A]) => [k, A.w]));
  if (GEAR === 'right' || GEAR === 'wrong') {
    const want = new Set(arg('want', '') ? arg('want', '').split(',') : AFFIX_WANT[CLS + ':' + EL]);
    /* (--want=dex,life,...: a list of its own) */ for (const [key, affix] of Object.entries(AFFIXES)) {
      if (want.has(key) !== (GEAR === 'right')) affix.w = 1e-6;
    }
  }
  const pool = [];
  if (GEAR !== 'starter') {
    for (let k = 0; k < 90; k++) {
      pool.push(withSeed((CLS === 'warrior' ? 50000 : 10000) + k, () => genItem(gl, { rarity: gr(k), cls: CLS })));
    }
  }
  for (const [key, value] of Object.entries(W0)) {
    AFFIXES[key].w = value;
  }
  for (let k = 0; k < pool.length; k += 20) {
    p.inv = p.inv.map(() => null);
    pool.slice(k, k + 20).forEach((item, index) => {
      p.inv[index] = item;
    });
    upgradeGear();
  }
  // --gems=larrow:cascade+pierce;rod:tether: grade-I skill gems socketed into those skills, to see what they do to the
  // fights
  for (const c of arg('gems', '') ? arg('gems', '').split(';') : []) {
    const [s, gs] = c.split(':');
    gs.split('+').forEach((g, index) => {
      p.inv = p.inv.map(() => null);
      sim.addToInv(p, genSocket(index + 1));
      sim.handle('p1', { t: 'gem', op: 'socket', s, i: p.inv.findIndex(x => x?.base === 'socket' + (index + 1)) });
      const gem = genGem(g, 1);
      sim.addToInv(p, gem);
      sim.handle('p1', { t: 'gem', op: 'set', s, i: p.inv.indexOf(gem), k: index });
      if (!p.gems?.[s]?.[index]) throw new Error(`gem ${g} not set on ${s}`);
    });
  }
  const tier = POTION_TIERS.reduce((a, T, i) => (p.level >= T.lvl ? i + 1 : a), 1);
  p.inv = p.inv.map(() => null);
  p.inv[0] = genPotion('hp_potion', 5, tier);
  p.inv[1] = genPotion('mp_potion', 5, tier);
  sim.recalc(p);
  p.hp = p.maxHp;
  p.mp = p.maxMp;
}

function arena() {
  const RUNS = +arg('runs', 5);
  const SCENS = arg('scen', 'pack,elite').split(',');
  const L = ARENA;
  const FOES = {
    pack: [
      ['pale_cultist', L],
      ['pale_cultist', L],
      ['frost_wolf', L],
      ['frost_wolf', L],
      ['frost_wolf', L],
      ['skeleton_archer', L],
      ['brute', L],
      ['cultist', L],
    ],
    elite: [
      ['warlord', L + 1],
      ['bandit', L],
      ['bandit', L],
    ],
  };
  // the same three, but he stands among them without fighting or drinking: how long he lasts (t)
  FOES.hold = FOES.elite;
  for (let r = 0; r < RUNS; r++) {
    for (const scen of SCENS) {
      arenaChar();
      for (const entity of [...sim.ents.values()]) {
        if (entity.kind !== 'player') sim.ents.delete(entity.id);
      }
      const X = 60;
      const Z = -30;
      const foes = FOES[scen].map(([kind, l], index) =>
        sim.spawnEnemy(
          { kind, x: X + Math.cos(index * 0.8) * 2, z: Z + Math.sin(index * 0.8) * 2, lvl: [l, l], pack: 'arena' },
          'town',
        ),
      );
      Object.assign(p, { x: X - 9, z: Z, path: [] });
      sim.handle('p1', { t: 'attack', id: foes[0].id });
      const time = sim.time;
      const pots0 = stats.potsDrunk;
      const ext = new Set(foes);
      let lost = 0;
      let hp = p.hp;
      if (scen === 'hold') {
        p.inv = p.inv.map(() => null);
        p.target = null;
        Object.assign(p, { x: X - 1.5, z: Z });
        for (const foe of foes) {
          foe.aggro = p.id;
        }
        while (sim.time - time < 120 && p.hp > 0) {
          p.target = null;
          p.path = [];
          for (const foe of foes) {
            foe.aggro = p.id;
          }
          sim.tick(TICK);
          sim.events.length = 0;
          if (p.hp < hp) lost += hp - p.hp;
          hp = p.hp;
        }
      } else {
        while (sim.time - time < 240 && p.hp > 0 && foes.some(foe => foe.hp > 0)) {
          tick(ext);
          if (p.hp < hp) lost += hp - p.hp;
          hp = p.hp;
        }
      }
      console.log(
        JSON.stringify({
          build: `${CLS}:${EL}`,
          v: ONLY || (ROUTE_ARG === 'none' ? 'none' : ROUTE_ARG ? arg('tag', 'route') : 'default'),
          gear: arg('tag', GEAR),
          maxHp: p.S.maxHp,
          dex: p.S.dex,
          str: p.S.str,
          evade: p.S.evadeCh,
          regen: p.S.regen,
          dps: +(((p.S.dmgMin + p.S.dmgMax) / 2) * p.S.aps).toFixed(1),
          armor: p.S.armor,
          scen,
          L,
          t: +(sim.time - time).toFixed(1),
          won: !foes.some(foe => foe.hp > 0),
          died: p.hp <= 0,
          lost: +(lost / p.maxHp).toFixed(2),
          pots: stats.potsDrunk - pots0,
          maxHp: p.maxHp,
          pts: p.passives.size - 1,
        }),
      );
    }
  }
}

// ---- the run
const doneQ = () => Object.keys(p.quests).length;
// Deeds (shared/deeds.js) are not played for: they fill up, or not, as the bot plays everything else.
// Nor does it gather for the armoury: that takes about as many kills as all of Act 1.
const MISSIONS = ACT1.filter(id => !QUESTS[id].deed && id !== 'armoury');
const deedsDone = () => ACT1.filter(id => QUESTS[id].deed && p.quests[id]);

const want = id => {
  const quest = QUESTS[id];
  return (SIDE || quest.main) && quest.level <= p.level + (quest.main ? 0 : 0);
};

spend();
levelRecord();
let current = null;
let qt0 = 0;
let qd0 = 0;

try {
  for (let guard = 0; guard < 4000; guard++) {
    waitAlive();
    const states = MISSIONS.map(id => [id, questState(p, id)]);
    if (!states.some(([id, s]) => s !== 'done' && (QUESTS[id].main || SIDE))) break;
    // hand in, then go on with one under way (the main story's first), then take one on offer
    const ready = states.find(([id, s]) => s === 'ready');
    if (ready) {
      const id = ready[0];
      const quest = QUESTS[id];
      goOut();
      if (quest.to) {
        const questNpc = QUEST_NPCS[quest.to];
        walkTo(questNpc.x, questNpc.z, 2.5);
      }
      sim.handle('p1', { t: 'quest', id });
      tick();
      upgradeGear();
      spend();
      if ((stats.smithL || 0) < p.level && p.gold > 200) {
        smith(70);
        anvil();
      }
      if (p.quests[id]) {
        const r = stats.quests.find(quest => quest.id === id);
        if (r) {
          Object.assign(r, { end: +(sim.time / 60).toFixed(1), Lend: p.level, deaths: stats.deaths - r.d0 });
        }
        say(`DONE ${id} (${quest.title})`);
      }
      continue;
    }
    const active = states
      .filter(([id, s]) => s === 'active')
      .map(([id]) => id)
      .sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main || QUESTS[a].level - QUESTS[b].level);
    if (active.length) {
      const id = active[0];
      const st = stepOf(p, id);
      const before = JSON.stringify(p.qstate[id]);
      const time = sim.time;
      stats.lastDeny = null;
      playStep(id);
      if (stepOf(p, id) === st && p.qstate[id] && sim.time - time >= STEP_LIMIT - 1) {
        stats.stuck.push(
          `${id}: "${st.text}" (${st.type}) at L${p.level}${stats.lastDeny ? ' [' + stats.lastDeny + ']' : ''}`,
        );
        say(`STUCK ${id} ${st.text}: pushed through`);
        sim.qAdvance(p, id, Math.max(1, stepGoal(st) - (p.qstate[id].n || 0)));
      } else if (JSON.stringify(p.qstate[id]) === before && stepOf(p, id) === st) {
        st._tries = (st._tries || 0) + 1;
        if (st._tries > 25) {
          stats.stuck.push(
            `${id}: "${st.text}" (${st.type}) no progress at L${p.level}${
              stats.lastDeny ? ' [' + stats.lastDeny + ']' : ''
            }`,
          );
          say(`STUCK ${id} ${st.text}`);
          sim.qAdvance(p, id, Math.max(1, stepGoal(st) - (p.qstate[id].n || 0)));
        }
      }
      continue;
    }
    const offer = states
      .filter(([id, s]) => s === 'offer' && want(id))
      .map(([id]) => id)
      .sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main || QUESTS[a].level - QUESTS[b].level);
    if (offer.length) {
      const id = offer[0];
      const quest = QUESTS[id];
      goOut();
      const questNpc = QUEST_NPCS[quest.from];
      walkTo(questNpc.x, questNpc.z, 2.5);
      sim.handle('p1', { t: 'questaccept', id });
      tick();
      if (questState(p, id) !== 'offer') {
        stats.quests.push({
          id,
          main: !!quest.main,
          title: quest.title,
          qL: quest.level,
          start: +(sim.time / 60).toFixed(1),
          Lstart: p.level,
          d0: stats.deaths,
        });
        say(`TAKES ${id} (${quest.title}, L${quest.level})`);
      } else {
        stats.stuck.push(`${id}: could not be accepted`);
        break;
      }
      continue;
    }
    // nothing to do at his level: the story waits on a level. Fight in the wilds near the next mission's giver until he
    // has it
    const next = MISSIONS.find(id => questState(p, id) !== 'done' && (QUESTS[id].main || SIDE));
    const need = QUESTS[next].level;
    say(`GRIND to L${need} for ${next}`);
    const time = sim.time;
    const level = p.level;
    const questNpc = QUEST_NPCS[QUESTS[next].from] || { x: 60, z: 4 };
    hunt(null, () => p.level >= need, { limit: 4 * 3600, near: questNpc });
    (stats.grind ||= []).push({ from: level, to: p.level, min: +((sim.time - time) / 60).toFixed(1), for: next });
  }
} catch (error) {
  say('STOPPED: ' + error.message);
  stats.error = error.message + '\n' + error.stack?.split('\n').slice(1, 4).join('\n');
}

// ---- report
const avg = (a, k) => (a.length ? a.reduce((s, x) => s + x[k], 0) / a.length : 0);
const F = stats.fights;
const band = (arr, lo, hi) => arr.filter(f => f.L >= lo && f.L <= hi);

const summary = {
  build: `${CLS}:${EL}`,
  side: SIDE,
  minutes: +(sim.time / 60).toFixed(1),
  level: p.level,
  xpToNext: `${p.xp}/${xpNeed(p.level)}`,
  quests: doneQ(),
  deeds: deedsDone(),
  record: p.record,
  deaths: stats.deaths,
  kills: stats.kills,
  gold: p.gold,
  goldSpent: stats.goldSpent,
  potsDrunk: stats.potsDrunk,
  potsBought: stats.potsBought,
  gearBought: stats.gearBought,
  fightsByBand: [
    [1, 5],
    [6, 10],
    [11, 15],
    [16, 25],
  ].map(([lo, hi]) => ({
    band: `${lo}-${hi}`,
    ...Object.fromEntries(
      ['normal', 'elite', 'boss'].map(k => {
        const a = band(F[k], lo, hi);
        return [
          k,
          a.length
            ? {
                n: a.length,
                t: +avg(a, 't').toFixed(1),
                lost: +avg(a, 'lost').toFixed(2),
                deaths: a.filter(f => f.died).length,
              }
            : null,
        ];
      }),
    ),
  })),
  junked: stats.junked || 0,
  forged: stats.forged || 0,
  forgeUps: Object.fromEntries(SLOTS.filter(slot => p.equip[slot]).map(slot => [slot, upOf(p.equip[slot])])),
  gearSeen: stats.gearSeen || 0,
  gearLvlGap: stats.gearSeen ? +(stats.gearLvl / stats.gearSeen).toFixed(1) : 0,
  lootSkip: stats.lootSkip || 0,
  ignored: stats.ignored || 0,
  xp: stats.xp,
  notes: stats.notes || [],
  stuck: stats.stuck,
  grind: stats.grind || [],
  error: stats.error || null,
};

const out = {
  summary,
  levels: stats.levels,
  quests: stats.quests,
  bosses: F.boss,
  elites: F.elite.filter(f => f.died || f.lost > 0.8),
  deathsAt: stats.log.filter(l => /DIED/.test(l)),
  equipped: Object.fromEntries(
    Object.entries(p.equip)
      .filter(([, item]) => item)
      .map(([s, item]) => [s, `${item.name} (ilvl ${item.lvl}, r${item.rarity})`]),
  ),
  skills: p.skills,
  log: stats.log,
};

if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log('levels: ' + stats.levels.map(level => `L${level.L}@${level.min}m`).join(' '));
