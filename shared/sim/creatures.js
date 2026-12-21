// Treasure chests, creatures (spawning, levels), test commands (devCmd) and the town portal.
// Part of the Sim (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim and they
// call each other and the rest of it as before.
import { PARTY } from './party.js';
import { GEMS, SOCKET_STACK, genGem, genSocket, pickGem, gemFits, gemLive, liveGrades } from '../gems.js';
import { ACTIVE, P_RANK } from '../skills.js';
import { bookDrops, genBook } from '../books.js';
import { CHEST_RULES, chestLoot } from '../chests.js';
import { BOUNTY } from '../bounty.js';
import { CAVE, DUNGEONS, dungeonOf } from '../dungeon.js';
import { STONES, STONE_STACK, genItem, genStone, greyMul } from '../items.js';
import { cellCenter, nearestFree, toCell, walkable } from '../path.js';
import { ACT1, QUESTS } from '../quests.js';
import { addToRecord } from '../records.js';
import { DAY, ZONES, regionAt } from '../world.js';
import {
  BOSS_GROW,
  COLOSSUS,
  ENEMY,
  ENEMY_EASE,
  ENEMY_GROW,
  ENEMY_HP,
  WILD_ELITE_GROW,
  WILD_GROW,
  KILL_XP,
  gearMul,
  lateMul,
  DUNGEON_XP,
  SCALE_NEAR,
  TP,
  inTownWalls,
  rnd,
} from './common.js';

export class CreaturesPart {
  // ------------------------------------------------------------ treasure chests
  addChest(c) {
    const id = 'c' + this.nextId++;
    this.chests.set(id, { id, open: false, t: 0, rot: Math.random() * Math.PI * 2, ...c });
    this.chestVer++;
    return id;
  }

  placeWildChest() {
    const live = [...this.chests.values()].filter(chest => chest.zone === 'town');
    let free = this.chestSpots.filter(chestSpot =>
      live.every(c => Math.hypot(c.x - chestSpot.x, c.z - chestSpot.z) >= CHEST_RULES.apart),
    );
    // at least two of the raiders' iron-bound war chests always stand somewhere ("The Stolen Carts" asks for two, and
    // with 16 chests drawn at random from 91 spots there were sometimes none)
    if (live.filter(c => c.kind === 'iron' && !c.open).length < 2 && free.some(s => s.kind === 'iron')) {
      free = free.filter(s => s.kind === 'iron');
    }
    if (!free.length) return;
    const s = free[Math.floor(Math.random() * free.length)];
    this.addChest({ zone: 'town', x: s.x, z: s.z, kind: s.kind });
  }

  // a few chambers of a new cave copy hold an iron-bound chest, different ones each run (not the mouth, not the
  // throne). A dungeon with chest spots of its own (`chests`, placed in /editor) has a chest on every one of them
  // instead.
  caveChests(D) {
    const dungeon = DUNGEONS[D.key] || CAVE;
    if (dungeon.chests?.length) {
      for (const chest of dungeon.chests) {
        this.addChest({ zone: D.zone, x: chest.x, z: chest.z, kind: chest.kind || 'iron', dg: D.id });
      }
      return;
    }
    const rooms = dungeon.rooms
      .filter(r => r !== dungeon.rooms[0] && !r.arena && r.id !== 'throne')
      .sort(() => Math.random() - 0.5)
      .slice(0, CHEST_RULES.cave);
    for (const r of rooms) {
      for (let k = 0; k < 60; k++) {
        const a = Math.random() * Math.PI * 2;
        const d = r.r * (0.35 + Math.random() * 0.35);
        const x = +(r.x + Math.cos(a) * d).toFixed(1);
        const z = +(r.z + Math.sin(a) * d).toFixed(1);
        if (dungeon.inside(x, z, 1.4) && walkable(this.grids[D.zone], x, z)) {
          this.addChest({ zone: D.zone, x, z, kind: 'iron', dg: D.id });
          break;
        }
      }
    }
  }

