// Players: joining, saving and loading, the stash, stats, the bag's potion belt, who can hurt whom. Part of the Sim
// (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim and they call each other
// and the rest of it as before.
import { MAX_SOCKETS, SOCKET_STACK, gemFam, gemFits, gemId, gemMods, isGem, migrateGem } from '../gems.js';
import { CAVE, DUNGEONS, baseZone, dungeonOf } from '../dungeon.js';
import {
  BELT,
  POTION_TIERS,
  SLOTS,
  STONE_STACK,
  beltCap,
  cleanStash,
  genItem,
  genPotion,
  potionTier,
  restoreItem,
  sellPrice,
  vendorStock,
} from '../items.js';
import { cellCenter, nearestFree, toCell, walkable } from '../path.js';
import { ACT1, QUESTS, QUEST_VERSION, lastingStats, questPassivePts } from '../quests.js';
import { newRecord, restoreRecord } from '../records.js';
import { WAY, WAYSTONES, litWays, wayById } from '../waystones.js';
import { canAllocate, canRefund, refundCost, routeTo } from '../passive-tree.js';
import {
  ACTIVE,
  CLASSES,
  MAX_RANK,
  PASSIVES,
  PATHS,
  PATH_LEVELS,
  POINT_RANKS,
  ROOT_SKILL,
  SKILL_RENAMES,
  SKILL_SAVE,
  canPickPath,
  computeStats,
  masteries,
  oldRank,
  rankRefund,
} from '../skills.js';
import { BOOK_STACK } from '../books.js';
import { ZONES } from '../world.js';
import { BAR_KEYS, INV_SIZE, xpNeed } from './character.js';
import { rnd } from './maths.js';
import { homeZone, isSafeSpot } from './zones.js';

const SAVE_VERSION = 1;
// The passive tree's shape: a character saved with an older one gets the points back.
export const TREE_VERSION = 4;

// each class's starting body armour ('body' is the warrior's, 'a_body' the archer's leather)
const STARTER_BODY = { warrior: 'body', archer: 'a_body' };

export class PlayersPart {
  // ------------------------------------------------------------ players
  addPlayer(id, name, look, cls, save = null) {
    const player = this.makePlayer(id, name, look, cls, save);
    this.ents.set(id, player);
    // the tutorial starts by itself; an escort under way starts again
    this.autoQuests(player);
    for (const key in player.qstate) {
      this.onStep(player, key);
    }
    return player;
  }

  // a saved character as the dashboard shows it, without putting them in the world (server: POST /api/summary)
  preview(save) {
    const player = this.makePlayer('preview', save?.name, save?.look, save?.cls, save);
    const S = { ...player.S };
    delete S.leg;
    delete S.sets;
    return {
      name: player.name,
      cls: player.cls,
      look: player.look,
      level: player.level,
      xp: player.xp,
      xpn: xpNeed(player.level),
      gold: player.gold,
      kills: player.kills,
      stats: S,
      equip: player.equip,
      quests: player.quests,
      qstate: player.qstate,
      play: player.play,
      zone: player.zone,
      savedAt: save?.savedAt || null,
    };
  }

