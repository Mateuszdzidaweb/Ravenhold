// npm run balance:play — how hard is the game for an archer, by level, gear and element? (play the
// game with different levels, gear and skills and rebalance it: not too easy, not too difficult.)
// A bot plays the real simulation (shared/sim.js) like a person: it builds an archer as a player would at that level
// (every tree pick in one element, skill points into the main skill first, passive points along a sensible route),
// dresses it in one of four gear sets, and fights:
//   packs   three real packs of the wilds area for its level, one after another (life carries over, 6 s walk between)
//   elite   the area's elite with its pack
//   cave    the Hollow Deep from the first pack to the Hollow King (life and potions carry over, 8 s walk between)
//   glacier Frostfang Glacier's areas, guardians and Colossus (level 15 up; the fights of tools/glacier-balance.mjs)
// It shoots, uses every skill it has when it's ready (area skills on groups, the Matron's pillars first), drinks a
// healing potion below 40% life and rolls back when something gets to it (style skilled; careless: walks up to them and
// stands). Prints, per level: won, time, life lost (in whole bars), potions drunk, deaths and the boss's time
// (dungeons). Options: --levels=3,6,10 --gear=poor,typical,good,best --el=fire,lightning,frost,poison|mix
// --style=skilled,casual --runs=4
//   --caveruns=2 --only=packs,elite,cave,glacier; try other numbers without editing the game: --wild=hp,dmg[,hp2]
// --welite=hp,dmg[,hp2] --boss=hp,dmg --grow=hp,dmg --ease=hp,dmg; --main=multi (the skill it fires between cooldowns),
// --skill=multi.arrows=2 (a skill's numbers), --gems=brutality:3,echo:2 (gems in the main skill, kind:grade). A full
// run takes a while: split the levels over a few
// processes (zsh: give each option as its own word). docs/design/enemies.md has what it found.
import fs from 'node:fs';
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, PASSIVES, canAllocate, aimOf, POINT_RANKS, SKILL_SAVE } from '../shared/skills.js';
import { genItem, genPotion } from '../shared/items.js';
import { GEM_FAMS, GEM_FAMS_LIVE, genGem } from '../shared/gems.js';
import { DUNGEONS } from '../shared/dungeon.js';
import { xpNeed } from '../shared/sim/character.js';
import { BOSS_GROW, ENEMY_EASE, ENEMY_GROW, WILD_ELITE_GROW, WILD_GROW } from '../shared/sim/creature-growth.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
// opens from range and rolls back / walks up to them and stands
const STYLE = { skilled: { start: 9, roll: true }, casual: { start: 5, roll: false } };
let style = STYLE.skilled;
const LEVELS = arg('levels', '3,6,10,15,20,25,30,40').split(',').map(Number);
const GEARS = arg('gear', 'poor,typical,good,best').split(',');
const ELS = arg('el', 'fire,lightning,frost,poison').split(',');
const RUNS = +arg('runs', 3);
const ONLY = arg('only', 'packs,elite,cave').split(',');
// trying other numbers without editing the game: --grow=hp,dmg (dungeon creatures), --wild=hp,dmg, --welite=hp,dmg
// (open world),
// --boss=hp,dmg, --ease=hp,dmg (shared/sim/creature-growth.js)
// --main=multi: the skill it fires between cooldowns (default: its level-2 one); --skill=multi.arrows=2 (as many as
// wanted): try a
// skill's numbers without editing shared/skills.js
const MAIN = arg('main', null);

for (const a of process.argv.filter(a => a.startsWith('--skill='))) {
  const [k, v] = a.slice(8).split('=');
  const [s, f] = k.split('.');
  ACTIVE[s][f] = +v;
}

for (const [k, O] of [
  ['grow', ENEMY_GROW],
  ['wild', WILD_GROW],
  ['welite', WILD_ELITE_GROW],
  ['boss', BOSS_GROW],
  ['ease', ENEMY_EASE],
]) {
  const v = arg(k, null);
  if (v) {
    const [h, d, h2] = v.split(',').map(Number);
    O.hp = h;
    O.dmg = d;
    if (h2 != null) O.hp2 = h2;
  }
}

const TOWN = JSON.parse(fs.readFileSync(new URL('../shared/maps/town.json', import.meta.url)));