  openChest(player, creature) {
    const guard = [...this.ents.values()].find(
      entity =>
        entity.kind !== 'player' &&
        entity.kind !== 'escort' &&
        entity.hp > 0 &&
        entity.zone === creature.zone &&
        Math.hypot(entity.x - creature.x, entity.z - creature.z) < CHEST_RULES.guard,
    );
    if (guard) {
      this.events.push({ e: 'deny', id: player.id, msg: 'Guarded: clear the camp first' });
      return;
    }
    creature.open = true;
    creature.t = CHEST_RULES.linger;
    this.chestVer++;
    addToRecord(player, 'chests');
    this.qEvent(player, 'chest', {
      region: creature.dg ? null : regionAt(creature.x, creature.z)?.id,
      kind: creature.kind,
    }); // quests: chests opened (in a region of the wilds)
    // personal loot: each party member near has their own roll, as for a kill (shared/sim/combat.js)
    const near = this.partyNear(player);
    const n = near.length;
    const share = n > 1 ? (1 + PARTY.bonus * (n - 1)) / n : 1;
    let k = 0;
    for (const q of near) {
      if (share < 1 && Math.random() >= share) continue;
      // a chest in the wilds is the level of its area (the top of the region's range); 5+ levels below you it gives far
      // less, at that level (GREY, shared/items.js). Outside every region, and in a dungeon copy, it is at your level.
      const area = creature.dg ? null : regionAt(creature.x, creature.z);
      const grey = area ? greyMul(q.level, area.lvl[1]) : 1;
      let L;
      if (creature.dg) {
        L = this.dungeons.get(creature.dg)?.level ?? q.level;
      } else if (grey < 1) {
        L = area.lvl[1];
      } else {
        L = q.level;
      }
      const drops = chestLoot(creature.kind, L, { mf: q.S.mf, gf: q.S.gf, cls: q.cls, grey });
      // salvage materials
      if (Math.random() < grey) {
        if (creature.kind === 'iron') {
          drops.push(...this.matDrops(L, [3, 6], 0.1));
        } else if (Math.random() < 0.6) drops.push(...this.matDrops(L, [2, 4], 0));
      }
      drops.push(...bookDrops(creature.kind, q)); // now and then a skill book (shared/books.js)
      // potions in their size
      for (const drop of drops) {
        this.retier(q, drop.item);
      }
      // spilled in a fan in front of the lid (each player's a little further out)
      drops.forEach((drop, index) => {
        const a = creature.rot + (index - (drops.length - 1) / 2) * 0.55;
        const r = 1.1 + (index % 2) * 0.35 + k * 0.7;
        this.dropLoot(creature.zone, creature.x + Math.sin(a) * r, creature.z + Math.cos(a) * r, {
          ...drop,
          own: q.id,
        });
      });
      k++;
    }
    this.events.push({
      e: 'chestopen',
      id: player.id,
      cid: creature.id,
      x: creature.x,
      z: creature.z,
      k: creature.kind,
    });
  }

  tickChests(dt) {
    for (const chest of this.chests.values()) {
      if (chest.open && (chest.t -= dt) <= 0) {
        this.chests.delete(chest.id);
        this.chestVer++;
        if (!chest.dg) {
          this.chestDue.push(
            this.time + CHEST_RULES.respawn[0] + Math.random() * (CHEST_RULES.respawn[1] - CHEST_RULES.respawn[0]),
          );
        }
      }
    }
    for (let index = this.chestDue.length - 1; index >= 0; index--) {
      if (this.time >= this.chestDue[index]) {
        this.chestDue.splice(index, 1);
        this.placeWildChest();
      }
    }
  }

  // ------------------------------------------------------------ enemies
  spawnEnemy(s, zone = 'town', dg = null) {
    const id = 'e' + this.nextId++;
    const e = { id, kind: s.kind, spawn: s, zone, home: { x: s.x, z: s.z }, hitQ: [], dg };
    this.ents.set(id, e);
    this.resetEnemy(e);
    return e;
  }

