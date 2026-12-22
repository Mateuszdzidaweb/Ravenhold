// The dungeons: private copies, Rift Stones, the glacier's gates and braziers, the guardians and bosses, their loot.
// Part of the Sim (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim and they
// call each other and the rest of it as before.
import { CAVE, DUNGEONS, baseZone, dungeonOf } from '../dungeon.js';
import { windUp, impact, iceTargets, candleTargets, chargeEnd } from './boss-tactics.js';
import { repositionCaster } from './enemy-tactics.js';
import { GATE_HINT, gateCovers } from '../glacier.js';
import { LEGENDARIES, STONE_DROP, dropLevel, genItem, genPotion, greyMf, greyMul, stoneDrops } from '../items.js';
import { gemDrops } from '../gems.js';
import { cellCenter, lineOfSight, toCell, walkable } from '../path.js';
import { addToRecord } from '../records.js';
import { RIFT } from '../rift.js';
import { AGENT_RADIUS, CELL, DECOR, ENEMY_SPAWNS, PORTALS, ZONES } from '../world.js';
import { ENEMY } from '../bestiary.js';
import { ARROW, CANDLE, COLOSSUS, PILLAR_REGROW, RIME } from './boss-rules.js';
import { dist, rnd } from './maths.js';

// How often a guardian and a boss drop their own Legendary (`boss` in LEGENDARIES).
const BOSS_LEG_CHANCE = { mini: 0.1, boss: 0.15 };
const FIRST_CLEAR_XP = 2100;

export class DungeonsPart {
  // ------------------------------------------------------------ the dungeons (shared/dungeon.js, DUNGEONS)
  // Going in makes a private copy of the dungeon for that player: zone '<key>~<n>' ('cave~3', 'glacier~7'; only the
  // plain key to the client, see server.js), its monsters at the player's level, none of which come back. In the Hollow
  // Deep, kill them all and the boss rises. A dungeon with a minimum level turns away anyone below it.
  // A party (docs/design/social.md) shares one copy: a member going in joins the copy another member holds, and its
  // creatures grow 60% more life for each member that comes in (partyCopy, joinCopy). A copy made for a party is at the
  // level of its highest member here.
  enterDungeon(player, key = 'cave') {
    const dungeon = DUNGEONS[key];
    if (!dungeon) return;
    if (player.level < (dungeon.minLevel || 1)) {
      this.events.push({ e: 'deny', id: player.id, msg: `${dungeon.name} is for level ${dungeon.minLevel} and up` });
      return;
    }
    const shared = this.partyCopy(player, key);
    // a portal into an old copy goes with it
    if (player.tp?.from.dg && player.tp.from.dg !== shared?.id) this.closeTownPortal(player);
    if (player.dg && player.dg !== shared?.id) this.exitCopy(player);
    if (shared) return this.joinCopy(player, shared);
    const mates = (this.partyOf?.(player.id) || []).map(i => this.ents.get(i)).filter(q => q?.kind === 'player');
    const id = ++this.dgSeq;
    const zone = key + '~' + id;
    const L = Math.max(player.level, ...mates.map(mate => mate.level));
    for (const pack of dungeon.packs) {
      for (const [x, z] of pack.pts) {
        this.spawnEnemy(
          { kind: pack.kind, x, z, lvl: [L + (pack.up || 0), L + (pack.up || 0)], pack: pack.pack + '~' + id },
          zone,
          id,
        );
      }
    }
    const D = {
      id,
      key,
      owner: player.id,
      members: new Set([player.id]),
      zone,
      level: L,
      total: dungeon.total,
      killed: 0,
      phase: dungeon.rule === 'gates' ? 'wall' : dungeon.boss ? 'clear' : 'explore',
      boss: null,
    };
    this.dungeons.set(id, D);
    // its own walkable grid, with the gates closed
    if (dungeon.gates) this.gateGrid(D);
    if (dungeon.braziers) {
      D.ob = {
        br: dungeon.braziers.map(() => 0),
        open: {},
        runes: 0,
        minis: Object.fromEntries((dungeon.minis || []).map(M => [M.id, 0])),
      };
    }
    this.caveChests(D);
    // the guardians; the boss wakes when his seal opens (openGate)
    if (dungeon.minis) this.spawnMinis(D);
    // Rift Stones in this run
    for (let index = 0; index < (RIFT.dungeon[key] || 0); index++) {
      this.placeStone(zone, D);
    }
    this.putInCopy(player, D);
  }

  putInCopy(player, D) {
    const dungeon = DUNGEONS[D.key];
    Object.assign(player, {
      zone: D.zone,
      x: dungeon.start.x,
      z: dungeon.start.z,
      rot: Math.PI / 2,
      path: [],
      target: null,
      skill: null,
      portal: null,
      pickup: null,
      dg: D.id,
    });
    this.events.push(
      { e: 'portal', id: player.id, zone: D.zone },
      { e: 'dgstart', id: player.id, n: dungeon.total, dk: D.key },
    );
    this.dungeonProgress(player);
  }

  // the copy of this dungeon a party member of p's holds, if any
  partyCopy(player, key) {
    for (const i of this.partyOf?.(player.id) || []) {
      if (i === player.id) continue;
      const dungeon = this.dungeons.get(this.ents.get(i)?.dg);
      if (dungeon?.key === key) return dungeon;
    }
    return null;
  }

  // a party member comes into the copy: the creatures still standing grow tougher (60% more life per member)
  joinCopy(player, D) {
    if (!D.members.has(player.id)) {
      const size = D.members.size;
      const f = (1 + 0.6 * size) / (1 + 0.6 * (size - 1));
      D.members.add(player.id);
      for (const entity of this.ents.values()) {
        if (entity.dg === D.id && entity.kind !== 'player' && entity.hp > 0 && !entity.def?.stone) {
          entity.maxHp = Math.round(entity.maxHp * f);
          entity.hp = Math.round(entity.hp * f);
        }
      }
    }
    if (player.zone === D.zone) {
      player.dg = D.id;
      return;
    }
    this.putInCopy(player, D);
  }

  // a member is done with the copy (left it, died out of it, logged off, their portal back closed): it ends with the
  // last
  exitCopy(player) {
    const dungeon = this.dungeons.get(player.dg);
    player.dg = null;
    if (!dungeon) return;
    dungeon.members.delete(player.id);
    if (![...dungeon.members].some(member => this.ents.get(member)?.dg === dungeon.id)) {
      this.endDungeon(dungeon.id);
    } else if (dungeon.owner === player.id) dungeon.owner = [...dungeon.members][0];
  }

  // tell everyone in the copy (events that went to its one owner before parties)
  dgTell(D, event) {
    for (const member of D.members) {
      if (this.ents.get(member)?.dg === D.id) this.events.push({ ...event, id: member });
    }
  }

  dgEach(D, fn) {
    for (const member of D.members) {
      const entity = this.ents.get(member);
      if (entity?.dg === D.id) fn(entity);
    }
  }

  // walking out through the dungeon's door: back outside it, the copy gone
  leaveDungeon(player) {
    const DG = dungeonOf(player.zone) || CAVE;
    if (player.dg) this.exitCopy(player);
    Object.assign(player, {
      zone: 'town',
      x: DG.outside.x,
      z: DG.outside.z,
      rot: 0,
      path: [],
      target: null,
      skill: null,
    });
    this.events.push({ e: 'portal', id: player.id, zone: 'town' });
  }