// ---- the archer
// gear: [base, rarity, item level below his]
const GEAR = {
  poor: [
    ['bow', 0, 4],
    ['a_body', 0, 4],
    ['a_helmet', 0, 4],
    ['a_boots', 0, 4],
    ['a_gloves', 0, 4],
  ], // white, a few levels behind, no jewellery
  typical: [
    ['bow', 1, 2],
    ['a_body', 1, 2],
    ['a_helmet', 1, 2],
    ['a_boots', 1, 2],
    ['a_gloves', 1, 2],
    ['amulet', 1, 2],
    ['ring', 1, 2],
    ['belt', 1, 2],
  ], // rare, a couple of levels behind
  good: [
    ['bow', 2, 0],
    ['a_body', 2, 0],
    ['a_helmet', 1, 0],
    ['a_boots', 2, 0],
    ['a_gloves', 1, 0],
    ['amulet', 2, 0],
    ['ring', 1, 0],
    ['belt', 1, 0],
  ], // uniques and rares of his level
  best: [
    ['bow', 3, 0],
    ['a_body', 2, 0],
    ['a_helmet', 2, 0],
    ['a_boots', 2, 0],
    ['a_gloves', 2, 0],
    ['amulet', 3, 0],
    ['ring', 3, 0],
    ['belt', 2, 0],
  ], // Legendaries and uniques
};

// passive points: the notables an archer would head for, in order (each reached by the shortest way from what he has)
// (the v4 tree, the Dexterity side, then Dex/Int; attribute nodes on the way take Dexterity)
const ROUTE = [
  'n_quickdraw',
  'n_deadeye',
  'n_splinterarrows',
  'n_weakspot',
  'm_twinshot',
  'n_lightstep',
  'n_killerinstinct',
  'm_piercingshots',
  'n_tumbler',
  'm_evasion',
  'n_kindling',
  'n_forkedpath',
  'n_statictouch',
  'm_ricochet',
  'n_venomtips',
  'n_treasurehunter',
];

function allocate(n) {
  const have = new Set(['root']);
  const walk = goal => {
    // breadth-first from what he has to the goal, through nodes he hasn't taken
    const prev = new Map();
    const q = [...have];
    for (const h of have) {
      prev.set(h, null);
    }
    while (q.length) {
      const c = q.shift();
      if (c === goal) break;
      for (const link of PASSIVES[c].links) {
        if (!prev.has(link)) {
          prev.set(link, c);
          q.push(link);
        }
      }
    }
    const path = [];
    for (let c = goal; c && !have.has(c); c = prev.get(c)) {
      path.unshift(c);
    }
    return path;
  };
  for (const g of ROUTE) {
    if (!PASSIVES[g] || have.has(g)) continue;
    for (const id of walk(g)) {
      if (have.size - 1 >= n) return [...have];
      if (canAllocate(have, id)) have.add(id);
    }
  }
  return [...have];
}

// skills: every tree pick in one element; skill points (one a level) into the main skill, then the others in order
function skillsFor(L, el) {
  const paths = {};
  const skills = { power: 1 };
  let pts = L - 1;
  for (const pathLevel of PATH_LEVELS) {
    if (L >= pathLevel) {
      paths[pathLevel] = el;
      skills[PATHS[pathLevel][el]] = 1;
    }
  }
  const order = PATH_LEVELS.filter(pathLevel => L >= pathLevel)
    .map(pathLevel => PATHS[pathLevel][el])
    .sort((a, b) => (b === MAIN) - (a === MAIN)); // --main's skill gets its points first
  for (const s of order) {
    const pathLevel = PATH_LEVELS.find(pathLevel => PATHS[pathLevel][el] === s);
    const cap = Math.min(POINT_RANKS, 1 + (L - pathLevel));
    while (pts > 0 && skills[s] < cap) {
      skills[s]++;
      pts--;
    }
  }
  return { paths, skills };
}