  resetEnemy(e) {
    e.tactics = null;
    e.combo = 0;
    e.lastDouble = false;
    e.swungAt = null;
    e.repathT = 0;
    const enemy = ENEMY[e.kind];
    const spawn = e.spawn;
    const lvl = Math.round(rnd(spawn.lvl[0], spawn.lvl[1]));
    Object.assign(e, {
      name: enemy.name,
      x: spawn.x,
      z: spawn.z,
      rot: Math.random() * 6.28,
      maxHp: 0,
      path: [],
      state: 'idle',
      atkCd: 0,
      aggro: null,
      wanderT: rnd(1, 5),
      respawnT: 0,
      speed: enemy.speed,
      def: enemy,
      returning: false,
      slowT: 0,
      roarT: 0,
      fx: null,
      scaleT: 0,
      sk: null,
      bs: null,
      howlT: 0,
      atkMul: null,
      rageT: 0,
      lastHurt: -99,
    }); // (sk, bs: its skill and its boss fight start afresh when it comes back)
    // a hunted creature keeps its name when it comes back (shared/sim/bounty.js)
    this.setLevel(e, lvl);
    if (e.huntName) e.name = e.huntName;
  }

  // a creature's level and everything that follows from it; its life keeps the same share of the new maximum
  setLevel(creature, lvl) {
    // (hunt: a bounty's named creature)
    const d = creature.def;
    let G;
    if (d.boss || d.mini) {
      G = BOSS_GROW;
    } else if (creature.dg) {
      G = ENEMY_GROW;
    } else if (d.elite) {
      G = WILD_ELITE_GROW;
    } else {
      G = WILD_GROW;
    }
    const m =
      (1 + G.hp * (lvl - 1) + (G.hp2 || 0) * (lvl - 1) ** 2) *
      ENEMY_HP *
      (d.still ? 1 : ENEMY_EASE.hp * gearMul(lvl)) *
      lateMul(lvl);
    /* (gearMul: fighters only, not Rift Stones or pillars) */ const maxHp = Math.round(
      d.hp * m * (creature.hunt ? BOUNTY.hunt.hp : 1),
    );
    const frac = creature.maxHp ? creature.hp / creature.maxHp : 1;
    Object.assign(creature, {
      level: lvl,
      maxHp,
      hp: frac <= 0 ? creature.hp : Math.max(1, Math.round(maxHp * frac)),
      armor: ENEMY_GROW.armor * lvl,
      dmgMul:
        (1 + G.dmg * (lvl - 1)) * ENEMY_EASE.dmg * lateMul(lvl) * gearMul(lvl) * (creature.hunt ? BOUNTY.hunt.dmg : 1),
      xp: Math.round(d.xp * (1 + 0.25 * (lvl - 1)) * KILL_XP * (creature.dg ? DUNGEON_XP : 1)),
    }); // (a quarter in a dungeon copy: DUNGEON_XP)
  }

  // Fixed zone levels: the creatures of the wilds keep the levels of their spawn spots (1 near the gate up to 15 far
  // out, `lvl` in shared/maps/town.json), so a party of a level 10 and a level 20 fights the same creature, whoever
  // hits first. Only a wild Rift Stone still takes the level of the nearest player within SCALE_NEAR m (and of whoever
  // starts on it), its waves with it. Dungeon copies have their own level (the party's highest: dungeons.js).
  // Experience follows the gap between a creature and you (xpFor, shared/sim/party.js). Before, every wild creature
  // scaled like the stones do.
  scaleTo(e, who) {
    if (e.dg || !who || !e.def.stone) return;
    // an escort fights at its owner's level
    let p;
    if (who.kind === 'player') {
      p = who;
    } else if (who.owner) {
      p = this.ents.get(who.owner);
    } else {
      p = null;
    }
    if (!p || p.kind !== 'player') return;
    const lvl = Math.max(1, p.level + (e.spawn.up ?? (e.def.elite ? 1 : 0)));
    if (lvl !== e.level) this.setLevel(e, lvl);
  }