  endDungeon(id) {
    const dungeon = this.dungeons.get(id);
    if (!dungeon) return;
    this.dungeons.delete(id);
    for (const [k, e] of this.ents) {
      if (e.dg === id && e.kind !== 'player') this.ents.delete(k);
    }
    for (const [k, l] of this.loot) {
      if (l.zone === dungeon.zone) this.loot.delete(k);
    }
    for (const [k, c] of this.chests) {
      if (c.dg === id) {
        this.chests.delete(k);
        this.chestVer++;
      }
    }
    this.zones = this.zones.filter(z => z.zone !== dungeon.zone);
    this.shots = this.shots.filter(shot => shot.zone !== dungeon.zone);
    // the copy's own grid (gates)
    if (this.grids[dungeon.zone] !== this.grids[dungeon.key]) delete this.grids[dungeon.zone];
    for (const member of dungeon.members) {
      const entity = this.ents.get(member);
      if (entity?.dg === id) entity.dg = null;
    }
  }

  // the way out: when a dungeon's boss falls, a portal opens a few steps from where he fell; step into it and you're
  // back outside the dungeon's door in the world (Sim.leaveDungeon), the copy done with
  openWayOut(D, t) {
    const grid = this.grids[D.zone];
    const entity = this.ents.get(D.owner);
    const a = entity ? Math.atan2(entity.x - t.x, entity.z - t.z) : 0;
    for (const r of [3, 2, 4, 1.5]) {
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
        const x = t.x + Math.sin(a + turn) * r;
        const z = t.z + Math.cos(a + turn) * r;
        if (walkable(grid, x, z)) {
          D.home = { x: +x.toFixed(2), z: +z.toFixed(2) };
          this.dgTell(D, { e: 'wayout', x: D.home.x, z: D.home.z });
          return;
        }
      }
    }
    D.home = { x: t.x, z: t.z };
    this.dgTell(D, { e: 'wayout', x: t.x, z: t.z });
  }

  // a monster in a copy died: count it. Each dungeon has its own rule (DUNGEONS[key].rule): in the Hollow Deep
  // ('clear') the last one wakes the boss; in Frostfang Glacier ('gates') you open the way with objectives instead, and
  // kills only count
  dgKill(t) {
    const dungeon = this.dungeons.get(t.dg);
    if (!dungeon) return;
    if (t.def.boss) return this.dungeonCleared(dungeon, t);
    if (t.mini && dungeon.ob) this.miniDown(dungeon, t);
    // the creatures a boss calls don't count
    if (t.minion) return;
    dungeon.killed++;
    const DG = DUNGEONS[dungeon.key];
    if ((DG.rule || 'clear') === 'clear' && dungeon.killed >= dungeon.total && dungeon.phase === 'clear' && DG.boss) {
      dungeon.phase = 'boss';
      this.wakeBoss(dungeon, true);
    }
  }

  dungeonCleared(D, boss) {
    D.phase = 'done';
    this.dgTell(D, { e: 'dgclear', name: boss.name });
    this.dgEach(D, player => {
      this.firstClear(D, boss, player);
      addToRecord(player, 'dungeons');
      this.qEvent(player, 'dungeon', { ev: 'boss', dk: D.key, justCleared: true });
    });
    this.openWayOut(D, boss);
  }

  gateHint(player, any = false) {
    // walking up against a closed gate (or clicking past it) says what opens it, at most every 8 s
    const D = player.dg && this.dungeons.get(player.dg);
    if (!D?.ob || player.zone !== D.zone || player.hintAt > this.time) return;
    const gate = DUNGEONS[D.key].gates.find(
      gate => !D.ob.open[gate.id] && (any || gateCovers(gate, player.x, player.z, 2.2)),
    );
    if (gate) {
      player.hintAt = this.time + 8;
      this.events.push({
        e: 'deny',
        id: player.id,
        msg: `${gate.name} blocks the way. ${GATE_HINT[gate.opens] || ''}`,
      });
    }
  }

  // the first time someone clears a dungeon with a record of clears (Frostfang Glacier): a Unique for their class at
  // the boss's feet and bonus experience; after that it's only counted
  firstClear(D, t, player) {
    if (!player || player.kind !== 'player' || !DUNGEONS[D.key].checkpoint) return;
    player.clears ||= {};
    const first = !player.clears[D.key];
    player.clears[D.key] = (player.clears[D.key] || 0) + 1;
    player.dirty = true;
    if (!first) return;
    this.dropLoot(D.zone, t.x + 1, t.z, { item: genItem(t.level, { rarity: 2, cls: player.cls }), own: player.id });
    this.giveXp(player, FIRST_CLEAR_XP);
    this.events.push({ e: 'firstclear', id: player.id, name: DUNGEONS[D.key].name, xp: FIRST_CLEAR_XP });
  }

  wakeBoss(D, announce) {
    const boss = DUNGEONS[D.key].boss;
    const L = D.level + boss.up;
    const e = this.spawnEnemy(
      { kind: boss.kind, x: boss.x, z: boss.z, lvl: [L, L], pack: 'boss~' + D.id },
      D.zone,
      D.id,
    );
    D.boss = e;
    e.home = { x: boss.x, z: boss.z };
    if (announce) {
      this.dgTell(D, { e: 'bossrise', x: boss.x, z: boss.z, name: ENEMY[boss.kind].name });
    }
  }

  // ---- Rift Stones (shared/rift.js). A stone is a creature that never moves or fights; its waves are ordinary
  // creatures
  // of the kinds that live nearby, marked `temp` (they never come back, and fade if left alone)
  stoneBroken(player, stone) {
    const dungeon = stone.dg ? this.dungeons.get(stone.dg)?.key : null;
    this.events.push({ e: 'stonebreak', id: stone.id, x: +stone.x.toFixed(2), z: +stone.z.toFixed(2) });
    addToRecord(player, 'stones');
    this.qEvent(player, 'stone', { dk: dungeon });
  }

  placeStone(zone, D = null) {
    const grid = this.grids[zone];
    if (!grid) return;
    const others = [...this.ents.values()].filter(entity => entity.def?.stone && entity.zone === zone && entity.hp > 0);
    const chests = [...this.chests.values()].filter(chest => chest.zone === zone);
    const doors = PORTALS.filter(portal => portal.zone === baseZone(zone));
    const far = (x, z) =>
      others.every(other => Math.hypot(other.x - x, other.z - z) >= RIFT.apart) &&
      chests.every(chest => Math.hypot(chest.x - x, chest.z - z) >= 6) &&
      doors.every(door => Math.hypot(door.x - x, door.z - z) >= 12);
    let at = null;
    if (D) {
      // a dungeon run: in a room that isn't the first or the boss's
      const dungeon = DUNGEONS[D.key];
      const rooms = dungeon.rooms.filter(
        (r, index) => index > 0 && !r.arena && r.id !== 'throne' && r.id !== 'gate' && r.r >= 6,
      );
      // a small dungeon (made in /editor) may have no room for one
      if (!rooms.length) return;
      for (let k = 0; k < 60 && !at; k++) {
        const r = rooms[Math.floor(Math.random() * rooms.length)];
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * r.r * 0.5;
        const x = r.x + Math.cos(a) * d;
        const z = r.z + Math.sin(a) * d;
        // clear of guardians and braziers
        if (
          walkable(grid, x, z) &&
          dungeon.inside(x, z, 2) &&
          far(x, z) &&
          [...(dungeon.minis || []), ...(dungeon.braziers || []), dungeon.boss].every(
            o => Math.hypot(o.x - x, o.z - z) >= 12,
          )
        ) {
          at = { x, z };
        }
      }
    } else {
      // the wilds: anywhere outside the walls, clear of camps' props
      const bounds = ZONES.town.bounds;
      for (let k = 0; k < 200 && !at; k++) {
        const x = 50 + Math.random() * (bounds.maxX - 54);
        const z = bounds.minZ + 4 + Math.random() * (bounds.maxZ - bounds.minZ - 8);
        if (walkable(grid, x, z) && DECOR.every(o => Math.hypot(o.x - x, o.z - z) > 3) && far(x, z)) {
          at = { x, z };
        }
      }
    }
    if (!at) return;
    // the creatures that live nearby come out of it (in a dungeon, the dungeon's own)
    const near = D
      ? DUNGEONS[D.key].packs.map(pack => pack.kind)
      : ENEMY_SPAWNS.filter(
          enemySpawn => Math.hypot(enemySpawn.x - at.x, enemySpawn.z - at.z) < 35 && !ENEMY[enemySpawn.kind]?.elite,
        ).map(enemySpawn => enemySpawn.kind);
    const lvl = D
      ? D.level
      : Math.max(
          1,
          Math.round(
            ENEMY_SPAWNS.filter(enemySpawn => Math.hypot(enemySpawn.x - at.x, enemySpawn.z - at.z) < 35).reduce(
              (a, s, i, l) => a + (s.lvl[0] + s.lvl[1]) / 2 / l.length,
              0,
            ),
          ) || 1,
        );
    const e = this.spawnEnemy(
      { kind: 'rift_stone', x: +at.x.toFixed(1), z: +at.z.toFixed(1), lvl: [lvl, lvl], pack: 'stone' },
      zone,
      D?.id ?? null,
    );
    // (a dungeon's stone doesn't count towards its kills)
    e.rot = Math.random() * Math.PI * 2;
    e.waves = 0;
    if (D) e.minion = true;
    const kinds = [...new Set(near)].filter(k => ENEMY[k] && !ENEMY[k].still && !ENEMY[k].boss && !ENEMY[k].mini);
    e.waveKinds = kinds.filter(kind => ENEMY[kind].hp <= RIFT.light);
    e.bigKinds = kinds.filter(kind => ENEMY[kind].hp > RIFT.light);
    if (!e.waveKinds.length) e.waveKinds = RIFT.kinds[baseZone(zone)] || ['wolf'];
    return e;
  }

  stoneWaves(target, by) {
    while (target.waves < RIFT.waves.length && target.hp < target.maxHp * RIFT.waves[target.waves]) {
      const i = target.waves++;
      const n = RIFT.waveSize[i];
      const grid = this.grids[target.zone];
      const level = target.level;
      const last = i === RIFT.waves.length - 1;
      const foe = by?.kind === 'player' ? by : null;
      for (let k = 0; k < n; k++) {
        let x = target.x;
        let z = target.z;
        for (let tries = 0; tries < 12; tries++) {
          const a = Math.random() * Math.PI * 2;
          const r = RIFT.waveR[0] + Math.random() * (RIFT.waveR[1] - RIFT.waveR[0]);
          if (walkable(grid, target.x + Math.cos(a) * r, target.z + Math.sin(a) * r)) {
            x = target.x + Math.cos(a) * r;
            z = target.z + Math.sin(a) * r;
            break;
          }
        }
        const list = last && k === 0 && target.bigKinds.length ? target.bigKinds : target.waveKinds;
        const kind = list[Math.floor(Math.random() * list.length)];
        const c = this.spawnEnemy(
          { kind, x, z, lvl: [level, level], pack: 'wave~' + target.id },
          target.zone,
          target.dg,
        );
        c.temp = true;
        if (target.dg) c.minion = true;
        if (foe) {
          c.aggro = foe.id;
          this.events.push({ e: 'aggro', id: c.id });
        }
      }
      this.events.push({ e: 'stonewave', id: target.id, x: +target.x.toFixed(2), z: +target.z.toFixed(2), i, n });
    }
  }

  // what a broken stone leaves: gold, two items (at least one Rare, and a Unique now and then), potions
  stoneLoot(player, t) {
    const level = t.level;
    const drops = [{ gold: Math.round(rnd(14, 22) * level * (1 + player.S.gf / 100)) }];
    drops.push({
      item: genItem(dropLevel(player.level), {
        rarity: Math.random() < 0.1 ? 2 : 1,
        cls: Math.random() < 0.75 ? player.cls : undefined,
      }),
    }); // items at the player's level (dropLevel)
    drops.push({
      item: genItem(dropLevel(player.level), {
        mf: player.S.mf + 60,
        cls: Math.random() < 0.6 ? player.cls : undefined,
      }),
    });
    drops.push({ item: genPotion('hp_potion', 2) });
    if (Math.random() < 0.5) drops.push({ item: genPotion('mp_potion', 1) });
    drops.push(...this.matDrops(level, [4, 8], 0.15)); // scrap, and now and then a Golden Stone
    drops.push(...this.stoneDrop(STONE_DROP.stone)); // crafting stones
    drops.push(...gemDrops('stone', player.level, player.cls)); // a skill gem or gem sockets, often (shared/gems.js)
    // (the next Rift Stone is scheduled where it's killed, combat/kills.js: once, however many players roll this)
    return drops;
  }

  // ---- gates and braziers (Frostfang Glacier, shared/glacier.js). A copy with gates gets its own grid; a closed
  // gate's
  // cells are blocked in it, an opened one's are given back. The client draws them from the same data (me.dg.ob)
  gateGrid(D) {
    const base = this.grids[D.key];
    const g = { ...base, blocked: base.blocked.slice() };
    this.grids[D.zone] = g;
    for (const gate of DUNGEONS[D.key].gates) {
      this.setGate(D, gate, true);
    }
  }

  setGate(D, gate, closed) {
    const grid = this.grids[D.zone];
    const base = this.grids[D.key];
    const pad = gate.w / 2 + AGENT_RADIUS + CELL;
    const xs = gate.segs.flatMap(segment => [segment.x1, segment.x2]);
    const zs = gate.segs.flatMap(segment => [segment.z1, segment.z2]);
    const [c0, r0] = toCell(grid, Math.min(...xs) - pad, Math.min(...zs) - pad);
    const [c1, r1] = toCell(grid, Math.max(...xs) + pad, Math.max(...zs) + pad);
    for (let r = Math.max(0, r0); r <= Math.min(grid.rows - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(grid.cols - 1, c1); c++) {
        const [x, z] = cellCenter(grid, c, r);
        if (gateCovers(gate, x, z, AGENT_RADIUS)) {
          grid.blocked[r * grid.cols + c] = closed ? 1 : base.blocked[r * grid.cols + c];
        }
      }
    }
  }

  lightBrazier(D, i) {
    if (!D?.ob || D.ob.br[i]) return;
    D.ob.br[i] = 1;
    const brazier = DUNGEONS[D.key].braziers[i];
    this.dgTell(D, {
      e: 'brazier',
      i,
      x: brazier.x,
      z: brazier.z,
      n: D.ob.br.filter(Boolean).length,
      of: D.ob.br.length,
    });
    if (D.ob.br.every(Boolean)) {
      for (const gate of DUNGEONS[D.key].gates) {
        if (gate.opens === 'braziers') this.openGate(D, gate);
      }
    }
  }

  openGate(D, gate) {
    if (D.ob.open[gate.id]) return;
    D.ob.open[gate.id] = 1;
    this.setGate(D, gate, false);
    this.dgTell(D, { e: 'gate', g: gate.id, name: gate.name });
    // the seal breaks and the Colossus wakes
    if (gate.opens === 'runes' && !D.boss) this.wakeBoss(D, true);
    this.glacierPhase(D);
    this.dgEach(D, q => this.dungeonProgress(q));
  }

  // quest steps of type 'dungeon' (shared/quests.js): what's done in the copy you're in, told to your quests
  dungeonProgress(player) {
    const D = player?.dg && this.dungeons.get(player.dg);
    if (!D || player.zone !== D.zone) return;
    const dk = D.key;
    this.qEvent(player, 'dungeon', { ev: 'enter', dk });
    if (D.ob?.open.icewall) this.qEvent(player, 'dungeon', { ev: 'icewall', dk });
    if (D.ob) this.qEvent(player, 'dungeon', { ev: 'rune', dk, n: D.ob.runes });
    if (D.phase === 'done') this.qEvent(player, 'dungeon', { ev: 'boss', dk });
  }

  // the dungeon's phase from its objectives: the wall, then the runes, then the boss (the tracker shows each)
  glacierPhase(D) {
    if (D.phase === 'done' || !D.ob) return;
    const gates = DUNGEONS[D.key].gates;
    const open = id => !!D.ob.open[id];
    if (gates.some(gate => gate.opens === 'braziers' && !open(gate.id))) {
      D.phase = 'wall';
    } else if (gates.some(gate => gate.opens === 'runes' && !open(gate.id))) {
      D.phase = 'runes';
    } else {
      D.phase = 'boss';
    }
  }

  // ---- the guardians (milestone 2). Each holds a Frost Rune; three runes open the Colossus Seal
  spawnMinis(D) {
    for (const M of DUNGEONS[D.key].minis) {
      const L = D.level + 1;
      const e = this.spawnEnemy(
        { kind: M.kind, x: M.x, z: M.z, lvl: [L, L], pack: 'mini~' + M.id + '~' + D.id },
        D.zone,
        D.id,
      );
      e.mini = M.id;
      e.home = { x: M.x, z: M.z };
      if (M.pillars) {
        e.pillarSpots = M.pillars;
        e.pillars = M.pillars.map(pillar => this.growPillar(e, pillar));
        e.shield = true;
      }
    }
  }

  growPillar(e, P) {
    const pl = this.spawnEnemy(
      { kind: 'crystal_pillar', x: P.x, z: P.z, lvl: [e.level, e.level], pack: 'pillar~' + e.dg },
      e.zone,
      e.dg,
    );
    pl.minion = true;
    pl.rot = 0;
    return pl.id;
  }

  miniDown(D, t) {
    if (D.ob.minis[t.mini]) return;
    D.ob.minis[t.mini] = 1;
    // her pillars shatter with her
    for (const id of t.pillars || []) {
      const entity = this.ents.get(id);
      if (entity && entity.hp > 0) this.damage(entity, 1e9, null);
    }
    t.shield = false;
    this.dropLoot(D.zone, t.x, t.z, { qi: 'Frost Rune', owner: D.owner, dg: D.id, rune: true });
    this.dgTell(D, { e: 'minidown', name: t.name, x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
  }

  takeRune(player) {
    const D = player.dg && this.dungeons.get(player.dg);
    if (!D?.ob) return;
    const of = DUNGEONS[D.key].minis.length;
    D.ob.runes = Math.min(of, D.ob.runes + 1);
    this.dgTell(D, { e: 'rune', n: D.ob.runes, of });
    this.dgEach(D, q => this.dungeonProgress(q));
    if (D.ob.runes >= of) {
      for (const gate of DUNGEONS[D.key].gates) {
        if (gate.opens === 'runes') this.openGate(D, gate);
      }
    }
  }

  // pushed away from (fx, fz) by up to `far` m along the ground: stops at the last walkable step, so never over an edge
  knockBack(player, fx, fz, far) {
    // Wardenstride (and the Immovable keystone): nothing knocks you back
    if (player.S?.leg?.wardenstride || player.S?.ccImmune) return;
    let dx = player.x - fx;
    let dz = player.z - fz;
    let distance = Math.hypot(dx, dz);
    if (distance < 0.01) {
      dx = -Math.sin(player.rot);
      dz = -Math.cos(player.rot);
      distance = 1;
    }
    dx /= distance;
    dz /= distance;
    const grid = this.grids[player.zone];
    let x = player.x;
    let z = player.z;
    for (let s = 0.25; s <= far; s += 0.25) {
      const nx = player.x + dx * s;
      const nz = player.z + dz * s;
      if (!walkable(grid, nx, nz)) break;
      x = nx;
      z = nz;
    }
    Object.assign(player, { x, z, path: [] });
    this.events.push({ e: 'knock', id: player.id, x: +x.toFixed(2), z: +z.toFixed(2) });
  }

  // a hit on every player in a circle; `done` keeps one hit per player per cast
  areaHit(creature, x, z, r, mul, done, after) {
    for (const target of this.targets) {
      if (
        target.zone === creature.zone &&
        target.hp > 0 &&
        !(done && done.has(target.id)) &&
        Math.hypot(target.x - x, target.z - z) <= r
      ) {
        done?.add(target.id);
        const rolled = !!target.roll;
        const damage = rnd(creature.def.dmg[0], creature.def.dmg[1]) * creature.dmgMul * mul;
        this.damage(target, damage, creature);
        if (!rolled && target.hp > 0) after?.(target, damage);
      }
    }
  }

  // the Crystal Matron: shielded while any of her pillars stands (shoot them: they have their own life); grows one back
  // every 30 s while she fights; and every few seconds a burst of crystal round herself (a red circle: step out)
  tickMatron(creature, dt) {
    const B = (creature.bs ||= { regrowT: PILLAR_REGROW, burstCd: 5, cast: null });
    const entity = this.ents.get(creature.aggro);
    creature.shield = (creature.pillars || []).some(id => this.ents.get(id)?.hp > 0);
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      B.cast = null;
      return false;
    }
    B.burstCd -= dt;
    if ((B.regrowT -= dt) <= 0) {
      B.regrowT = PILLAR_REGROW;
      const index = creature.pillars.findIndex(id => !(this.ents.get(id)?.hp > 0));
      if (index >= 0) {
        const pillarSpot = creature.pillarSpots[index];
        creature.pillars[index] = this.growPillar(creature, pillarSpot);
        creature.shield = true;
        this.events.push({ e: 'regrow', id: creature.id, x: pillarSpot.x, z: pillarSpot.z });
      }
    }
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      if (cast.t <= 0) impact(this, creature, cast, 1.4);
      return true;
    }
    if (this.time - (creature.swungAt ?? -9) < 0.8) return false;
    if (B.burstCd <= 0 && dist(creature, entity) < 4) {
      B.burstCd = rnd(7, 9);
      return windUp(this, creature, entity, 'nova', 3.6, 1.3);
    }
    return false;
  }

  // the Bridge Warden: a heavy slam where you stand (a red circle), and whoever it catches is thrown back a few metres:
  // along the ground, never over the edge of the crevasse, though it can stop right at it
  tickWarden(creature, dt) {
    const B = (creature.bs ||= { slamCd: 3, cast: null });
    const entity = this.ents.get(creature.aggro);
    B.slamCd -= dt;
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      B.cast = null;
      return false;
    }
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      if (cast.t <= 0) {
        impact(this, creature, cast, 1.5, player => {
          this.knockBack(player, creature.x, creature.z, 4.5);
          this.freeze(player, 1, creature);
        });
      }
      return true;
    }
    if (this.time - (creature.swungAt ?? -9) < 0.8) return false;
    if (B.slamCd <= 0 && dist(creature, entity) < 6) {
      B.slamCd = rnd(5.5, 7.5);
      return windUp(this, creature, entity, 'slam', 3, 1.2);
    }
    return false;
  }

  // the Pale Herald: a slow frost nova round herself (2 s to walk out of the red circle; caught, you're hurt and
  // chilled), and at half her life two Pale Cultists come to her call
  tickHerald(creature, dt) {
    const B = (creature.bs ||= { novaCd: 4, called: false, cast: null });
    const entity = this.ents.get(creature.aggro);
    B.novaCd -= dt;
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      B.cast = null;
      return false;
    }
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      if (cast.t <= 0) {
        if (cast.k === 'nova') impact(this, creature, cast, 1.3, player => this.chill(player, 0.6, 3));
        else B.cast = null;
      }
      return true;
    }
    if (!B.called && creature.hp < creature.maxHp * 0.5) {
      B.called = true;
      const L = Math.max(1, creature.level - 1);
      for (const s of [-1, 1]) {
        const a = creature.rot + s * 1.4;
        const x = creature.x + Math.sin(a) * 3;
        const z = creature.z + Math.cos(a) * 3;
        const at = walkable(this.grids[creature.zone], x, z) ? { x, z } : { x: creature.x, z: creature.z };
        const c = this.spawnEnemy(
          { kind: 'pale_cultist', x: at.x, z: at.z, lvl: [L, L], pack: 'call~' + creature.dg },
          creature.zone,
          creature.dg,
        );
        c.minion = true;
        c.aggro = entity.id;
        this.events.push({ e: 'aggro', id: c.id });
      }
      B.cast = { k: 'roar', t: 1.0 };
      this.events.push({ e: 'summon', id: creature.id });
      return true;
    }
    if (this.time - (creature.swungAt ?? -9) < 0.8) return false;
    if (B.novaCd <= 0 && dist(creature, entity) < 7) {
      B.novaCd = rnd(9, 12);
      return windUp(this, creature, entity, 'nova', 6, 2);
    }
    return false;
  }

  // the Rime Caster (see RIME): keeps its distance, aims along a red line, throws an ice shard you can step aside from;
  // the Bone Archer (see ARROW) the same, but it tracks you while it draws, leads you, and shows no line
  tickCaster(creature, dt) {
    const entity = this.ents.get(creature.aggro);
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      creature.bs = null;
      return false;
    }
    const B = (creature.bs ||= { aim: null, repathT: 0 });
    const distance = dist(creature, entity);
    const grid = this.grids[creature.zone];
    const speed = creature.def.speed * (1 - this.slowOf(creature));
    const K = creature.def.arrow ? ARROW : RIME;
    if (creature.def.arrow) {
      // an archer follows you with its eyes: your step since the last tick, for leading the shot
      if (B.px != null && dt > 0) {
        const k = Math.min(1, dt * 6);
        B.vx = (B.vx || 0) * (1 - k) + ((entity.x - B.px) / dt) * k;
        B.vz = (B.vz || 0) * (1 - k) + ((entity.z - B.pz) / dt) * k;
      }
      B.px = entity.x;
      B.pz = entity.z;
    }
    if (B.aim) {
      B.aim.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      // (a blink or a portal isn't a step)
      if (creature.def.arrow) {
        const fl = Math.min(ARROW.LEAD, distance / ARROW.SPEED);
        const vv = Math.hypot(B.vx || 0, B.vz || 0) > 12 ? 0 : 1;
        B.aim.tx = entity.x + (B.vx || 0) * fl * vv;
        B.aim.tz = entity.z + (B.vz || 0) * fl * vv;
      }
      creature.rot = Math.atan2(B.aim.tx - creature.x, B.aim.tz - creature.z);
      if (B.aim.t <= 0) {
        this.throwShard(creature, B.aim.tx, B.aim.tz);
        B.aim = null;
      }
      return true;
    }
    if (distance < K.BACK) {
      if (!B.retreating || !creature.path.length) {
        B.retreating = true;
        creature.path.length = 0;
        const angle = Math.atan2(creature.x - entity.x, creature.z - entity.z);
        const side = Math.random() < 0.5 ? 1 : -1;
        for (const turn of [0.42, -0.42, 0, 0.95, -0.95, 1.4, -1.4]) {
          const x = creature.x + Math.sin(angle + side * turn) * 4;
          const z = creature.z + Math.cos(angle + side * turn) * 4;
          if (!lineOfSight(grid, creature.x, creature.z, x, z)) continue;
          this.pathTo(creature, x, z);
          if (creature.path.length) break;
        }
      }
      if (this.stepPath(creature, speed, dt)) {
        creature.state = 'run';
        return true;
      }
    }
    if (B.retreating) {
      B.retreating = false;
      creature.path.length = 0;
    }
    if (distance > K.RANGE - 1.5 || !lineOfSight(grid, creature.x, creature.z, entity.x, entity.z)) {
      B.repathT -= dt;
      if (B.repathT <= 0 || !creature.path.length) {
        B.repathT = 0.6;
        this.pathTo(creature, entity.x, entity.z);
      }
      creature.state = this.stepPath(creature, speed, dt) ? 'run' : 'fight';
      return true;
    }
    creature.path.length = 0;
    if (repositionCaster(this, creature, entity, speed * dt)) return true;
    creature.state = 'fight';
    creature.rot = Math.atan2(entity.x - creature.x, entity.z - creature.z);
    if (creature.atkCd <= 0) {
      creature.atkCd = creature.def.atkRate;
      creature.swungAt = this.time;
      B.aim = { t: K.AIM, tx: entity.x, tz: entity.z };
      this.events.push({
        e: 'aim',
        ...(creature.def.arrow && { a: 1 }),
        id: creature.id,
        x: +creature.x.toFixed(2),
        z: +creature.z.toFixed(2),
        tx: +entity.x.toFixed(2),
        tz: +entity.z.toFixed(2),
        t: K.AIM,
      });
    }
    return true;
  }

  throwShard(creature, tx, tz, o = null) {
    // o: a creature's bolt (enemy-skills.js): { speed, range, on, mult, el }
    let K;
    if (o) {
      K = { SPEED: o.speed, RANGE: o.range };
    } else if (creature.def.arrow) {
      K = ARROW;
    } else {
      K = RIME;
    }
    const dx = tx - creature.x;
    const dz = tz - creature.z;
    const distance = Math.hypot(dx, dz) || 1;
    const vx = (dx / distance) * K.SPEED;
    const vz = (dz / distance) * K.SPEED;
    const id = 's' + this.nextId++;
    const q = {
      id,
      by: creature.id,
      zone: creature.zone,
      x: creature.x + (dx / distance) * 0.6,
      z: creature.z + (dz / distance) * 0.6,
      vx,
      vz,
      t: K.RANGE / K.SPEED,
      dmg: rnd(creature.def.dmg[0], creature.def.dmg[1]) * creature.dmgMul * (o?.mult || 1),
      arrow: !o && !!creature.def.arrow,
      ...(o && { on: o.on, bolt: o.el }),
      ...(creature.def.arrow &&
        (creature.arrowN = (creature.arrowN || 0) + 1) % 3 === 0 && { on: { chill: [0.4, 2] }, pin: 1 }),
    }; // (a Bone Archer's arrow: no chill, but every third pins you: slowed)
    this.shots.push(q);
    this.events.push({
      e: 'iceshard',
      ...(q.arrow && { a: 1 }),
      ...(q.pin && { pin: 1 }),
      ...(q.bolt && { b: q.bolt }),
      sid: id,
      id: creature.id,
      x: +q.x.toFixed(2),
      z: +q.z.toFixed(2),
      vx: +vx.toFixed(2),
      vz: +vz.toFixed(2),
      t: q.t,
    });
  }

  tickShots(dt) {
    for (let index = this.shots.length - 1; index >= 0; index--) {
      const shot = this.shots[index];
      shot.x += shot.vx * dt;
      shot.z += shot.vz * dt;
      shot.t -= dt;
      let end = shot.t <= 0 || !walkable(this.grids[shot.zone], shot.x, shot.z);
      if (!end) {
        for (const target of this.targets || []) {
          if (
            target.zone === shot.zone &&
            target.hp > 0 &&
            Math.hypot(target.x - shot.x, target.z - shot.z) <= RIME.R
          ) {
            end = true;
            const rolled = !!target.roll;
            const by = this.ents.get(shot.by) || null;
            this.damage(target, shot.dmg, by);
            if (!rolled && target.hp > 0 && !shot.arrow && !shot.bolt) this.chill(target, 0.3, 2);
            if (!rolled && target.hp > 0 && shot.on) this.skillOn(target, shot.on, by, shot.dmg);
            break;
          }
        }
      }
      if (end) {
        this.shots.splice(index, 1);
        this.events.push({
          e: 'shardend',
          ...(shot.arrow && { a: 1 }),
          ...(shot.bolt && { b: shot.bolt }),
          sid: shot.id,
          x: +shot.x.toFixed(2),
          z: +shot.z.toFixed(2),
        });
      }
    }
  }

  // the Glacial Colossus (see COLOSSUS above): true = he acted this tick
  tickColossus(creature, dt) {
    const C0 = COLOSSUS;
    const B = (creature.bs ||= {
      slamCd: 4,
      iceCd: 3,
      ice: [],
      armourT: 0,
      whiteCd: 0,
      phase: 1,
      fightT: 0,
      cast: null,
      raged: false,
    });
    const entity = this.ents.get(creature.aggro);
    // falling icicles land whatever else he's doing
    for (let index = B.ice.length - 1; index >= 0; index--) {
      const I = B.ice[index];
      if ((I.t -= dt) > 0) continue;
      B.ice.splice(index, 1);
      this.areaHit(creature, I.x, I.z, C0.ICICLE_R, 1.1);
    }
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      // the fight's over (you fell or left): he calms down, and his rage clock starts again
      B.cast = null;
      B.fightT = 0;
      if (B.raged) {
        B.raged = false;
        creature.dmgMul /= C0.ENRAGE_DMG;
      }
      return false;
    }
    B.fightT += dt;
    B.slamCd -= dt;
    B.iceCd -= dt;
    if (!B.raged && B.fightT >= C0.ENRAGE_T) {
      B.raged = true;
      creature.dmgMul *= C0.ENRAGE_DMG;
      this.events.push({ e: 'enrage', id: creature.id });
    }
    let ph;
    if (creature.hp > creature.maxHp * 0.6) {
      ph = 1;
    } else if (creature.hp > creature.maxHp * 0.3) {
      ph = 2;
    } else {
      ph = 3;
    }
    if (ph > B.phase) {
      B.phase = ph;
      this.events.push({ e: 'phase', id: creature.id, n: ph });
      if (ph === 2) {
        creature.armour = true;
        this.events.push({ e: 'armour', id: creature.id, on: 1 });
      }
      if (ph === 3) {
        creature.armour = false;
        creature.atkMul = C0.FAST;
        B.whiteCd = 0;
      }
    }
    if (ph === 2) {
      // the ice armour: it melts beside a burning brazier, and forms again
      if (creature.armour) {
        const hallBraziers = dungeonOf(creature.zone)?.hallBraziers || [];
        if (
          hallBraziers.some(
            hallBrazier => Math.hypot(hallBrazier.x - creature.x, hallBrazier.z - creature.z) <= C0.ARMOUR_REACH,
          )
        ) {
          creature.armour = false;
          B.armourT = C0.ARMOUR_BACK;
          this.events.push({
            e: 'armour',
            id: creature.id,
            on: 0,
            x: +creature.x.toFixed(2),
            z: +creature.z.toFixed(2),
          });
        }
      } else if ((B.armourT -= dt) <= 0) {
        creature.armour = true;
        this.events.push({ e: 'armour', id: creature.id, on: 1 });
      }
    }
    if (ph === 3 && (B.whiteCd -= dt) <= 0) {
      // a whiteout, and Shard Golems out of it (no more than six at once)
      B.whiteCd = C0.WHITEOUT_EVERY;
      this.events.push({ e: 'whiteout', id: creature.dg && this.dungeons.get(creature.dg)?.owner, t: C0.WHITEOUT_T });
      const L = Math.max(1, creature.level - 2);
      const have = [...this.ents.values()].filter(
        entity => entity.minion && entity.dg === creature.dg && entity.hp > 0 && entity.kind === 'shard_golem',
      ).length;
      for (let index = 0; index < Math.min(3, 6 - have); index++) {
        const a = Math.random() * Math.PI * 2;
        const x = creature.x + Math.sin(a) * 5;
        const z = creature.z + Math.cos(a) * 5;
        if (!walkable(this.grids[creature.zone], x, z)) continue;
        const w = this.spawnEnemy(
          { kind: 'shard_golem', x, z, lvl: [L, L], pack: 'call~' + creature.dg },
          creature.zone,
          creature.dg,
        );
        w.minion = true;
        w.aggro = entity.id;
        this.events.push({ e: 'aggro', id: w.id });
      }
    }
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      if (cast.t <= 0) {
        if (cast.k === 'slam') {
          impact(this, creature, cast, 1.7, player => this.freeze(player, 1, creature));
        } else {
          B.cast = null;
        }
      }
      return true;
    }
    if (B.iceCd <= 0) {
      // icicles: 3-5 red circles round you (one where you stand); he doesn't stop for it
      B.iceCd = ph === 1 ? rnd(6, 8) : rnd(9, 12);
      const pts = iceTargets(creature, entity, C0.ICICLE_R);
      for (const [x, z] of pts) {
        B.ice.push({ x, z, t: C0.ICICLE_T });
      }
      this.events.push({ e: 'icicles', id: creature.id, pts, r: C0.ICICLE_R, t: C0.ICICLE_T });
    }
    if (this.time - (creature.swungAt ?? -9) < (creature.lastDouble ? 1.3 : 0.8)) return false;
    if (B.slamCd <= 0 && dist(creature, entity) < 5.5) {
      B.slamCd = rnd(6.5, 8.5);
      return windUp(this, creature, entity, 'slam', 3.4, 1.1);
    }
    return false;
  }

  // fire landing at (x, z) within r: lights any brazier it reaches (Explosive Arrow, Incendiary Shot, Flame Vault,
  // burning hits)
  fireAt(player, x, z, r) {
    const D = player?.dg && this.dungeons.get(player.dg);
    if (!D?.ob || player.zone !== D.zone) return;
    DUNGEONS[D.key].braziers.forEach((brazier, index) => {
      if (!D.ob.br[index] && Math.hypot(brazier.x - x, brazier.z - z) <= r + 0.9) {
        this.lightBrazier(D, index);
      }
    });
  }

  // the nearest unlit brazier within reach of a player, for the interact key (F)
  brazierNear(player, reach = 2.6) {
    const D = player.dg && this.dungeons.get(player.dg);
    if (!D?.ob || player.zone !== D.zone) return -1;
    let best = -1;
    let nearestDistance = reach;
    DUNGEONS[D.key].braziers.forEach((brazier, index) => {
      const distance = Math.hypot(brazier.x - player.x, brazier.z - player.z);
      if (!D.ob.br[index] && distance <= nearestDistance) {
        nearestDistance = distance;
        best = index;
      }
    });
    return best;
  }

  // the Candlewarden (CANDLE; a boss on the main map, at the ruined shrine): a red ring round itself and the scythe
  // sweeping it, candles lit under you and either side that burst a moment later, and Hollow Wraiths called at two
  // thirds and one third of its life. While it's doing one it does nothing else; between them it fights with its
  // scythe. true = it acted this tick
  tickCandle(creature, dt) {
    const B = (creature.bs ||= { sweepCd: 4, flameCd: 2.5, called: 0, cast: null });
    const entity = this.ents.get(creature.aggro);
    B.sweepCd -= dt;
    B.flameCd -= dt;
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      B.cast = null;
      if (creature.hp >= creature.maxHp) B.called = 0;
      return false;
    }
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      creature.state = 'fight';
      if (cast.t <= 0) {
        const hit = new Set();
        for (const [x, z] of cast.at) {
          this.areaHit(creature, x, z, cast.r, cast.mul, hit, (player, damage) => {
            if (cast.k === 'flames') this.ignite(player, creature, damage * 0.6, 3);
          });
          this.events.push({ e: 'boom', x, z, el: 'void', r: cast.r });
        }
        B.cast = null;
      }
      return true;
    }
    let want;
    if (creature.hp < creature.maxHp * 0.34) {
      want = 2;
    } else if (creature.hp < creature.maxHp * 0.67) {
      want = 1;
    } else {
      want = 0;
    }
    if (B.called < want) {
      // the dead answer it: wraiths rise round it (gone again if nobody fights them)
      B.called++;
      const L = Math.max(1, creature.level - 2);
      for (let index = 0; index < CANDLE.WRAITHS; index++) {
        const a = creature.rot + Math.PI + (index - 1) * 1.1;
        const x = creature.x + Math.sin(a) * 3.5;
        const z = creature.z + Math.cos(a) * 3.5;
        if (!walkable(this.grids[creature.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: 'wraith', x, z, lvl: [L, L], pack: 'candle~' + creature.id }, creature.zone);
        w.temp = true;
        w.minion = true;
        w.aggro = entity.id;
        this.events.push({ e: 'aggro', id: w.id });
      }
      B.cast = { k: 'call', t: 1.2, at: [], r: 0 };
      this.events.push({ e: 'summon', id: creature.id, w: 1 });
      return true;
    }
    const distance = dist(creature, entity);
    const face = () => {
      creature.rot = Math.atan2(entity.x - creature.x, entity.z - creature.z);
    };
    if (this.time - (creature.swungAt ?? -9) < (creature.lastDouble ? 1.3 : 0.9)) return false;
    const S = CANDLE.SWEEP;
    const F = CANDLE.FLAMES;
    if (B.sweepCd <= 0 && distance < S.r) {
      // a red ring round itself: get out before the scythe comes round
      B.sweepCd = rnd(S.cd[0], S.cd[1]);
      B.cast = { k: 'sweep', t: S.t, at: [[creature.x, creature.z]], r: S.r, mul: S.mult };
      face();
      this.events.push({
        e: 'tele',
        id: creature.id,
        x: +creature.x.toFixed(2),
        z: +creature.z.toFixed(2),
        r: S.r,
        t: S.t,
        v: 1,
        move: 'sweep',
      });
      return true;
    }
    if (B.flameCd <= 0 && distance < F.range) {
      // candles lit under you and either side of you
      B.flameCd = rnd(F.cd[0], F.cd[1]);
      const at = candleTargets(this.grids[creature.zone], creature, entity, F.spread);
      B.cast = { k: 'flames', t: F.t, at, r: F.r, mul: F.mult };
      face();
      this.events.push({ e: 'candles', id: creature.id, at, r: F.r, t: F.t });
      return true;
    }
    return false;
  }

  // the boss's fighting: a telegraphed slam where you stand, a charge across the chamber, and wolves called in at
  // two thirds and one third of its life. While it's doing one it does nothing else. true = it acted this tick
  tickHollow(creature, dt) {
    const d = creature.def;
    const B = (creature.bs ||= { slamCd: 3.5, chargeCd: 6, called: 0, cast: null });
    const entity = this.ents.get(creature.aggro);
    B.slamCd -= dt;
    B.chargeCd -= dt;
    if (!entity || entity.hp <= 0 || entity.zone !== creature.zone) {
      B.cast = null;
      return false;
    }
    const hitAll = (x, z, r, mul, done, after) => {
      for (const target of this.targets) {
        if (
          target.zone === creature.zone &&
          target.hp > 0 &&
          !(done && done.has(target.id)) &&
          Math.hypot(target.x - x, target.z - z) <= r
        ) {
          // (after: the slam stuns, the charge throws you aside)
          done?.add(target.id);
          const rolled = !!target.roll;
          this.damage(target, rnd(d.dmg[0], d.dmg[1]) * creature.dmgMul * mul, creature);
          if (!rolled && target.hp > 0) after?.(target);
        }
      }
    };
    const cast = B.cast;
    if (cast) {
      cast.t -= dt;
      creature.path = [];
      if (cast.k === 'slam') {
        creature.state = 'fight';
        if (cast.t <= 0) impact(this, creature, cast, 1.7, player => this.stun(player, 0.8, creature));
      } else if (cast.k === 'roar') {
        creature.state = 'fight';
        if (cast.t <= 0) B.cast = null;
      } else if (cast.k === 'charge') {
        // winding up
        if (!cast.go) {
          creature.state = 'fight';
          if (cast.t <= 0) {
            cast.go = true;
            cast.t = 0.8;
          }
        } else {
          creature.state = 'run';
          const dx = cast.tx - creature.x;
          const dz = cast.tz - creature.z;
          const distance = Math.hypot(dx, dz);
          const step = Math.min(distance, 11 * dt);
          if (distance > 0.25) {
            const nx = creature.x + (dx / distance) * step;
            const nz = creature.z + (dz / distance) * step;
            if (walkable(this.grids[creature.zone], nx, nz)) {
              creature.x = nx;
              creature.z = nz;
            } else {
              cast.t = 0;
            }
          }
          hitAll(creature.x, creature.z, 1.9, 1.3, cast.hit, p =>
            this.knockBack(p, creature.x - Math.sin(creature.rot), creature.z - Math.cos(creature.rot), 3),
          );
          if (cast.t <= 0 || distance <= 0.25) B.cast = null;
        }
      }
      return true;
    }
    // calling the pack: at two thirds and one third of its life, three cave wolves come out of the dark
    let want;
    if (creature.hp < creature.maxHp * 0.34) {
      want = 2;
    } else if (creature.hp < creature.maxHp * 0.67) {
      want = 1;
    } else {
      want = 0;
    }
    if (B.called < want) {
      B.called++;
      const dungeon = this.dungeons.get(creature.dg);
      const L = Math.max(1, creature.level - 2);
      for (let index = 0; index < 3; index++) {
        const a = creature.rot + Math.PI + (index - 1) * 0.9;
        const x = creature.x + Math.sin(a) * 4;
        const z = creature.z + Math.cos(a) * 4;
        if (!walkable(this.grids[creature.zone], x, z)) continue;
        const w = this.spawnEnemy(
          { kind: dungeonOf(creature.zone)?.minion || 'cave_wolf', x, z, lvl: [L, L], pack: 'call~' + creature.dg },
          creature.zone,
          creature.dg,
        );
        w.minion = true;
        w.aggro = entity.id;
        this.events.push({ e: 'aggro', id: w.id });
      }
      B.cast = { k: 'roar', t: 1.4 };
      this.events.push({ e: 'summon', id: creature.id });
      return true;
    }
    const distance = dist(creature, entity);
    const face = () => {
      creature.rot = Math.atan2(entity.x - creature.x, entity.z - creature.z);
    };
    if (this.time - (creature.swungAt ?? -9) < (creature.lastDouble ? 1.3 : 0.8)) return false;
    const canCharge = B.chargeCd <= 0 && distance > 4.5 && distance < 17;
    if (B.slamCd <= 0 && distance < 5.5 && (!canCharge || Math.random() < 0.5)) {
      B.slamCd = rnd(6.5, 8.5);
      return windUp(this, creature, entity, 'slam', 3.4, 1.1);
    }
    if (canCharge) {
      face();
      const [tx, tz] = chargeEnd(this.grids[creature.zone], creature, distance);
      B.chargeCd = rnd(8, 11);
      if (Math.hypot(tx - creature.x, tz - creature.z) < 2) return false;
      B.cast = { k: 'charge', t: 0.7, tx, tz, go: false, hit: new Set() };
      this.events.push({ e: 'charge', id: creature.id, x: tx, z: tz, t: 0.7 });
      return true;
    }
    return false;
  }

  // what the boss leaves: a pile of gold, a guaranteed Unique (sometimes a Legendary) for your class, and three more
  // items with a big bonus to rarity
  // a guardian's drop: better than an elite's (a Unique for your class, 15% a Legendary, one more item with +100%
  // rarity); its Frost Rune drops separately (dgKill)
  // materials in a drop: Iron Scrap [min, max] (more at higher levels), and a chance of Golden Stones
  // a to b crafting stones, of random kinds
  stoneDrop([a, b]) {
    return stoneDrops(a + Math.floor(Math.random() * (b - a + 1)));
  }

  matDrops(L, scrap, gstone) {
    const out = [];
    const k = 1 + L / 30;
    const n = Math.round(rnd(scrap[0], scrap[1]) * k);
    if (n > 0) out.push({ mat: 'scrap', n });
    const g = Math.floor(gstone) + (Math.random() < gstone % 1 ? 1 : 0);
    if (g > 0) out.push({ mat: 'gstone', n: g });
    return out;
  }

  miniLoot(player, t) {
    // a guardian of the wilds 5+ levels below you (GREY, shared/items.js): less gold, its items at its own level, its
    // sure piece no better than magic most of the time, the second one, the scrap and the gems only now and then
    const f = greyMul(player.level, t.level);
    const grey = f < 1;
    const IL = () => (grey ? Math.max(1, t.level + Math.round(rnd(-1, 1))) : dropLevel(player.level));
    const level = t.level;
    const drops = [{ gold: Math.round(rnd(22, 34) * level * (1 + player.S.gf / 100) * f) }];
    // its own Legendary, now and then
    const own = Object.keys(LEGENDARIES).find(key => LEGENDARIES[key].boss === t.kind);
    drops.push({
      item:
        own && Math.random() < BOSS_LEG_CHANCE.mini * f
          ? genItem(IL(), { leg: own, cls: player.cls })
          : genItem(IL(), {
              rarity: grey ? (Math.random() < f ? 2 : 1) : Math.random() < 0.15 ? 3 : 2,
              cls: player.cls,
            }),
    }); // items at the player's level
    if (!grey || Math.random() < f) {
      drops.push({
        item: genItem(IL(), { mf: greyMf(player.S.mf + 100, f), cls: Math.random() < 0.7 ? player.cls : undefined }),
      });
    }
    if (Math.random() < 0.5) drops.push({ item: genPotion('hp_potion', 1) });
    // a guardian: some scrap, now and then a Golden Stone
    if (!grey || Math.random() < f) {
      // a skill gem (a grade up) and sockets, usually
      drops.push(...this.matDrops(level, [8, 12], 0.3));
      drops.push(...this.stoneDrop(STONE_DROP.mini));
      drops.push(...gemDrops('mini', player.level, player.cls));
    }
    return drops;
  }

  bossLoot(player, t) {
    const level = t.level;
    const drops = [{ gold: Math.round(rnd(45, 70) * level * (1 + player.S.gf / 100)) }];
    // the Colossus's own Legendary, now and then
    const own = Object.keys(LEGENDARIES).find(key => LEGENDARIES[key].boss === t.kind);
    drops.push({
      item:
        own && Math.random() < BOSS_LEG_CHANCE.boss
          ? genItem(dropLevel(player.level), { leg: own, cls: player.cls })
          : genItem(dropLevel(player.level), { rarity: Math.random() < 0.3 ? 3 : 2, cls: player.cls }),
    }); // items at the player's level
    for (let index = 0; index < 3; index++) {
      drops.push({
        item: genItem(dropLevel(player.level), {
          mf: player.S.mf + 150,
          cls: Math.random() < 0.7 ? player.cls : undefined,
        }),
      });
    }
    drops.push({ item: genPotion('hp_potion', 2) });
    // a boss: a pile of scrap, a Golden Stone and half the time another
    drops.push(...this.matDrops(level, [15, 25], 1.5));
    drops.push(...this.stoneDrop(STONE_DROP.boss));
    // a skill gem (a grade up), often two, a Gem Socket I and often a II
    drops.push(...gemDrops('boss', player.level, player.cls));
    return drops;
  }
}