function archer(sim, L, gear, el) {
  const { paths, skills } = skillsFor(L, el);
  const player = sim.addPlayer('p1', 'T', 0, 'archer', {
    cls: 'archer',
    name: 'T',
    look: 0,
    level: L,
    tree: 4,
    skv: SKILL_SAVE,
    paths,
    skills,
    passives: allocate(L - 1),
  });
  for (const [base, rarity, behind] of GEAR[gear]) {
    const item = genItem(Math.max(1, L - behind), { base, rarity, cls: 'archer' });
    player.equip[item.slot] = item;
  }
  player.inv = player.inv.map(() => null);
  player.inv[0] = genPotion('hp_potion', gear === 'poor' ? 3 : 5, L < 15 ? 1 : L < 30 ? 2 : 3);
  // --gems=brutality:3,echo:2: skill gems socketed into his main skill (shared/gems.js), to measure what they do to the
  // fights
  const gems = arg('gems', '');
  if (gems) {
    for (const f of GEM_FAMS) {
      GEM_FAMS_LIVE.add(f);
    }
    const s = (MAIN && skills[MAIN] && MAIN) || PATHS[2][el];
    player.sockets = { [s]: 2 };
    /* (every gem family on: the bot measures set-aside gems too) */ player.gems = {
      [s]: gems
        .split(',')
        .slice(0, 2)
        .map(g => {
          const [id, gr] = g.split(':');
          return genGem(id, +gr || 1);
        }),
    };
  }
  sim.recalc(player);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  return player;
}