  // test commands (RAVENHOLD_DEV=1 only): tp x z, tough (lots of life), gold (+100,000), clear (kill every monster in
  // your cave copy but the boss), boss (kill the boss), die, time h (set the hour), item r base [lvl] [set], xp n
  devCmd(player, m) {
    if (m.c === 'tp') {
      Object.assign(player, { x: +m.x, z: +m.z, path: [] });
    } else if (m.c === 'stone') {
      // go to the nearest Rift Stone
      const st = [...this.ents.values()]
        .filter(entity => entity.def?.stone && entity.zone === player.zone && entity.hp > 0)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
      if (st) Object.assign(player, { x: st.x - 6, z: st.z, path: [], target: null });
    } else if (m.c === 'tough') {
      player.maxHp = player.hp = 50000;
    }
    // every cooldown cleared (a second Storm Rod for the camera)
    if (m.c === 'cd') {
      player.cds = {};
      player.atkCd = 0;
      return;
    } else if (m.c === 'gold') {
      player.gold += 100000;
      player.dirty = true;
    } else if (m.c === 'clear') {
      for (const entity of [...this.ents.values()]) {
        if (entity.dg && entity.dg === player.dg && entity.hp > 0 && !entity.def?.boss && entity.kind !== 'player') {
          this.damage(entity, 1e9, player);
        }
      }
    } else if (m.c === 'time') {
      // set the hour for everyone
      this.dayShift = (this.dayShift || 0) + ((((+m.h / 24 - this.dayPhase()) % 1) + 1) % 1) * DAY.len;
    } else if (m.c === 'wyrd' || m.c === 'stones') {
      // crafting stones for testing: k kind (wyrd, graft, hollow, crown, seal), n of them
      const k = STONES[m.k] ? m.k : 'wyrd';
      for (let n = Math.min(+m.n || 10, 5000); n > 0; n -= STONE_STACK) {
        this.addToInv(player, genStone(k, Math.min(n, STONE_STACK)));
      }
      player.dirty = true;
    } else if (m.c === 'item') {
      let item;
      let n = 0;
      do {
        item = genItem(+m.lvl || player.level, { rarity: +m.r || 0, base: m.base, cls: player.cls, leg: m.leg });
      } while (m.set && (m.set === 1 ? !item.set : item.set !== m.set) && ++n < 200);
      if (+m.up) item.up = Math.min(9, +m.up);
      this.addToInv(player, item);
      player.dirty = true;
    }
    // an item for testing (set: 1 = keep rolling until a set piece, or a set's id; leg: a Legendary's id; up: forged
    // to +N)
    else if (m.c === 'xp') {
      // levels, for testing
      this.giveXp(player, Math.max(0, +m.n || 0));
    } else if (m.c === 'gem') {
      // skill gems for testing: k kind, g grade, n of them
      const id = GEMS[m.k] ? m.k : pickGem();
      for (let index = 0; index < Math.min(+m.n || 1, 20); index++) {
        this.addToInv(player, genGem(id, +m.g || 1));
      }
      player.dirty = true;
    } else if (m.c === 'gemkit') {
      // every gem in play that fits a skill of your class, at every grade in play, and a stack of each socket
      const mine = Object.entries(ACTIVE).filter(([, A]) => A.cls === player.cls);
      const n = mine.length;
      for (const id of Object.keys(GEMS)) {
        if (gemLive(id) && mine.some(([s, A]) => gemFits(id, A.kind, A.el, s))) {
          for (const g of liveGrades()) {
            this.addToInv(player, genGem(id, g));
          }
        }
      }
      this.addToInv(player, genSocket(1, Math.min(n, SOCKET_STACK)));
      this.addToInv(player, genSocket(2, Math.min(n, SOCKET_STACK)));
      player.dirty = true;
    } else if (m.c === 'book') {
      // skill books for testing: s the skill, n how many
      const s = ACTIVE[m.s] ? m.s : player.bar.rmb;
      if (s) {
        this.addToInv(player, genBook(s, +m.n || 1));
        player.dirty = true;
      }
    } else if (m.c === 'rank') {
      // a skill's rank (or every skill's), for testing: s, r (11-20 = M1-M10, 21 = P)
      for (const s of m.s ? [m.s] : Object.keys(player.skills)) {
        if (player.skills[s]) player.skills[s] = Math.max(1, Math.min(P_RANK, +m.r || 1));
      }
      player.dirty = true;
    } else if (m.c === 'socket') {
      // gem sockets for testing: n 1|2, q how many
      this.addToInv(player, genSocket(+m.n === 2 ? 2 : 1, Math.min(+m.q || 1, SOCKET_STACK)));
      player.dirty = true;
    } else if (m.c === 'dungeon') {
      // straight into a fresh copy: dungeon [cave|glacier] [lvl]
      const key = DUNGEONS[m.k] ? m.k : 'glacier';
      const level = player.level;
      if (+m.lv) {
        player.level = Math.max(player.level, +m.lv);
        this.recalc(player);
      }
      this.enterDungeon(player, key);
      if (+m.lv && level !== player.level) player.dirty = true;
    } else if (m.c === 'room') {
      // room <id>: jump to a room of the dungeon you're in
      const DG = dungeonOf(player.zone);
      const r = DG?.rooms.find(q => q.id === m.r) || DG?.polys?.find(polygon => polygon.id === m.r);
      if (r) {
        Object.assign(player, { x: r.x, z: r.z + Math.min(2, r.r * 0.3), path: [] });
      } else {
        this.events.push({
          e: 'deny',
          id: player.id,
          msg: DG ? 'Rooms: ' + [...DG.rooms, ...(DG.polys || [])].map(q => q.id).join(' ') : 'Not in a dungeon',
        });
      }
    } else if (m.c === 'pack') {
      const near = [...this.ents.values()]
        .filter(
          entity =>
            entity.kind !== 'player' &&
            entity.kind !== 'escort' &&
            entity.hp > 0 &&
            entity.zone === player.zone &&
            !entity.def?.stone &&
            (!m.k || entity.kind === m.k),
        )
        .sort((a, b) => Math.hypot(a.x - +m.x, a.z - +m.z) - Math.hypot(b.x - +m.x, b.z - +m.z))
        .slice(0, Math.min(+m.n || 3, 8));
      if (m.alone) {
        for (const entity of [...this.ents.values()]) {
          if (
            entity.kind !== 'player' &&
            entity.kind !== 'escort' &&
            !near.includes(entity) &&
            entity.zone === player.zone &&
            !entity.def?.stone &&
            Math.hypot(entity.x - +m.x, entity.z - +m.z) < 45
          ) {
            this.ents.delete(entity.id);
          }
        }
      }
      // (alone: the other creatures round there gone until a restart) the nearest n creatures, hard to kill, gathered
      // at (x, z): a target for filming skills (tools/film-skills.mjs)
      near.forEach((e, index) => {
        const a = index * 2.4;
        const r = index ? 1.3 + 0.25 * index : 0;
        Object.assign(e, {
          x: +m.x + Math.sin(a) * r,
          z: +m.z + Math.cos(a) * r,
          hp: 1e6,
          maxHp: 1e6,
          fx: null,
          path: [],
          aggro: player.id,
          returning: false,
          atkCd: 1.5,
          sk: { cd: 99, cast: null },
          state: 'idle',
          home: { x: +m.x, z: +m.z },
        });
        if (m.slow) e.def = { ...e.def, speed: +m.slow };
      });
    } else if (m.c === 'killnear') {
      // clear a camp, for testing chests
      for (const entity of [...this.ents.values()]) {
        if (
          entity.kind !== 'player' &&
          entity.kind !== 'escort' &&
          entity.hp > 0 &&
          entity.zone === player.zone &&
          Math.hypot(entity.x - player.x, entity.z - player.z) < (+m.r || 8)
        ) {
          this.damage(entity, 1e9, player);
        }
      }
    } else if (m.c === 'runes') {
      // all three Frost Runes
      const D = player.dg && this.dungeons.get(player.dg);
      if (D?.ob) {
        for (let index = D.ob.runes; index < DUNGEONS[D.key].minis.length; index++) {
          this.takeRune(player);
        }
      }
    } else if (m.c === 'mini') {
      const D = player.dg && this.dungeons.get(player.dg);
      const M = D && DUNGEONS[D.key].minis?.find(q => q.id === m.m); // beside a guardian: mini matron|warden|herald
      if (M) {
        const entity =
          [...this.ents.values()].find(entity => entity.dg === D.id && entity.mini === M.id && entity.hp > 0) || M;
        const angle = Math.atan2(M.x - 800, M.z - 6);
        const grid = this.grids[player.zone];
        const [c, r] = toCell(grid, entity.x - Math.sin(angle) * 5, entity.z - Math.cos(angle) * 5);
        const f = nearestFree(grid, c, r, 12);
        if (f) {
          const [x, z] = cellCenter(grid, f[0], f[1]);
          Object.assign(player, { x, z, path: [] });
        }
      }
    } else if (m.c === 'hp') {
      // set a boss's or guardian's life: hp {k, f}
      const D = player.dg && this.dungeons.get(player.dg);
      for (const entity of this.ents.values()) {
        if (
          entity.kind !== 'player' &&
          entity.dg === D?.id &&
          entity.hp > 0 &&
          (entity.def?.boss || entity.def?.mini) &&
          (!m.k || entity.kind === m.k || entity.mini === m.k)
        ) {
          entity.hp = Math.max(1, Math.round(entity.maxHp * (+m.f || 0.5)));
        }
      }
    } else if (m.c === 'phase') {
      // the Colossus to a phase: phase {n: 1|2|3}
      const D = player.dg && this.dungeons.get(player.dg);
      const boss = D?.boss;
      if (boss && boss.hp > 0) {
        boss.hp = Math.round(boss.maxHp * ({ 1: 0.95, 2: 0.55, 3: 0.25 }[m.n] || 0.95));
      }
    } else if (m.c === 'enrage') {
      // the Colossus about to rage
      const e = player.dg && this.dungeons.get(player.dg)?.boss;
      if (e?.bs) e.bs.fightT = COLOSSUS.ENRAGE_T - 1;
    } else if (m.c === 'act1') {
      // test: as if Act 1 were finished
      for (const id of ACT1) {
        if (QUESTS[id].chapter < 5 && !QUESTS[id].deed && !QUESTS[id].reward.stats) {
          player.quests[id] = true;
          delete player.qstate[id];
        }
      }
      player.dirty = true;
      this.events.push({ e: 'deny', id: player.id, msg: 'Act 1 marked done' });
    } else if (m.c === 'braziers') {
      // light every brazier in your copy
      const D = player.dg && this.dungeons.get(player.dg);
      if (D?.ob) D.ob.br.forEach((_, index) => this.lightBrazier(D, index));
    } else if (m.c === 'chests') {
      const near = [...this.chests.values()]
        .filter(chest => chest.zone === player.zone)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
      this.events.push({
        e: 'deny',
        id: player.id,
        msg: near
          .slice(0, 3)
          .map(c => `${c.kind} ${c.x},${c.z}`)
          .join(' | '),
      });
    } else if (m.c === 'die') {
      player.hp = 1;
      this.damage(player, 1e9, null);
    } else if (m.c === 'boss') {
      for (const entity of [...this.ents.values()]) {
        if (entity.dg && entity.dg === player.dg && entity.hp > 0 && entity.def?.boss) {
          this.damage(entity, 1e9, player);
        }
      }
    }
  }