  makePlayer(id, name, look, cls, save = null) {
    if (save && CLASSES[save.cls]) {
      name = save.name;
      look = save.look;
      cls = save.cls;
    }
    cls = CLASSES[cls] ? cls : 'warrior';
    const spawn = ZONES.town.spawn;
    const player = {
      id,
      kind: 'player',
      cls,
      name: (typeof name === 'string' && name.trim() ? name.trim() : 'Stranger').slice(0, 18),
      look: look | 0,
      zone: 'town',
      x: spawn.x + rnd(-1.5, 1.5),
      z: spawn.z + rnd(-1.5, 1.5),
      rot: 0,
      level: 1,
      xp: 0,
      gold: 50,
      path: [],
      state: 'idle',
      target: null,
      skill: null,
      skillPos: null,
      portal: null,
      pickup: null,
      atkCd: 0,
      repathT: 0,
      lastHurt: -99,
      deadT: 0,
      hitQ: [],
      kills: 0,
      record: newRecord(),
      dry: 0,
      quests: {},
      qstate: {},
      flags: {},
      qv: QUEST_VERSION,
      emberN: 0,
      oathN: 0,
      shroudT: 0,
      pilgrimT: 0,
      inv: new Array(INV_SIZE).fill(null),
      equip: Object.fromEntries(SLOTS.map(slot => [slot, null])),
      skills: {},
      bar: { rmb: null, k1: null, k2: null, k3: null, k4: null, k5: null },
      skillPts: 1,
      passives: new Set(['root']),
      passivePts: 0,
      attrPick: {},
      paths: {},
      mastery: [],
      cds: {},
      buffs: [],
      roll: null,
      rollCd: 0,
      leap: null,
      pvp: false,
      potCd: 0,
      vendor: [],
      dirty: true,
      play: { total: 0, days: {}, session: 0, last: 0 },
      playMark: Date.now(),
    }; // playtime in seconds: all time, per day (last 14 days), this session, the previous session
    // starting kit
    if (cls === 'warrior') {
      player.equip.weapon = genItem(1, { base: 'sword1', rarity: 0 });
      player.equip.offhand = genItem(1, { base: 'shield', rarity: 0 });
      player.skills.heavy = 1;
      player.bar.rmb = 'heavy';
    } else {
      player.equip.weapon = genItem(1, { base: 'bow', rarity: 0 });
      player.skills.power = 1;
      player.bar.rmb = 'power';
    }
    player.skillPts = 0;
    // the class's own (every class got the warrior's)
    player.equip.body = genItem(1, { base: STARTER_BODY[cls] || 'body', rarity: 0 });
    player.ptier = { hp_potion: 1, mp_potion: 1 };
    // salvage materials (Iron Scrap, Golden Stones) // the potion size you've reached (bigger bottles are bought from
    // Mira)
    player.mats = { scrap: 0, gstone: 0 };
    this.addToInv(player, genPotion('hp_potion', 4));
    this.addToInv(player, genPotion('mp_potion', 3));
    player.vendor = vendorStock(1, cls);
    if (save) this.restore(player, save);
    this.recalc(player);
    player.hp = player.S.maxHp;
    player.mp = player.S.maxMp;
    return player;
  }

  // time played, counted up to now (called when the character is saved)
  tally(player) {
    const now = Date.now();
    const add = Math.max(0, Math.min(3600, (now - (player.playMark || now)) / 1000));
    player.playMark = now;
    const P = (player.play ||= { total: 0, days: {}, session: 0, last: 0 });
    const day = new Date(now).toISOString().slice(0, 10);
    P.total += add;
    P.session += add;
    P.days[day] = (P.days[day] || 0) + add;
    for (const key of Object.keys(P.days).sort().slice(0, -14)) {
      delete P.days[key];
    }
  }

  // the same up to this moment, without writing it down: the total itself only moves at a save
  secondsPlayed(player) {
    const sinceSave = Math.max(0, Math.min(3600, (Date.now() - player.playMark) / 1000));
    return Math.round(player.play.total + sinceSave);
  }

  // ---- waystones (shared/waystones.js): lit by walking up to one, then travelled between; you wake at the nearest
  wayTouch(player) {
    if (player.zone !== 'town' || player.hp <= 0) return;
    for (const waystone of WAYSTONES) {
      if (
        waystone.id === 'town' ||
        Math.abs(player.x - waystone.x) > WAY.light ||
        Math.abs(player.z - waystone.z) > WAY.light ||
        Math.hypot(player.x - waystone.x, player.z - waystone.z) > WAY.light
      ) {
        continue;
      }
      if (!(player.flags.ways ||= []).includes(waystone.id)) {
        player.flags.ways.push(waystone.id);
        player.dirty = true;
        this.events.push({ e: 'waylit', id: player.id, w: waystone.id });
      }
      // (a "light it" step that began after it was lit counts too: see onStep)
      this.qEvent(player, 'way', { id: waystone.id });
    }
  }

  // where you stand after a journey or on waking: just south of the stone, on open ground
  wayLanding(W) {
    const town = this.grids.town;
    let x = W.x;
    let z = W.z + 1.8;
    if (!walkable(town, x, z)) {
      const [c, r] = toCell(town, x, z);
      const f = nearestFree(town, c, r, 6);
      if (f) [x, z] = cellCenter(town, f[0], f[1]);
    }
    return { x, z };
  }