// ---- playing: one tick of a person at the keys
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function brain(sim, player, foes, anchor) {
  const live = foes.filter(foe => foe.hp > 0 && foe.zone === player.zone).sort((a, b) => d2(a, player) - d2(b, player));
  if (!live.length) return;
  const pots = player.inv.find(item => item?.base === 'hp_potion')?.qty || 0;
  if (player.hp < player.maxHp * 0.4 && !(player.potCd > 0) && pots) {
    sim.handle('p1', { t: 'potion', kind: 'hp' });
  }
  const n0 = live[0];
  const close = !n0.def.ranged && d2(n0, player) < (n0.def.reach || 1.6) + 1.0;
  const away = far => {
    const angle = Math.atan2(player.x - n0.x, player.z - n0.z);
    for (const turn of [0, 0.7, -0.7, Math.PI / 2, -Math.PI / 2]) {
      const b = angle + turn;
      const x = player.x + Math.sin(b) * far;
      const z = player.z + Math.cos(b) * far;
      if (Math.hypot(x - anchor.x, z - anchor.z) <= 14) return { x, z };
    }
    return { x: anchor.x, z: anchor.z };
  };
  if (style.roll && close && !(player.rollCd > 0) && player.st >= 45 && !player.roll) {
    sim.handle('p1', { t: 'roll', ...away(5) });
    return;
  }
  if (player.skill || player.roll) return;
  const inRange = live.filter(e => d2(e, player) < 12);
  const boss = live.find(e => e.def.boss || e.def.mini);
  const pillar =
    live.some(e => e.kind === 'crystal_matron') &&
    [...sim.ents.values()]
      .filter(entity => entity.kind === 'crystal_pillar' && entity.hp > 0 && entity.zone === player.zone)
      .sort((a, b) => d2(a, player) - d2(b, player))[0];
  // the Crystal Matron's pillars first: they shield her
  const tgt = pillar || (boss && d2(boss, player) < 13 ? boss : live[0]);
  const cost = s => ACTIVE[s].mana * (player.S.manaCost ?? 1);
  const mine = Object.keys(player.skills).filter(key => key !== 'power' && ACTIVE[key]);
  // a cluster: the creature with the most others within 3 m (where to drop an area skill)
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
  for (const s of mine) {
    const skill = ACTIVE[s];
    if (!(skill.cd > 0) || player.cds[s] > 0 || player.mp < cost(s)) continue;
    const aim = aimOf(s);
    // Flame Vault: an escape, not used by the bot
    if (skill.kind === 'vault') continue;
    if (aim === 'self') {
      if (skill.kind === 'selfAoe' && live.filter(e => d2(e, player) < (skill.radius || 4)).length < 2) {
        continue;
      }
      if (!inRange.length) continue;
      sim.handle('p1', { t: 'cast', s });
      return;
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
  const main =
    (MAIN && mine.includes(MAIN) && MAIN) ||
    mine.find(s => !(ACTIVE[s].cd > 0) && ACTIVE[s].path === 2) ||
    mine.find(s => !(ACTIVE[s].cd > 0));
  if (main && player.mp >= cost(main) && d2(tgt, player) < 12) {
    const aim = aimOf(main);
    sim.handle(
      'p1',
      aim === 'ground' ? { t: 'cast', s: main, x: cluster().x, z: cluster().z } : { t: 'cast', s: main, id: tgt.id },
    );
    return;
  }
  if (player.target !== tgt.id) sim.handle('p1', { t: 'attack', id: tgt.id });
}

// fight `foes` until they're dead, he is, or `limit` s pass; returns what it cost
function fight(sim, player, foes, limit = 90) {
  let t = 0;
  let taken = 0;
  let hp = player.hp;
  const anchor = { x: player.x, z: player.z };
  const pots0 = player.inv.find(item => item?.base === 'hp_potion')?.qty || 0;
  while (t < limit && player.hp > 0 && foes.some(foe => foe.hp > 0)) {
    // whatever comes at him joins the fight
    if (Math.abs(t % 0.5) < TICK) {
      for (const entity of sim.ents.values()) {
        if (entity.aggro === player.id && entity.hp > 0 && entity.kind !== 'player' && !foes.includes(entity)) {
          foes.push(entity);
        }
      }
    }
    brain(sim, player, foes, anchor);
    sim.tick(TICK);
    sim.events.length = 0;
    t += TICK;
    if (player.hp < hp) taken += hp - player.hp;
    hp = player.hp;
  }
  return {
    t,
    taken,
    died: player.hp <= 0,
    cleared: !foes.some(foe => foe.hp > 0),
    pots: pots0 - (player.inv.find(item => item?.base === 'hp_potion')?.qty || 0),
  };
}

// walking on to the next: first whatever is still on him (a Rift Stone's last creatures, a pack that joined late), then
// s seconds
function rest(sim, p, s, acc) {
  const on = [...sim.ents.values()].filter(
    entity => entity.aggro === p.id && entity.hp > 0 && entity.kind !== 'player',
  );
  if (on.length) {
    const r = fight(sim, p, on, 60);
    if (acc) {
      acc.t += r.t;
      acc.taken += r.taken;
      acc.pots += r.pots;
    }
    if (r.died) return true;
  }
  for (let t = 0; t < s; t += TICK) {
    sim.tick(TICK);
    sim.events.length = 0;
  }
  return false;
}

// ---- the wilds: packs by area
const REGIONS = TOWN.regions;
const regionOf = e => REGIONS.find(region => Math.hypot(e.home.x - region.x, e.home.z - region.z) <= region.r + 4);

const areaFor = L => {
  if (L <= 3) return ['meadow'];
  if (L <= 6) return ['wolfwood', 'copse'];
  if (L <= 9) return ['road', 'fields'];
  return L <= 12 ? ['hollow', 'ridge'] : ['warcamp', 'ridge', 'hills'];
};

const ELITES = /pack_leader|captain|cave_bear|storm_bear|warlord/;

// the packs of the area for his level, as the sim spawned them: three of middling size, or the first with an elite in
// it
function packsFor(sim, L, elite) {
  const groups = {};
  for (const entity of sim.ents.values()) {
    if (entity.kind !== 'player' && entity.zone === 'town' && entity.spawn?.pack) {
      (groups[entity.spawn.pack] ||= []).push(entity);
    }
  }
  let ids = Object.keys(groups).filter(key => {
    const R = regionOf(groups[key][0]);
    return R && areaFor(L).includes(R.id);
  });
  if (elite) {
    const any = Object.keys(groups).filter(key => groups[key].some(e => ELITES.test(e.kind)));
    const here = ids.filter(k => any.includes(k));
    return (
      here.length ? here : any.sort((a, b) => Math.abs(groups[a][0].home.x - 90) - Math.abs(groups[b][0].home.x - 90))
    )
      .slice(0, 1)
      .map(k => groups[k]);
  }
  ids.sort((a, b) => groups[a].length - groups[b].length);
  const m = ids.length >> 1;
  return ids.slice(Math.max(0, m - 1), m + 2).map(k => groups[k]);
}

function wilds(L, gear, el, elite) {
  const sim = new Sim();
  const p = archer(sim, L, gear, el);
  const packs = packsFor(sim, L, elite);
  if (!packs.length) return null;
  let t = 0;
  let taken = 0;
  let pots = 0;
  let died = false;
  for (const foes of packs) {
    const id = foes[0].spawn.pack;
    const cx = foes.reduce((a, e) => a + e.x, 0) / foes.length;
    const cz = foes.reduce((a, e) => a + e.z, 0) / foes.length;
    // just this pack (and the ones still to come)
    for (const entity of [...sim.ents.values()]) {
      if (
        entity.kind !== 'player' &&
        !packs.some(pack => pack.includes(entity)) &&
        Math.hypot(entity.x - cx, entity.z - cz) < 30
      ) {
        sim.ents.delete(entity.id);
      }
    }
    // off the pack, from the town side
    const angle = Math.atan2(cx - 30, cz);
    Object.assign(p, {
      x: cx - Math.sin(angle) * style.start,
      z: cz - Math.cos(angle) * style.start,
      path: [],
      target: null,
      skill: null,
    });
    sim.handle('p1', { t: 'attack', id: foes[0].id }); // he opens the fight
    const r = fight(sim, p, foes);
    t += r.t;
    taken += r.taken;
    pots += r.pots;
    if (process.env.TRACE) {
      console.log(
        `    pack ${id}: ${foes.map(foe => foe.kind + '@' + foe.level).join(' ')} -> ${
          r.cleared ? 'cleared' : r.died ? 'died' : 'left'
        } ${r.t.toFixed(1)}s lost ${(r.taken / p.maxHp).toFixed(2)} bars, ${r.pots} pots (hp ${p.hp | 0}/${p.maxHp})`,
      );
    }
    if (r.died) {
      died = true;
      break;
    }
    const acc = { t: 0, taken: 0, pots: 0 };
    if (rest(sim, p, 6, acc)) {
      died = true;
      break;
    }
    t += acc.t;
    taken += acc.taken;
    pots += acc.pots;
  }
  return { won: !died, t, bars: taken / p.maxHp, pots, died };
}

// ---- the Hollow Deep, start to boss
function cave(L, gear, el) {
  const sim = new Sim();
  const p = archer(sim, L, gear, el);
  sim.enterDungeon(p, 'cave');
  const dungeon = sim.dungeons.get(p.dg);
  const all = [...sim.ents.values()].filter(entity => entity.dg === dungeon.id && entity.kind !== 'player');
  const groups = {};
  for (const e of all) {
    const k = e.def.boss ? '~boss' : e.spawn?.pack || e.id;
    (groups[k] ||= []).push(e);
  }
  const order = Object.keys(groups).sort(
    (a, b) =>
      (a === '~boss') - (b === '~boss') || Math.min(...groups[a].map(e => e.x)) - Math.min(...groups[b].map(e => e.x)),
  ); // west to east, the boss last
  let t = 0;
  let taken = 0;
  let pots = 0;
  let deaths = 0;
  for (const k of order) {
    const foes = groups[k].filter(e => e.hp > 0);
    if (!foes.length) continue;
    const cx = foes.reduce((a, e) => a + e.x, 0) / foes.length;
    const cz = foes.reduce((a, e) => a + e.z, 0) / foes.length;
    Object.assign(p, { x: cx - style.start, z: cz, path: [], target: null, skill: null });
    if (!dungeon.inside?.(p.x, p.z, 0.5) && DUNGEONS.cave.inside) {
      for (const dx of [-6, -4, 8, 6]) {
        if (DUNGEONS.cave.inside(cx + dx, cz, 0.5)) {
          p.x = cx + dx;
          break;
        }
      }
    }
    sim.handle('p1', { t: 'attack', id: foes[0].id });
    const r = fight(sim, p, foes, k === '~boss' ? 240 : 90);
    t += r.t;
    taken += r.taken;
    pots += r.pots;
    if (process.env.TRACE && !r.cleared) {
      console.log(
        `      state: hp ${p.hp | 0} mp ${p.mp | 0} zone ${p.zone} skill ${p.skill} pos ${JSON.stringify(
          p.skillPos,
        )} target ${p.target} roll ${!!p.roll} st ${p.state} tp ${p.tpCast} dead ${p.dead}`,
      );
    }
    if (process.env.TRACE) {
      console.log(
        `    ${k}: ${foes.length}x ${foes[0].kind}@${foes[0].level} at ${cx.toFixed(0)},${cz.toFixed(
          0,
        )} me ${p.x.toFixed(0)},${p.z.toFixed(0)} -> ${
          r.cleared ? 'cleared' : r.died ? 'DIED' : 'left ' + foes.filter(foe => foe.hp > 0).length
        } ${r.t.toFixed(1)}s lost ${(r.taken / p.maxHp).toFixed(2)} pots ${r.pots}`,
      );
    }
    // (in the game a death sends you out and the cave starts afresh: counted, and he carries on so the rest is
    // measured)
    const revive = () => {
      deaths++;
      for (const entity of sim.ents.values()) {
        if (entity.aggro === p.id) entity.aggro = null;
      }
      Object.assign(p, { hp: p.maxHp, mp: p.maxMp, deadT: 0, state: 'idle', target: null, skill: null, path: [] });
    };
    if (r.died) revive();
    const acc = { t: 0, taken: 0, pots: 0 };
    if (rest(sim, p, 8, acc)) revive();
    t += acc.t;
    taken += acc.taken;
    pots += acc.pots;
  }
  // stragglers (left behind by a fight that ran out of time), then the Hollow King, who wakes when the last one falls
  for (let k = 0; k < 6 && !dungeon.boss; k++) {
    const left = [...sim.ents.values()].filter(
      entity => entity.dg === dungeon.id && entity.kind !== 'player' && entity.hp > 0,
    );
    if (!left.length) break;
    Object.assign(p, { x: left[0].x - style.start, z: left[0].z, path: [], target: null, skill: null });
    const r = fight(sim, p, left.slice(0, 1));
    t += r.t;
    taken += r.taken;
    pots += r.pots;
    if (r.died) {
      deaths++;
      Object.assign(p, { hp: p.maxHp, mp: p.maxMp, deadT: 0, state: 'idle', target: null, skill: null, path: [] });
    }
  }
  const boss = dungeon.boss;
  let bossT = 0;
  if (boss) {
    rest(sim, p, 10);
    Object.assign(p, { x: boss.x - 10, z: boss.z, path: [], target: null, skill: null });
    sim.handle('p1', { t: 'attack', id: boss.id });
    const r = fight(sim, p, [boss], 240);
    t += r.t;
    bossT = r.t;
    taken += r.taken;
    pots += r.pots;
    if (r.died) deaths++;
    if (process.env.TRACE) {
      console.log(
        `    BOSS ${boss.kind}@${boss.level} -> ${
          r.cleared ? 'down' : r.died ? 'DIED' : 'left ' + (boss.hp | 0)
        } ${r.t.toFixed(1)}s lost ${(r.taken / p.maxHp).toFixed(2)} pots ${r.pots}`,
      );
    }
  }
  return {
    won: !!boss && boss.hp <= 0 && deaths === 0,
    t,
    bars: taken / p.maxHp,
    pots,
    died: deaths > 0,
    deaths,
    bossDown: boss?.hp <= 0,
    bossT,
  };
}

// ---- Frostfang Glacier (level 15 up): the fights of tools/glacier-balance.mjs (each area's pack, the three guardians,
// the
// Colossus) one after another, life and potions carried from each to the next (each is set up in a sim of its own
// there)
process.argv.push('--lib');
const GB = await import('./glacier-balance.mjs');
const { GLACIER } = await import('../shared/glacier.js');
process.argv.pop();

function glacier(L, gear, el) {
  let t = 0;
  let taken = 0;
  let pots = 0;
  let deaths = 0;
  let hpFrac = 1;
  let potLeft = null;
  let bossT = 0;
  for (const [name, setup] of GB.FIGHTS) {
    const sim = new Sim();
    const player = archer(sim, L, gear, el);
    sim.enterDungeon(player, 'glacier');
    const dungeon = sim.dungeons.get(player.dg);
    dungeon.ob.br = dungeon.ob.br.map(() => 1);
    for (const gate of GLACIER.gates) {
      sim.openGate(dungeon, gate);
    }
    const foes = setup(sim, player, dungeon);
    sim.events.length = 0;
    player.hp = Math.max(1, Math.round(player.maxHp * hpFrac));
    if (potLeft != null) player.inv[0].qty = potLeft;
    if (!foes.find(foe => foe.hp > 0)) continue;
    sim.handle('p1', { t: 'attack', id: foes.find(foe => foe.kind !== 'crystal_pillar')?.id || foes[0].id });
    const r = fight(
      sim,
      player,
      foes.filter(foe => foe.kind !== 'crystal_pillar'),
      name === 'colossus' ? 300 : 150,
    );
    t += r.t;
    taken += r.taken;
    pots += r.pots;
    if (name === 'colossus') bossT = r.t;
    if (process.env.TRACE) {
      console.log(
        `    ${name}: ${foes.length}x ${foes[0].kind}@${foes[0].level} -> ${
          r.cleared ? 'cleared' : r.died ? 'DIED' : 'left'
        } ${r.t.toFixed(1)}s lost ${(r.taken / player.maxHp).toFixed(2)} pots ${r.pots}`,
      );
    }
    // (a short walk to the next)
    if (r.died || !r.cleared) {
      deaths++;
      hpFrac = 1;
    } else {
      hpFrac = Math.min(1, player.hp / player.maxHp + (8 * player.S.regen) / player.maxHp);
    }
    potLeft = player.inv[0]?.qty ?? 0;
  }
  return {
    won: deaths === 0,
    t,
    bars: taken / archer(new Sim(), L, gear, el).maxHp,
    pots,
    died: deaths > 0,
    deaths,
    bossT,
  };
}

// ---- report
const avg = (rs, k) => rs.reduce((a, r) => a + (r[k] || 0), 0) / Math.max(1, rs.length);

const fmt = rs => {
  if (!rs.length) return 'n/a';
  const won = rs.filter(r => r.won).length;
  return `${won}/${rs.length} ${avg(rs, 't').toFixed(0).padStart(3)}s ${avg(rs, 'bars')
    .toFixed(1)
    .padStart(4)}bars ${avg(rs, 'pots').toFixed(1)}pot${
    rs[0].deaths != null ? ` ${avg(rs, 'deaths').toFixed(1)}dth boss ${avg(rs, 'bossT').toFixed(0)}s` : ''
  }`;
};

if (!process.argv.includes('--lib')) {
  console.log(
    `Archer bot, ${RUNS} runs each. won/runs, time, life lost (in whole life bars; potions and regeneration refill it), potions drunk${
      ONLY.includes('cave') ? ', deaths (cave)' : ''
    }`,
  );
  for (const level of LEVELS) {
    console.log(`\nlevel ${level} (xp to next ${xpNeed(level)})`);
    for (const sty of arg('style', 'skilled,casual').split(',')) {
      for (const gear of GEARS) {
        for (const el of ELS) {
          style = STYLE[sty];
          const cols = [];
          // mix: each run another element
          const E = i => (el === 'mix' ? ['fire', 'lightning', 'frost', 'poison'][i % 4] : el);
          if (ONLY.includes('packs')) {
            cols.push(
              'packs ' + fmt(Array.from({ length: RUNS }, (_, i) => wilds(level, gear, E(i), false)).filter(Boolean)),
            );
          }
          if (ONLY.includes('elite')) {
            cols.push(
              'elite ' + fmt(Array.from({ length: RUNS }, (_, i) => wilds(level, gear, E(i), true)).filter(Boolean)),
            );
          }
          if (ONLY.includes('cave') && level <= 20) {
            cols.push(
              'cave ' + fmt(Array.from({ length: +arg('caveruns', 1) }, (_, i) => cave(level, gear, E(i + level)))),
            );
          }
          if (ONLY.includes('glacier') && level >= 15) {
            cols.push(
              'glacier ' +
                fmt(Array.from({ length: +arg('caveruns', 1) }, (_, i) => glacier(level, gear, E(i + level + 1)))),
            );
          }
          console.log(`  ${sty.padEnd(8)}${gear.padEnd(8)}${el.padEnd(10)}` + cols.map(col => col.padEnd(40)).join(''));
        }
      }
    }
  }
}

export { archer, wilds, cave, glacier, fight, brain, allocate, skillsFor };