  // the time of day, 0 (midnight) to 1, for everyone (DAY in shared/world.js); from the wall clock, so a restart keeps
  // it
  dayPhase() {
    const t = Date.now() / 1000 + (this.dayShift || 0);
    return (((t % DAY.len) + DAY.len) % DAY.len) / DAY.len;
  }

  // ------------------------------------------------------------ town portal (TP above)
  startTownPortal(player) {
    if (player.hp <= 0 || player.tpCast > 0) return;
    if (inTownWalls(player)) {
      return this.events.push({ e: 'deny', id: player.id, msg: 'You are already in town' });
    }
    Object.assign(player, {
      tpCast: TP.cast,
      path: [],
      target: null,
      skill: null,
      skillPos: null,
      portal: null,
      pickup: null,
    });
    this.events.push({ e: 'tpcast', id: player.id, t: TP.cast });
  }

  cancelTownPortal(player, why) {
    player.tpCast = 0;
    this.events.push({ e: 'tpcancel', id: player.id, why });
  }

  // the cast is done: a portal where you stand, its other end on the town square, and you step through
  openTownPortal(player) {
    // one portal at a time
    player.tpCast = 0;
    if (player.tp) this.closeTownPortal(player);
    const used = new Set(
      [...this.ents.values()]
        .filter(entity => entity.kind === 'player' && entity.tp && entity !== player)
        .map(entity => entity.tp.slot),
    );
    const town = this.grids.town;
    const spawn = ZONES.town.spawn;
    let slot = 0;
    while (used.has(slot) && slot < 11) {
      slot++;
    }
    const a = (slot / 12) * Math.PI * 2;
    let home = { x: spawn.x + Math.sin(a) * TP.ring, z: spawn.z + Math.cos(a) * TP.ring };
    if (!walkable(town, home.x, home.z)) {
      const [c, r] = toCell(town, home.x, home.z);
      const f = nearestFree(town, c, r, 6);
      if (f) {
        const [x, z] = cellCenter(town, f[0], f[1]);
        home = { x, z };
      }
    }
    player.tp = {
      slot,
      from: { zone: player.zone, x: player.x, z: player.z, dg: player.dg || null },
      home,
      t: TP.life,
    };
    // a step out of it, towards the square
    const out = { x: home.x + (spawn.x - home.x) * 0.35, z: home.z + (spawn.z - home.z) * 0.35 };
    Object.assign(player, {
      zone: 'town',
      x: out.x,
      z: out.z,
      rot: Math.atan2(spawn.x - home.x, spawn.z - home.z),
      path: [],
      target: null,
      skill: null,
      portal: null,
      pickup: null,
    });
    this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'tp' });
    this.qEvent(player, 'tut', { k: 'portal' });
  }

  // through the town end: back where you were (a dungeon copy that has ended closes the portal instead)
  useTownPortal(player) {
    const T = player.tp;
    const from = T.from;
    player.portal = null;
    player.tp = null;
    if (from.dg && (!this.dungeons.has(from.dg) || player.dg !== from.dg)) {
      this.events.push({ e: 'deny', id: player.id, msg: 'The way back has closed' });
      return;
    }
    Object.assign(player, { zone: from.zone, x: from.x, z: from.z, path: [], target: null, skill: null, pickup: null });
    this.events.push({ e: 'portal', id: player.id, zone: from.zone, via: 'tpback' });
  }

  closeTownPortal(player) {
    if (!player.tp) return;
    const from = player.tp.from;
    player.tp = null;
    if (from.dg && player.dg === from.dg && player.zone !== from.zone) this.exitCopy(player);
  }
}