  wayTravel(player, to) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const W = wayById(to);
    if (player.hp <= 0 || player.zone !== 'town' || !W) return;
    const lit = litWays(player);
    const here = lit.find(w => Math.hypot(player.x - w.x, player.z - w.z) <= WAY.reach);
    if (!here) return deny('Stand at a lit waystone to travel');
    if (!lit.includes(W)) return deny(`You have not lit the waystone at ${W.name}`);
    if (W === here) return;
    if (this.time - player.lastHurt < 4) return deny('You cannot travel in the middle of a fight');
    const at = this.wayLanding(W);
    Object.assign(player, {
      x: at.x,
      z: at.z,
      rot: 0,
      path: [],
      target: null,
      skill: null,
      skillPos: null,
      portal: null,
      pickup: null,
      chest: null,
    });
    // what was chasing you loses you
    for (const entity of this.ents.values()) {
      if (entity.aggro === player.id) entity.aggro = null;
    }
    this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'way', w: W.id });
    this.qEvent(player, 'travel', { to: W.id });
  }

  // dying in the wilds: the nearest lit outpost stone, if it's nearer than the town square
  wakeWay(player, sp) {
    let best = null;
    let distance = Math.hypot(player.x - sp.x, player.z - sp.z);
    for (const W of litWays(player)) {
      if (W.id === 'town') continue;
      const d = Math.hypot(player.x - W.x, player.z - W.z);
      if (d < distance) {
        distance = d;
        best = W;
      }
    }
    return best;
  }

  // ---- saving: everything a character keeps between sessions, and where they were (fights are not kept)
  // where to put a character next time: where they stand; outside the cave mouth if they were in the dungeon (their
  // copy ends when they go); nowhere (the town square) if they quit while dead outside it
  placeOf(player) {
    const DG = dungeonOf(player.zone);
    const inCaveNow = player.dg || !!DG;
    const outside = (DG || CAVE).outside;
    const out = { zone: 'town', x: outside.x, z: outside.z, rot: 0 };
    if (player.hp <= 0) return inCaveNow ? out : null;
    if (inCaveNow) return out;
    return {
      zone: baseZone(player.zone) === 'home' ? 'home' : player.zone,
      x: +player.x.toFixed(2),
      z: +player.z.toFixed(2),
      rot: +(player.rot || 0).toFixed(2),
    }; // your house: its own copy again next time
  }

  serialize(player) {
    this.tally(player);
    return {
      v: SAVE_VERSION,
      pos: this.placeOf(player),
      name: player.name,
      cls: player.cls,
      look: player.look,
      level: player.level,
      xp: Math.floor(player.xp),
      gold: player.gold,
      kills: player.kills,
      record: player.record,
      dry: player.dry || 0,
      play: player.play,
      quests: player.quests,
      qstate: player.qstate,
      flags: player.flags,
      qv: player.qv,
      inv: player.inv,
      equip: player.equip,
      skills: player.skills,
      skv: SKILL_SAVE,
      mem: player.mem || {},
      bar: player.bar,
      skillPts: player.skillPts,
      sockets: player.sockets || {},
      gems: player.gems || {},
      passives: [...player.passives],
      passivePts: player.passivePts,
      attrPick: player.attrPick || {},
      paths: player.paths,
      tree: TREE_VERSION,
      vendor: player.vendor,
      clears: player.clears || {},
      ptier: player.ptier,
      mats: player.mats,
      bounty: this.bountySave(player),
      savedAt: Date.now(),
    };
  }

  restore(player, s) {
    const num = (v, d, lo = 0, hi = 1e9) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
    player.level = num(s.level, 1, 1, 100);
    player.xp = num(s.xp, 0);
    player.gold = num(s.gold, 0);
    player.kills = num(s.kills, 0);
    player.dry = num(s.dry, 0, 0, 1000);
    if (s.play && typeof s.play === 'object') {
      // the session that just ended becomes "last"; a new one starts at 0
      const play = s.play;
      const days = {};
      for (const [key, day] of Object.entries(play.days || {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(day)) days[key] = Math.max(0, day);
      }
      player.play = { total: num(play.total, 0), days, session: 0, last: num(play.session, 0) || num(play.last, 0) };
    }
    if (s.quests && typeof s.quests === 'object') player.quests = { ...s.quests };
    // dungeons cleared (first-clear rewards)
    if (s.clears && typeof s.clears === 'object') {
      player.clears = Object.fromEntries(
        Object.entries(s.clears)
          .filter(([k, v]) => DUNGEONS[k] && Number.isFinite(v))
          .map(([k, v]) => [k, num(v, 0)]),
      );
    }
    player.record = restoreRecord(s.record, player.clears);
    // quests in progress: kills counted so far, for quests that exist and aren't done
    if (s.qstate && typeof s.qstate === 'object') {
      // what its steps handed over (a playtest of all seven builds: Sim.giveStep)
      for (const [key, value] of Object.entries(s.qstate)) {
        if (QUESTS[key] && !player.quests[key] && value && typeof value === 'object') {
          player.qstate[key] = {
            s: num(value.s, 0, 0, QUESTS[key].steps.length),
            n: num(value.n, 0),
            got: Array.isArray(value.got) ? value.got.filter(Number.isInteger) : [],
            ...(value.gave &&
              typeof value.gave === 'object' && {
                gave: {
                  scrap: num(value.gave.scrap, 0),
                  gstone: num(value.gave.gstone, 0),
                  at: Array.isArray(value.gave.at) ? value.gave.at.filter(Number.isInteger) : [],
                },
              }),
          };
        }
      }
    }
    if (player.qstate.armoury) this.restoreArmoury(player, s.qstate.armoury);
    if (s.flags && typeof s.flags === 'object') {
      player.flags = {
        home: !!s.flags.home,
        ways: Array.isArray(s.flags.ways) ? s.flags.ways.filter(way => wayById(way) && way !== 'town') : [],
      };
    }
    // a character from before the questline was rebuilt (QUEST_VERSION 2; again, version 3): they keep their house and
    // stash, and every quest below their level counts as done (main and side), so they pick the story up at their own
    // level. Quests under way start afresh (their steps changed).
    // (a lasting bonus is never given away)
    if (s.qv !== QUEST_VERSION) {
      player.flags.home = true;
      player.quests = {};
      player.qstate = {};
      for (const id of ACT1) {
        if (QUESTS[id].level < player.level && !QUESTS[id].reward.stats) player.quests[id] = true;
      }
    }
    player.qv = QUEST_VERSION;
    // a waystone whose "light it" mission is done is lit (characters caught up past it never walked up to it)
    for (const id of ACT1) {
      if (player.quests[id]) {
        for (const step of QUESTS[id].steps) {
          if (step.type === 'way' && !(player.flags.ways ||= []).includes(step.id)) {
            player.flags.ways.push(step.id);
          }
        }
      }
    }
    if (Array.isArray(s.inv)) {
      player.inv = new Array(INV_SIZE).fill(null);
      s.inv.slice(0, INV_SIZE).forEach((item, index) => {
        if (item && typeof item === 'object') player.inv[index] = restoreItem(item);
      });
    }
    if (s.equip && typeof s.equip === 'object') {
      for (const slot of SLOTS) {
        const item = s.equip[slot];
        player.equip[slot] = item && typeof item === 'object' ? restoreItem(item) : null;
      }
    }
    // gear the class can't wear (new characters of every class were given the warrior's body armour): the untouched
    // starting piece is swapped for the class's own; anything else goes to the bag if there's room
    for (const slot of SLOTS) {
      const item = player.equip[slot];
      if (!item || !item.cls || item.cls === 'any' || item.cls === player.cls) continue;
      if (
        slot === 'body' &&
        item.base === 'body' &&
        !(item.rarity | 0) &&
        (item.lvl | 0) <= 1 &&
        STARTER_BODY[player.cls]
      ) {
        player.equip.body = genItem(1, { base: STARTER_BODY[player.cls], rarity: 0 });
        continue;
      }
      const i = player.inv.indexOf(null);
      if (i >= 0) {
        player.inv[i] = item;
        player.equip[slot] = null;
      }
    }
    // the potion belt: a save from before it may carry more than fits (BELT, plus a worn belt's bonus); the rest are
    // sold for you
    for (const base of ['hp_potion', 'mp_potion']) {
      let have = 0;
      for (let index = 0; index < player.inv.length; index++) {
        const item = player.inv[index];
        if (!item || item.base !== base) continue;
        item.tier = potionTier(item);
        const keep = Math.max(0, Math.min(item.qty, beltCap(player.equip, base) - have));
        if (keep < item.qty) player.gold += sellPrice({ ...item, qty: item.qty - keep });
        have += keep;
        if (keep) item.qty = keep;
        else player.inv[index] = null;
      }
    }
    if (s.mats && typeof s.mats === 'object') {
      player.mats = { scrap: num(s.mats.scrap, 0), gstone: num(s.mats.gstone, 0) };
    }
    this.bountyRestore(player, s.bounty, num); // the bounty board's contracts, from their ids (shared/sim/bounty.js)
    if (s.ptier && typeof s.ptier === 'object') {
      for (const b of ['hp_potion', 'mp_potion']) {
        player.ptier[b] = num(s.ptier[b], 1, 1, POTION_TIERS.length);
      }
    }
    // at least the size you carry
    for (const item of player.inv) {
      if (item?.slot === 'potion') {
        player.ptier[item.base] = Math.max(player.ptier[item.base] || 1, potionTier(item));
      }
    }
    // a skill that was replaced (SKILL_RENAMES: Toxic Bloom became Plague Swarm): its ranks, bar slots, sockets and
    // gems carry over under the new id
    const SK = k => SKILL_RENAMES[k] || k;
    const keyed = o =>
      o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [SK(k), v])) : o;
    s = {
      ...s,
      skills: keyed(s.skills),
      sockets: keyed(s.sockets),
      gems: keyed(s.gems),
      bar:
        s.bar && typeof s.bar === 'object'
          ? Object.fromEntries(Object.entries(s.bar).map(([k, v]) => [k, typeof v === 'string' ? SK(v) : v]))
          : s.bar,
    };
    if (s.skills && typeof s.skills === 'object') {
      player.skills = {};
      for (const [key, skill] of Object.entries(s.skills)) {
        if (ACTIVE[key]?.cls === player.cls) player.skills[key] = num(skill, 1, 1, MAX_RANK);
      }
    }
    if (s.bar && typeof s.bar === 'object') {
      for (const barKey of BAR_KEYS) {
        player.bar[barKey] = player.skills[s.bar[barKey]] ? s.bar[barKey] : null;
      }
    }
    player.skillPts = num(s.skillPts, 0, 0, 200);
    // the passive tree was redone (TREE_VERSION 2): a character from the old one gets every point back to spend afresh;
    // after that, only nodes that no longer exist are refunded
    let lost = 0;
    if (Array.isArray(s.passives)) {
      player.passives = new Set(['root']);
      for (const passive of s.passives) {
        if (passive === 'root') continue;
        if (s.tree === TREE_VERSION && PASSIVES[passive]) player.passives.add(passive);
        else lost++;
      }
    }
    player.passivePts = num(s.passivePts, 0, 0, 200) + lost;
    player.attrPick = {};
    if (s.tree === TREE_VERSION && s.attrPick && typeof s.attrPick === 'object') {
      for (const [key, value] of Object.entries(s.attrPick)) {
        if (player.passives.has(key) && PASSIVES[key]?.kind === 'attr' && ['str', 'dex', 'int'].includes(value)) {
          player.attrPick[key] = value;
        }
      }
    }
    // the v4 tree: a character from an older one gets every point back, a point a level and one for each boss quest
    // done (QUESTS[...].reward.passive), with a note when they next open the game
    if (Array.isArray(s.passives) && s.tree !== TREE_VERSION) {
      player.passives = new Set(['root']);
      player.passivePts = Math.max(0, player.level - 1) + questPassivePts(player.quests);
      if (s.tree) player.treeReset = true;
    }
    // back where they left off: a zone that exists (not a dungeon copy), on walkable ground; if the map has changed
    // under them, the nearest walkable spot; failing that, the town square
    const P = s.pos;
    if (
      P &&
      typeof P === 'object' &&
      ZONES[P.zone] &&
      !ZONES[P.zone].cave &&
      Number.isFinite(P.x) &&
      Number.isFinite(P.z)
    ) {
      const grid = this.grids[P.zone];
      const [c, r] = toCell(grid, P.x, P.z);
      const free = walkable(grid, P.x, P.z) ? [c, r] : nearestFree(grid, c, r, 8);
      if (free) {
        const [x, z] = free[0] === c && free[1] === r ? [P.x, P.z] : cellCenter(grid, free[0], free[1]);
        Object.assign(player, {
          zone: P.zone === 'home' ? homeZone(player) : P.zone,
          x,
          z,
          rot: Number.isFinite(P.rot) ? P.rot : 0,
        });
      }
    }
    // archer skill tree: picks are replayed in order through the same rule as picking, so a bad save can't
    // skip one. A save from before the tree (no `tree`) gets every skill but Power Shot refunded to choose again.
    player.paths = {};
    if (ROOT_SKILL[player.cls]) {
      // (the warrior's tree too, since an old warrior save with skills learned the old way has them refunded)
      if (s.tree && s.paths && typeof s.paths === 'object') {
        for (const pathLevel of PATH_LEVELS) {
          if (canPickPath(player, pathLevel, s.paths[pathLevel])) {
            player.paths[pathLevel] = s.paths[pathLevel];
          }
        }
        // a tree skill that was replaced
        for (const [key, skill] of Object.entries(s.skills || {})) {
          if (!ACTIVE[key]) player.skillPts += Math.max(0, (skill | 0) - 1);
        }
      } else {
        for (const key in player.skills) {
          if (key !== ROOT_SKILL[player.cls]) {
            player.skillPts += player.skills[key];
            delete player.skills[key];
          }
        }
      }
      const picked = new Set(PATH_LEVELS.map(pathLevel => PATHS[pathLevel][player.paths[pathLevel]]).filter(Boolean));
      // rank 1 came free with the pick
      for (const key in player.skills) {
        if (ACTIVE[key].path && !picked.has(key)) {
          player.skillPts += rankRefund(player.skills[key]);
          delete player.skills[key];
        }
      }
      for (const k of picked) {
        player.skills[k] ||= 1;
      }
      // ranks: a save from when skills went to rank 5 is carried over as strong as it was (anything above 5 refunded
      // first)
      if (s.skv !== SKILL_SAVE) {
        for (const key in player.skills) {
          if (player.skills[key] > 5) player.skillPts += player.skills[key] - 5;
          if (player.skills[key] > 1 || ACTIVE[key].path || player.level > 1) {
            player.skills[key] = oldRank(Math.min(5, player.skills[key]));
          }
        }
      }
      // what books had raised a skill to before the tree was reset
      player.mem = {};
      if (s.mem && typeof s.mem === 'object') {
        for (const [key, value] of Object.entries(s.mem)) {
          if (ACTIVE[key]?.cls === player.cls) {
            player.mem[key] = num(value, POINT_RANKS, POINT_RANKS, MAX_RANK);
          }
        }
      }
      for (const barKey of BAR_KEYS) {
        if (!player.skills[player.bar[barKey]]) player.bar[barKey] = null;
      }
    }
    // gem sockets and gems (shared/gems.js): sockets of known skills, gems in open sockets (one of a kind each); a gem
    // that no longer fits goes back to the bag
    player.sockets = {};
    player.gems = {};
    const stray = [];
    if (s.sockets && typeof s.sockets === 'object') {
      for (const [key, socket] of Object.entries(s.sockets)) {
        if (ACTIVE[key]?.cls === player.cls && num(socket, 0, 0, MAX_SOCKETS)) {
          player.sockets[key] = num(socket, 0, 0, MAX_SOCKETS);
        }
      }
    }
    if (s.gems && typeof s.gems === 'object') {
      for (const [key, arr] of Object.entries(s.gems)) {
        if (!Array.isArray(arr)) continue;
        const ok = ACTIVE[key]?.cls === player.cls && !!player.skills[key];
        const out = [null, null];
        // (a gem that doesn't fit the skill any more, or a second shape/element gem: into the bag)
        arr.slice(0, MAX_SOCKETS).forEach((item, index) => {
          item = migrateGem(item);
          if (!isGem(item)) return;
          const g = { ...item, g: num(item.g, 1, 1, 3), qty: 1 };
          if (
            ok &&
            index < (player.sockets[key] | 0) &&
            !out.some(x => x && x.base === g.base) &&
            gemFits(gemId(g), ACTIVE[key]?.kind, ACTIVE[key]?.el, key) &&
            !(gemFam(g) && gemFam(g) !== 'strike' && out.some(x => x && gemFam(x) === gemFam(g)))
          ) {
            out[index] = g;
          } else {
            stray.push(g);
          }
        });
        if (out.some(Boolean)) player.gems[key] = out;
      }
    }
    for (const g of stray) {
      const j = player.inv.indexOf(null);
      if (j >= 0) player.inv[j] = g;
    }
    player.mastery = masteries(player);
    player.vendor = Array.isArray(s.vendor) && s.vendor.length ? s.vendor : vendorStock(player.level, player.cls);
  }

  // ---- the stash (rules in shared/items.js). The server attaches each player to their owner's stash after
  // addPlayer (an account's: 'a:<user>', a guest's own: 'g:<key>'); characters of one account online at once share the
  // same object. Every change bumps `ver` (privateFor sends it again) and pushes a 'stash' event (the server saves).
  attachStash(player, owner, data) {
    let stash = this.stashes.get(owner);
    if (!stash) {
      stash = cleanStash(data);
      this.stashes.set(owner, stash);
    }
    player.stashOwner = owner;
    player.stashSent = 0;
    return stash;
  }

  stashOf(player) {
    return player?.stashOwner ? this.stashes.get(player.stashOwner) || null : null;
  }

  // never the owner: events go to everyone, and a guest's owner holds their save key
  stashChanged(player) {
    const st = this.stashOf(player);
    if (!st) return;
    st.ver++;
    this.events.push({ e: 'stash', id: player.id });
  }

  // when nobody of that owner is online any more: what to save, and the stash leaves memory
  releaseStash(owner) {
    for (const entity of this.ents.values()) {
      if (entity.kind === 'player' && entity.stashOwner === owner) return null;
    }
    const stash = this.stashes.get(owner);
    this.stashes.delete(owner);
    return stash || null;
  }

  removePlayer(id) {
    const entity = this.ents.get(id);
    if (entity?.dg) this.exitCopy(entity);
    this.ents.delete(id);
    for (const entity of [...this.ents.values()]) {
      if (entity.hunt === id) {
        this.ents.delete(entity.id);
        continue;
      }
      if (entity.aggro === id) entity.aggro = null;
      if (entity.kind === 'escort' && entity.owner === id) this.ents.delete(entity.id);
    }
  }

  // the passive tree (v4): take a node next to what you have, or (route) every node on the shortest way to a far one,
  // if you have the points; an attribute node takes the attribute you picked (m.attr), else its region's
  allocPassive(player, m) {
    const have = player.passives;
    const id = m.id;
    let route;
    if (canAllocate(have, id)) {
      route = [id];
    } else if (m.route) {
      route = routeTo(have, id);
    } else {
      route = null;
    }
    if (!route?.length) return;
    if (route.length > player.passivePts) {
      this.events.push({
        e: 'deny',
        id: player.id,
        msg: `That takes ${route.length} passive points; you have ${player.passivePts}`,
      });
      return;
    }
    for (const n of route) {
      have.add(n);
      if (PASSIVES[n].kind === 'attr' && n === id && ['str', 'dex', 'int'].includes(m.attr)) {
        (player.attrPick ||= {})[n] = m.attr;
      }
    }
    player.passivePts -= route.length;
    player.treeReset = false;
    this.recalc(player);
    player.dirty = true;
    this.qEvent(player, 'passive');
    this.events.push({ e: 'passive', id: player.id, n: route.length });
  }

  // give one node back: in town, for gold, and only if everything else you have still joins the medallion without it
  refundPassive(player, m) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const id = m.id;
    if (!player.passives.has(id) || id === 'root') return;
    if (!isSafeSpot(player.zone, player.x)) return deny('Passives can only be refunded in town');
    if (!canRefund(player.passives, id)) {
      return deny('Other passives you have hang on this one: refund those first');
    }
    const cost = refundCost(player);
    if (player.gold < cost) return deny(`Refunding costs ${cost} gold`);
    player.gold -= cost;
    player.passives.delete(id);
    if (player.attrPick) delete player.attrPick[id];
    player.passivePts++;
    this.recalc(player);
    player.dirty = true;
    this.events.push({ e: 'unpassive', id: player.id, cost });
  }

  // the skills' gems (shared/gems.js; s: a Cascade gem reads the skill)
  recalc(player) {
    player.G = {};
    for (const key in player.gems || {}) {
      if (player.gems[key]?.some(Boolean)) player.G[key] = gemMods(player.gems[key], key);
    }
    player.S = computeStats(player, lastingStats(player));
    player.maxHp = player.S.maxHp;
    player.maxMp = player.S.maxMp;
    player.maxSt = player.S.maxSt;
    player.hp = Math.min(player.hp ?? player.maxHp, player.maxHp);
    player.mp = Math.min(player.mp ?? player.maxMp, player.maxMp);
    player.st = Math.min(player.st ?? player.maxSt, player.maxSt);
    player.dirty = true;
  }

  // potions go on the belt: at most BELT of each kind (any sizes together), more with a belt worn (beltCap). Returns
  // true when all of it went in; 'part' when only some did (the rest stays in `it`, which then holds what's left over);
  // false when none did
  addToInv(player, item) {
    if (item.slot === 'potion') {
      const room = beltCap(player.equip, item.base) - this.potCount(player, item.base);
      if (room <= 0) return false;
      const n = Math.min(item.qty, room);
      const st = player.inv.find(x => x && x.base === item.base && potionTier(x) === potionTier(item));
      if (st) {
        st.qty += n;
      } else {
        const i = player.inv.indexOf(null);
        if (i < 0) return false;
        player.inv[i] = { ...item, qty: n, uid: item.qty > n ? item.uid + 'b' : item.uid };
      }
      player.dirty = true;
      if (n < item.qty) {
        item.qty -= n;
        return 'part';
      }
      return true;
    }
    if (item.slot === 'stone' || item.slot === 'socket' || item.slot === 'book') {
      // crafting stones and gem sockets: onto the stacks of that kind you have (up to the cap each), then into empty
      // cells
      const total = item.qty;
      let CAP;
      if (item.slot === 'stone') {
        CAP = STONE_STACK;
      } else if (item.slot === 'book') {
        CAP = BOOK_STACK;
      } else {
        CAP = SOCKET_STACK;
      }
      for (const x of player.inv) {
        if (x && x.slot === item.slot && x.base === item.base && x.qty < CAP && item.qty > 0) {
          const n = Math.min(item.qty, CAP - x.qty);
          x.qty += n;
          item.qty -= n;
        }
      }
      while (item.qty > 0) {
        const i = player.inv.indexOf(null);
        if (i < 0) break;
        const n = Math.min(item.qty, CAP);
        player.inv[i] = { ...item, qty: n, uid: item.uid + (item.qty > n ? 's' + i : '') };
        item.qty -= n;
      }
      if (item.qty < total) player.dirty = true;
      if (item.qty <= 0) return true;
      return item.qty < total ? 'part' : false;
    }
    const i = player.inv.indexOf(null);
    if (i < 0) return false;
    player.inv[i] = item;
    player.dirty = true;
    return true;
  }

  potCount(player, base) {
    return player.inv.reduce((a, x) => a + (x && x.base === base ? x.qty : 0), 0);
  }

  // a potion found or given comes in your size: the biggest bottle of that kind you've bought (p.ptier)
  retier(player, item) {
    if (item?.slot !== 'potion' || !player?.ptier) return item;
    const t = player.ptier[item.base] || 1;
    if (potionTier(item) !== t) {
      Object.assign(item, genPotion(item.base, item.qty, t), { uid: item.uid });
    }
    return item;
  }

  canHurt(a, target) {
    // PvP only between flagged players outside the walls
    // the people you escort are never targets for players
    if (target?.kind === 'escort') return false;
    if (!target || target === a || target.hp <= 0 || target.zone !== a.zone) return false;
    if (target.kind !== 'player') return a.kind === 'player';
    // never your own party (shared/sim/party.js)
    if (this.sameParty(a, target)) return false;
    return a.kind === 'player' && a.pvp && target.pvp && !isSafeSpot(a.zone, a.x) && !isSafeSpot(target.zone, target.x);
  }
}
