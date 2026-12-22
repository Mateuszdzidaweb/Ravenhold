// Authoritative game simulation. Runs on the Node server (multiplayer) or in the
// browser as an offline fallback — the client never decides outcomes itself.
//
// This file keeps the core: setting up, input from a client (handle), walking, the tick and the snapshots. The rest is
// in shared/sim/: creatures.js (chests, creatures, test commands, town portal), dungeons.js, players.js (joining,
// saving, stash), items.js (bag, vendors, forge, stones, potions), combat/ (everything that happens in a fight, from
// using a skill to the loot), quests.js and more. Their methods are copied onto Sim.prototype below, so
// `this.damage(...)` and the rest work everywhere.
import { CHEST_RULES } from './chests.js';
import { FIGHT, fightInReach, pursue } from './sim/enemy-tactics.js';
import { weaponLook } from './looks.js';
import { LooksPart } from './sim/looks.js';
import { DUNGEONS, baseZone, dungeonOf } from './dungeon.js';
import { MATS, STONES, armourCode, beltCap, forgeGlints, itemName } from './items.js';
import { cellCenter, findPath, nearestFree, toCell, walkable } from './path.js';
import { QUESTS, QUEST_NPCS, questState, stepOf, hasHome } from './quests.js';
import { RIFT } from './rift.js';
import {
  ACTIVE,
  PATHS,
  POINT_RANKS,
  WAVE_LEAD,
  canAllocate,
  canPickPath,
  hasTreePicks,
  masteries,
  rankRefund,
  respecCost,
  skillMult,
} from './skills.js';
import { CHEST_SPOTS, ENEMY_SPAWNS, PORTALS, ZONES, buildGrid } from './world.js';
import { ENEMY_SKILL } from './bestiary.js';
import { ARMOUR_SLOTS } from './item-icons.js';
import { BOSS_AI } from './sim/boss-rules.js';
import { BAR_KEYS, xpNeed } from './sim/character.js';
import { dist, rnd } from './sim/maths.js';
import { homeZone, isSafeSpot } from './sim/zones.js';
import { CreaturesPart } from './sim/creatures.js';
import { DungeonsPart } from './sim/dungeons.js';
import { PlayersPart } from './sim/players.js';
import { ItemsPart } from './sim/items.js';
import { ArrowFlightPart } from './sim/combat/arrow-flight.js';
import { ArrowsPart } from './sim/combat/arrows.js';
import { AttacksPart } from './sim/combat/attacks.js';
import { BlastsPart } from './sim/combat/blasts.js';
import { BuffsPart } from './sim/combat/buffs.js';
import { CastingPart } from './sim/combat/casting.js';
import { DamagePart } from './sim/combat/damage.js';
import { DefencePart } from './sim/combat/defence.js';
import { FirePart } from './sim/combat/fire.js';
import { GroundPulsesPart } from './sim/combat/ground-pulses.js';
import { GroundSkillsPart } from './sim/combat/ground-skills.js';
import { HitPowerPart } from './sim/combat/hit-power.js';
import { KillsPart } from './sim/combat/kills.js';
import { LearningPart } from './sim/combat/learning.js';
import { MovesPart } from './sim/combat/moves.js';
import { OnDeathPart } from './sim/combat/on-death.js';
import { OnHitPart } from './sim/combat/on-hit.js';
import { PlantingPart } from './sim/combat/planting.js';
import { SlamsPart } from './sim/combat/slams.js';
import { StatusPart } from './sim/combat/statuses.js';
import { StrikesPart } from './sim/combat/strikes.js';
import { TargetsPart } from './sim/combat/targets.js';
import { UseGemsPart } from './sim/combat/use-gems.js';
import { QuestsPart } from './sim/quests.js';
import { BountyPart } from './sim/bounty.js';
import { ArmouryPart } from './sim/armoury.js';
import { EnemySkillsPart } from './sim/enemy-skills.js';
import { PartyPart } from './sim/party.js';
import { TradePart } from './sim/trade.js';

// The clients and the server take these from here.
export { ENEMY } from './bestiary.js';
export { BAR_KEYS, INV_SIZE } from './sim/character.js';

export const TICK = 1 / 20; // seconds
// The longest message, and how many a player may send in so many seconds.
export const CHAT = { len: 160, max: 5, per: 8 };

const GOLD_REACH = 1.6; // metres: how close you walk to a pile of gold to pick it up
const STONE_LEVEL_REACH = 22; // metres: a wild Rift Stone takes the level of the nearest player within it
const ZONE_NUMBERS = Object.fromEntries(Object.keys(ZONES).map((zone, index) => [zone, index]));

export class Sim {
  constructor() {
    // a private dungeon copy ('cave~3') walks on its plain zone's grid ('cave')
    this.grids = new Proxy({}, { get: (g, k) => g[k] ?? g[baseZone(k)] });
    for (const z in ZONES) {
      this.grids[z] = buildGrid(z);
    }
    this.dungeons = new Map();
    this.dgSeq = 0;
    this.ents = new Map();
    this.loot = new Map();
    this.events = [];
    this.nextId = 1;
    this.time = 0;
    // owner -> stash ({ tabs, ver }): shared by every character of an account that's online (attachStash)
    this.stashes = new Map();
    this.shots = []; // creatures' projectiles in flight (the Rime Caster's ice shards)
    this.zones = []; // lasting ground skills: burning ground, gas clouds, storm rods, frozen ground, blizzards
    for (const enemySpawn of ENEMY_SPAWNS) {
      this.spawnEnemy(enemySpawn);
    }
    // treasure chests (shared/chests.js): spots by the camps, some of them filled at a time
    this.chests = new Map();
    this.chestVer = 1;
    this.chestDue = [];
    // shared/maps/town.json (one beside each big pack; editable in /editor)
    this.chestSpots = CHEST_SPOTS.map(chestSpot => ({ x: chestSpot.x, z: chestSpot.z, kind: chestSpot.kind }));
    for (let index = 0; index < CHEST_RULES.wild; index++) {
      this.placeWildChest();
    }
    // Rift Stones in the wilds
    this.stoneDue = [];
    for (let index = 0; index < RIFT.wild; index++) {
      this.placeStone('town');
    }
  }

  // the dev server's map editor saved a new town map (shared/world.js applyTownMap): rebuild what was made from it. The
  // walkable grid, the wild creatures (all of them, at their new spots), the wild chests and Rift Stones; players stay
  // where they are (moved to the nearest walkable spot if something now stands on them)
  // the dungeons file was saved in the map editor (shared/dungeon.js applyDungeons): rebuild their walkable grids.
  // Copies already running keep their creatures; new runs use the new shapes and packs.
  reloadDungeons() {
    for (const key of Object.keys(DUNGEONS)) {
      this.grids[key] = buildGrid(key);
    }
  }

  reloadTown() {
    this.grids.town = buildGrid('town');
    const town = this.grids.town;
    for (const [id, creature] of this.ents) {
      if (creature.kind !== 'player' && creature.kind !== 'escort' && creature.zone === 'town') {
        this.ents.delete(id);
      }
    }
    for (const enemySpawn of ENEMY_SPAWNS) {
      this.spawnEnemy(enemySpawn);
    }
    for (const [id, c] of this.chests) {
      if (c.zone === 'town' && !c.dg) this.chests.delete(id);
    }
    this.chestDue = [];
    this.chestSpots = CHEST_SPOTS.map(chestSpot => ({ x: chestSpot.x, z: chestSpot.z, kind: chestSpot.kind }));
    this.chestVer++;
    for (let index = 0; index < CHEST_RULES.wild; index++) {
      this.placeWildChest();
    }
    this.stoneDue = [];
    for (let index = 0; index < RIFT.wild; index++) {
      this.placeStone('town');
    }
    for (const entity of this.ents.values()) {
      if (entity.kind === 'player' && entity.zone === 'town' && !walkable(town, entity.x, entity.z)) {
        const [c, r] = toCell(town, entity.x, entity.z);
        const f = nearestFree(town, c, r, 12);
        if (f) {
          const [x, z] = cellCenter(town, f[0], f[1]);
          Object.assign(entity, { x, z, path: [] });
        }
      }
    }
  }

  // ------------------------------------------------------------ input from a client
  handle(id, m) {
    const entity = this.ents.get(id);
    if (!entity || entity.kind !== 'player') return;
    if (m.t === 'chat') {
      // chat: everyone reads it in the log, and it shows over your head to those near you
      const text = String(m.text || '')
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, CHAT.len);
      if (!text) return;
      const entity = this.ents.get(id);
      if (!entity) return;
      const now = this.time;
      const T = (entity.chatT ||= []);
      while (T.length && T[0] < now - CHAT.per) {
        T.shift();
      }
      if (T.length >= CHAT.max) {
        this.events.push({ e: 'deny', id, msg: 'You are sending messages too fast' });
        return;
      }
      T.push(now);
      this.events.push({ e: 'chat', id, text });
      return;
    }
    // quests (shared/quests.js): the server decides; the client only asks
    // ids from a message are looked up only as the object's own keys: '__proto__' or 'constructor' must find nothing
    const own = (o, k) => (typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined);
    const nearNpc = npc => {
      const N = own(QUEST_NPCS, npc);
      return N && entity.zone === 'town' && Math.hypot(entity.x - N.x, entity.z - N.z) < 5;
    };
    if (m.t === 'questaccept') {
      const Q = own(QUESTS, m.id);
      if (Q && !Q.auto && questState(entity, m.id) === 'offer' && nearNpc(Q.from)) {
        this.startQuest(entity, m.id);
      }
      return;
    }
    if (m.t === 'quest') {
      const Q = own(QUESTS, m.id);
      if (Q && Q.to && questState(entity, m.id) === 'ready' && nearNpc(Q.to)) {
        this.completeQuest(entity, m.id);
      }
      return;
    }
    if (m.t === 'talk') {
      if (nearNpc(m.npc)) this.qEvent(entity, 'talk', { npc: m.npc });
      return;
    }
    if (m.t === 'look') {
      this.transferLook(entity, m);
      return;
    }
    if (m.t === 'arms') {
      if (nearNpc(QUESTS.armoury.to)) this.handOverArms(entity, m.uids);
      return;
    }
    // the bounty board (shared/sim/bounty.js): take, claim, drop
    if (m.t === 'bounty') {
      this.bountyOp(entity, m);
      return;
    }
    // the controls tutorial: the client says when you held to walk, zoomed, turned the camera, opened the map or
    // journal
    if (m.t === 'tut') {
      if (['hold', 'zoom', 'turn', 'map', 'journal'].includes(m.k)) {
        this.qEvent(entity, 'tut', { k: m.k });
      }
      return;
    }
    if (m.t === 'gather') {
      // pick up a quest item lying in the world
      const st = own(entity.qstate, m.q);
      const step = st && stepOf(entity, m.q);
      const spot = step?.type === 'collect' && step.spots[m.i];
      // in town, or (zone 'home') in your house
      if (
        !spot ||
        st.got.includes(m.i) ||
        baseZone(entity.zone) !== (step.zone || 'town') ||
        Math.hypot(entity.x - spot[0], entity.z - spot[1]) > 2.5
      ) {
        return;
      }
      st.got.push(m.i);
      this.events.push({ e: 'gather', id, q: m.q, i: m.i, s: st.s, item: step.item });
      this.qAdvance(entity, m.q, 1);
      return;
    }
    if (m.t === 'pvp') {
      entity.pvp = !!m.on;
      entity.dirty = true;
      this.events.push({ e: 'pvp', id, on: entity.pvp });
      return;
    }
    if (m.t === 'dev' && this.dev) {
      // testing only: the server must be started with RAVENHOLD_DEV=1
      // a bad test command (a typo, a potion as an item base) mustn't take the server down
      try {
        return this.devCmd(entity, m);
      } catch (err) {
        this.events.push({ e: 'deny', id: entity.id, msg: `Test command failed: ${err.message}` });
        return;
      }
    }
    if (m.t === 'inv') return this.invOp(entity, m);
    // trading with another player (shared/sim/trade.js)
    if (m.t === 'trade') return this.tradeOp(entity, m);
    // a skill book (shared/books.js)
    if (m.t === 'book') return this.readBook(entity, m.s);
    // sockets and skill gems (shared/gems.js, shared/sim/items.js)
    if (m.t === 'gem') return this.gemOp(entity, m);
    if (m.t === 'learn') return this.learn(entity, m.s);
    if (m.t === 'bind') {
      if (BAR_KEYS.includes(m.key) && (m.s === null || own(entity.skills, m.s))) {
        for (const barKey of BAR_KEYS) {
          if (entity.bar[barKey] === m.s && m.s) entity.bar[barKey] = null;
        }
        entity.bar[m.key] = m.s;
        entity.dirty = true;
        if (m.s) this.qEvent(entity, 'bind');
      }
      return;
    }
    // one node, or the whole route to it (shared/sim/players.js)
    if (m.t === 'passive') return this.allocPassive(entity, m);
    // give one back, in town, for gold
    if (m.t === 'unpassive') return this.refundPassive(entity, m);
    if (m.t === 'respec') {
      // reset the skill tree (an archer's or a warrior's), in town, for gold: every rank above the free first one comes
      // back as points
      const deny = msg => this.events.push({ e: 'deny', id, msg });
      // (the warrior's tree too, since with three ways, changing your mind matters)
      if (!hasTreePicks(entity)) return deny('Nothing to reset');
      if (!isSafeSpot(entity.zone, entity.x)) return deny('The skill tree can only be reset in town');
      const cost = respecCost(entity);
      if (entity.gold < cost) return deny(`Resetting costs ${cost} gold`);
      const pts0 = entity.skillPts;
      // (its gems go back to the bag; what books raised it to is remembered, p.mem)
      for (const key in entity.skills) {
        if (ACTIVE[key]?.path) {
          this.unsocketAll(entity, key);
          if (entity.skills[key] > POINT_RANKS) (entity.mem ||= {})[key] = entity.skills[key];
          entity.skillPts += rankRefund(entity.skills[key]);
          delete entity.skills[key];
        }
      }
      // (never more than its levels gave: an old save's ranks were carried over stronger than their points)
      entity.skillPts = Math.min(entity.skillPts, Math.max(pts0, entity.level - 1));
      for (const barKey of BAR_KEYS) {
        if (!entity.skills[entity.bar[barKey]]) entity.bar[barKey] = null;
      }
      entity.paths = {};
      entity.mastery = [];
      entity.buffs = entity.buffs.filter(buff => !ACTIVE[buff.s]?.path);
      entity.gold -= cost;
      this.recalc(entity);
      this.events.push({ e: 'respec', id, cost });
      return;
    }
    if (m.t === 'path') {
      // unlock a skill in the archer tree, at rank 1
      if (!canPickPath(entity, m.lvl, m.el)) return;
      // (recalc: the warrior's masteries are stats)
      const s = PATHS[+m.lvl][m.el];
      entity.paths[+m.lvl] = m.el;
      entity.skills[s] = 1;
      entity.mastery = masteries(entity);
      this.recalc(entity);
      entity.dirty = true;
      const free = BAR_KEYS.find(barKey => !entity.bar[barKey]);
      if (free) entity.bar[free] = s;
      this.qEvent(entity, 'learn');
      this.events.push({ e: 'pathpick', id, lvl: +m.lvl, el: m.el, s });
      return;
    }
    if (entity.hp <= 0) return;
    if (m.t === 'potion') return this.drink(entity, m.kind === 'mp' ? 'mp_potion' : 'hp_potion');
    if (m.t === 'roll') {
      if (entity.tpCast > 0) this.cancelTownPortal(entity);
      const r = this.startRoll(entity, +m.x, +m.z);
      if (entity.roll) this.qEvent(entity, 'tut', { k: 'roll' });
      return r;
    }
    // committed to a roll/leap
    if (entity.roll || entity.leap) return;
    const clear = () => {
      entity.target = null;
      entity.skill = null;
      entity.skillPos = null;
      entity.portal = null;
      entity.pickup = null;
      entity.chest = null;
      entity.brz = null;
      if (entity.tpCast > 0) this.cancelTownPortal(entity);
    };
    // no way there: if a gate is shut, say what opens it
    if (m.t === 'move') {
      clear();
      this.pathTo(entity, +m.x, +m.z);
      if (!entity.path.length && Math.hypot(+m.x - entity.x, +m.z - entity.z) > 2) {
        this.gateHint(entity, true);
      }
    } else if (m.t === 'attack') {
      const t = this.ents.get(m.id);
      if (this.canHurt(entity, t)) {
        clear();
        entity.target = t.id;
        entity.repathT = 0;
      }
    } else if (m.t === 'portal' && (m.id === 'tp-back' || m.id === 'tp-home')) {
      // your town portal: the town end takes you back, the far end home
      const T = entity.tp;
      let at;
      if (!T) {
        at = null;
      } else if (m.id === 'tp-back' && entity.zone === 'town') {
        at = T.home;
      } else if (m.id === 'tp-home' && entity.zone === T.from.zone) {
        at = T.from;
      } else {
        at = null;
      }
      if (at) {
        clear();
        entity.portal = m.id;
        this.pathTo(entity, at.x, at.z);
      }
    } else if (m.t === 'portal' && m.id === 'dg-home') {
      // the way out after the boss
      const D = entity.dg && this.dungeons.get(entity.dg);
      if (D?.home && entity.zone === D.zone) {
        clear();
        entity.portal = 'dg-home';
        this.pathTo(entity, D.home.x, D.home.z);
      }
    } else if (m.t === 'portal') {
      const portal = PORTALS.find(portal => portal.id === m.id && portal.zone === baseZone(entity.zone));
      // your house: yours once its quest starts
      if (portal?.to === 'home' && !hasHome(entity)) {
        this.events.push({ e: 'deny', id: entity.id, msg: 'Locked. Ysolde Marr, the town clerk, holds the key' });
        return;
      }
      if (portal) {
        clear();
        entity.portal = portal.id;
        this.pathTo(entity, portal.x, portal.z);
      }
    } else if (m.t === 'townportal') {
      this.startTownPortal(entity);
    } else if (m.t === 'way') {
      // a waystone's journey (shared/waystones.js; shared/sim/players.js)
      clear();
      this.wayTravel(entity, m.to);
    } else if (m.t === 'pickup') {
      const l = this.loot.get(m.id);
      if (l && l.zone === entity.zone) {
        clear();
        entity.pickup = l.id;
        this.pathTo(entity, l.x, l.z);
      }
    } else if (m.t === 'chest') {
      const chest = this.chests.get(m.id);
      if (chest && chest.zone === entity.zone && !chest.open) {
        clear();
        entity.chest = chest.id;
        if (Math.hypot(entity.x - chest.x, entity.z - chest.z) > CHEST_RULES.reach) {
          this.pathTo(entity, chest.x, chest.z);
        }
      }
    } else if (m.t === 'cast') {
      if (entity.tpCast > 0) this.cancelTownPortal(entity);
      this.cast(entity, m);
    } else if (m.t === 'interact') {
      // F
      const i = this.brazierNear(entity);
      if (i >= 0) this.lightBrazier(this.dungeons.get(entity.dg), i);
    } else if (m.t === 'brazier') {
      // clicked: walk up and light it
      const D = entity.dg && this.dungeons.get(entity.dg);
      const B = D?.ob && DUNGEONS[D.key].braziers[m.i];
      if (B && !D.ob.br[m.i]) {
        clear();
        entity.brz = m.i;
        if (Math.hypot(entity.x - B.x, entity.z - B.z) > 2.2) this.pathTo(entity, B.x, B.z);
      }
    }
  }

  // ------------------------------------------------------------ core
  pathTo(e, x, z) {
    e.path = findPath(this.grids[e.zone], e.x, e.z, x, z) || [];
  }

  stepPath(e, speed, dt) {
    if (!e.path.length) return false;
    let budget = speed * dt;
    while (budget > 0 && e.path.length) {
      const w = e.path[0];
      const dx = w.x - e.x;
      const dz = w.z - e.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-4) {
        e.path.shift();
        continue;
      }
      e.rot = Math.atan2(dx, dz);
      if (distance <= budget) {
        e.x = w.x;
        e.z = w.z;
        budget -= distance;
        e.path.shift();
      } else {
        e.x += (dx / distance) * budget;
        e.z += (dz / distance) * budget;
        budget = 0;
      }
    }
    return true;
  }

  tick(dt = TICK) {
    this.time += dt;
    this.tradeTick(); // open trades: ended when the two part (shared/sim/trade.js)
    // who creatures can go for (players and escorts), gathered once a tick instead of every creature searching
    // everything
    const tg = (this.targets ||= []);
    tg.length = 0;
    for (const entity of this.ents.values()) {
      if ((entity.kind === 'player' || entity.kind === 'escort') && entity.hp > 0) tg.push(entity);
    }
    for (const entity of this.ents.values()) {
      for (let index = entity.hitQ.length - 1; index >= 0; index--) {
        const h = entity.hitQ[index];
        h.t -= dt;
        if (h.t <= 0) {
          entity.hitQ.splice(index, 1);
          const t = this.ents.get(h.tid);
          let reach;
          if (entity.kind === 'player') {
            if (h.any) {
              reach = 99;
            } else {
              reach = entity.S.range + 1.2;
            }
          } else {
            reach = 2.4;
          }
          if (
            t &&
            entity.hp > 0 &&
            t.zone === entity.zone &&
            dist(entity, t) < reach &&
            (entity.kind !== 'player' || this.canHurt(entity, t))
          ) {
            // a Chain gem's leap: b: drawn as a bolt (lightning), else a streak in el's colour
            if (h.arc) {
              this.events.push({ e: 'arc', id: h.arc, to: t.id, ...(h.bolt && { b: 1 }), ...(h.el && { el: h.el }) });
            }
            if (h.snare) this.snareHit(entity, t, h);
            else this.damage(t, h.dmg, entity, h.crit, h.src);
            // the warrior's stuns (a Concussion gem spreads a Shield Bash's)
            if (h.stun && t.hp > 0) {
              this.stun(t, h.stun, entity);
              if (h.conc) {
                for (const o of this.hitTargets(entity, t.x, t.z, h.conc)) {
                  if (o !== t) this.stun(o, h.stun / 2, entity);
                }
              }
            }
            // a Sunder gem
            if (h.sunder) this.sunder(t, h.sunder);
            // the skill's Strike gems; Bedrock Roar's aftershock (combat/strikes.js)
            if (h.prime && entity.kind === 'player') {
              this.strikeGems(entity, t, h);
              this.quakeEcho(entity, t, h);
            }
            // Hail Barrage's splash
            if (h.splash) {
              for (const o of this.hitTargets(entity, t.x, t.z, h.splash.r)) {
                if (o !== t) this.damage(o, h.dmg * h.splash.share, entity, false, 'hail');
              }
            }
          }
        }
      }
      if (entity.fx && entity.hp > 0) this.tickStatus(entity, dt);
      if (entity.kind === 'player') {
        this.tickPlayer(entity, dt);
      } else if (entity.kind === 'escort') this.tickEscort(entity, dt);
      else this.tickEnemy(entity, dt);
    }
    if (this.zones.length) this.tickZones(dt);
    // creatures' lasting ground (a Rotting Dead's bile; enemy-skills.js)
    if (this.hazards?.length) this.tickHazards(dt);
    if (this.shots.length) this.tickShots(dt);
    this.tickChests(dt);
    for (let index = this.stoneDue.length - 1; index >= 0; index--) {
      if (this.time >= this.stoneDue[index]) {
        this.stoneDue.splice(index, 1);
        this.placeStone('town');
      }
    }
    for (const l of this.loot.values()) {
      l.t -= dt;
      if (l.t <= 0) this.loot.delete(l.id);
    }
    this.separate();
  }

  tickPlayer(player, dt) {
    for (const key in player.cds) {
      player.cds[key] = Math.max(0, player.cds[key] - dt);
    }
    player.atkCd = Math.max(0, player.atkCd - dt * (1 - this.slowOf(player)));
    player.rollCd = Math.max(0, player.rollCd - dt);
    player.potCd = Math.max(0, player.potCd - dt);
    // "go to a place" steps, four times a second
    if ((player.qReachT = (player.qReachT || 0) + dt) > 0.25) {
      player.qReachT = 0;
      this.qReach(player);
      this.gateHint(player);
      this.wayTouch(player);
    }
    // (recalc clamps life: a Shield Wall's extra life goes with it)
    if (player.buffs.length) {
      let ch = false;
      for (const buff of player.buffs) {
        buff.t -= dt;
      }
      const before = player.buffs.length;
      player.buffs = player.buffs.filter(buff => buff.t > 0);
      if (player.buffs.length !== before) ch = true;
      if (ch) this.recalc(player);
    }
    if (player.hp <= 0) {
      player.deadT -= dt;
      if (player.deadT <= 0) {
        // died in a dungeon: you wake outside its door, and it starts afresh
        const DG = player.dg && dungeonOf(player.zone);
        const inCave = !!DG;
        const sp = inCave ? DG.outside : ZONES.town.spawn;
        const D = DG && this.dungeons.get(player.dg);
        const mates =
          D &&
          [...D.members].some(
            member =>
              member !== player.id && this.ents.get(member)?.dg === D.id && this.ents.get(member).zone === D.zone,
          );
        if (D && (DG.checkpoint || mates)) {
          // ...except where it keeps a checkpoint (Frostfang Glacier), or your party is still in there: back at its
          // start, all you've done still done
          Object.assign(player, {
            x: DG.start.x,
            z: DG.start.z,
            rot: Math.PI / 2,
            hp: player.maxHp,
            mp: player.maxMp,
            path: [],
            state: 'idle',
            target: null,
            skill: null,
          });
          this.events.push({ e: 'respawn', id: player.id, cp: 1 });
          return;
        }
        if (inCave) {
          if (player.tp) this.closeTownPortal(player);
          this.exitCopy(player);
        }
        // (the outposts' waystones)
        const W = !inCave && player.zone === 'town' ? this.wakeWay(player, sp) : null;
        const at = W ? this.wayLanding(W) : sp;
        Object.assign(player, {
          zone: 'town',
          x: at.x,
          z: at.z,
          hp: player.maxHp,
          mp: player.maxMp,
          path: [],
          state: 'idle',
        });
        this.events.push({ e: 'respawn', id: player.id, ...(W ? { way: W.id } : {}) });
      }
      return;
    }
    // (Deadly Momentum)
    if (player.x !== player.lastX || player.z !== player.lastZ) {
      player.lastX = player.x;
      player.lastZ = player.z;
      player.movedAt = this.time;
    }
    player.hp = Math.min(
      player.maxHp,
      player.hp +
        ((this.time - player.lastHurt > 5 ? player.S.regen + 2 : player.S.regen) +
          (player.maxHp * (player.S.regenPct || 0)) / 100) *
          dt,
    ); // (regenPct: Unbreakable)
    player.mp = Math.min(player.maxMp, player.mp + player.S.manaRegen * dt);
    // potions restoring
    for (const [H, k, m] of [
      [player.hotHp, 'hp', 'maxHp'],
      [player.hotMp, 'mp', 'maxMp'],
    ]) {
      if (H?.left > 0) {
        const d = Math.min(H.left, H.rate * dt);
        H.left -= d;
        player[k] = Math.min(player[m], player[k] + d);
        if (H.left <= 0) H.rate = 0;
      }
    }
    // casting the town portal
    if (player.tpCast > 0) {
      player.path = [];
      if ((player.tpCast -= dt) <= 0) this.openTownPortal(player);
    }
    // Legendary timers (Nightfall, the Grey Pilgrim)
    if (player.shroudT > 0) player.shroudT -= dt;
    if (player.pilgrimT > 0) player.pilgrimT -= dt;
    // left open too long
    if (player.tp && (player.tp.t -= dt) <= 0) this.closeTownPortal(player);
    // stamina refills a moment after the last roll
    if ((player.stWait = Math.max(0, (player.stWait || 0) - dt)) <= 0) {
      player.st = Math.min(player.maxSt, player.st + player.S.stRegen * dt);
    }
    // an Echo gem's recasts (combat/use-gems.js)
    if (player.echoQ?.length) this.tickEcho(player, dt);
    // delayed ground effects (explosive arrow, rain, Ice Shot's crystal: frz freezes what it hits)
    if (player.delayed?.length) {
      for (let index = player.delayed.length - 1; index >= 0; index--) {
        const d = player.delayed[index];
        d.t -= dt;
        // a wave of Toxic Rain, announced WAVE_LEAD s before it lands so the client's arrows fall in time (a Downpour
        // gem's waves follow the enemy nearest the spot: tid)
        if (d.wave != null && !d.told && d.t <= WAVE_LEAD) {
          d.told = 1;
          if (d.tid) {
            const entity = this.ents.get(d.tid);
            if (entity && entity.hp > 0 && entity.zone === player.zone) {
              d.x = entity.x;
              d.z = entity.z;
            }
          }
          this.events.push({
            e: 'wave',
            id: player.id,
            s: d.src,
            zn: player.zone,
            x: +d.x.toFixed(2),
            z: +d.z.toFixed(2),
            r: +d.r.toFixed(1),
            n: d.wave,
            rank: d.rank,
          });
        }
        if (d.t <= 0) {
          player.delayed.splice(index, 1);
          if (ACTIVE[d.src]?.el === 'fire' || d.after?.k === 'fire') this.fireAt(player, d.x, d.z, d.r);
          if (d.fx) {
            this.events.push({
              e: 'quake',
              id: player.id,
              k: d.fx,
              zn: player.zone,
              x: +d.x.toFixed(2),
              z: +d.z.toFixed(2),
              r: +d.r.toFixed(1),
            });
          }
          let first = true;
          /* fx: Earthbreaker's eruptions, aftershocks, rift and maul landing (the client draws them, events.js) */ for (const t of this.hitTargets(
            player,
            d.x,
            d.z,
            d.r,
          )) {
            const h = this.rollHit(player, d.mult);
            this.damage(t, h.dmg, player, h.crit, d.src);
            if (d.frz && t.hp > 0) this.freeze(t, d.frz, player);
            if (d.stun && t.hp > 0) this.stun(t, d.stun, player);
            if (d.imb) this.imbue(player, t, h.dmg, h.dmg, d.imb, 1, d.src);
            if (d.prime && first) {
              first = false;
              this.strikeGems(player, t, { ...h, src: d.src, cast: d.cast, mult: d.mult });
              this.quakeEcho(player, t, { src: d.src, cast: d.cast, mult: d.mult });
            }
          }
          if (d.after) {
            this.spawnZone(
              player,
              d.src,
              d.x,
              d.z,
              (d.after.mult * skillMult(d.src, player.skills[d.src] || 1)) / ACTIVE[d.src].mult,
              0,
              d.after,
            );
          }
        }
      }
    }
    // dodge roll
    if (player.roll) {
      const grid = this.grids[player.zone];
      const step = 9 * dt;
      const nx = player.x + player.roll.dx * step;
      const nz = player.z + player.roll.dz * step;
      if (walkable(grid, nx, nz)) {
        player.x = nx;
        player.z = nz;
      }
      player.roll.t -= dt;
      if (player.roll.t <= 0) player.roll = null;
      player.state = 'roll';
      return;
    }
    // stunned or frozen by a creature: no walking, swinging or casting; potions still work
    if (player.fx?.stun > 0 || player.fx?.frz > 0) {
      player.path = [];
      player.state = player.fx.frz > 0 ? 'frozen' : 'stunned';
      return;
    }
    // leap
    if (player.leap) {
      const leap = player.leap;
      leap.t += dt;
      const k = Math.min(1, leap.t / leap.dur);
      player.x = leap.fx + (leap.tx - leap.fx) * k;
      player.z = leap.fz + (leap.tz - leap.fz) * k;
      player.state = 'leap';
      // (src, imb, el, r: a Comet gem's Flame Vault lands in a burst of fire, combat/moves.js)
      if (k >= 1) {
        player.leap = null;
        if (leap.charge) {
          this.chargeLand(player, leap);
        } else {
          if (leap.el === 'fire') this.fireAt(player, player.x, player.z, leap.r);
          for (const t of this.hitTargets(player, player.x, player.z, leap.r)) {
            const h = this.rollHit(player, leap.mult);
            this.damage(t, h.dmg, player, h.crit, leap.src);
            if (leap.imb) this.imbue(player, t, h.dmg, h.dmg, leap.imb);
            if (leap.stun && t.hp > 0) this.stun(t, leap.stun, player);
          }
        }
        /* charge: Shield Charge's arrival (chargeLand, combat/moves.js); stun: a Shockwave gem */ this.events.push({
          e: 'land',
          id: player.id,
          ...(leap.charge && { ch: 1 }),
          ...(leap.src && { r: +leap.r.toFixed(1), el: leap.el }),
        });
      }
      return;
    }

    let acting = false;
    // ground-targeted skill: walk into range then fire
    if (player.skill && player.skillPos) {
      const skill = ACTIVE[player.skill];
      const distance = Math.hypot(player.skillPos.x - player.x, player.skillPos.z - player.z);
      // at attack speed, like a targeted skill
      if (distance <= skill.range) {
        player.path = [];
        player.rot = Math.atan2(player.skillPos.x - player.x, player.skillPos.z - player.z);
        acting = true;
        if (player.atkCd <= 0.15) {
          this.fire(player, player.skill, null, player.skillPos);
          player.skill = null;
          player.skillPos = null;
        }
      } else {
        player.repathT -= dt;
        if (player.repathT <= 0 || !player.path.length) {
          this.pathTo(player, player.skillPos.x, player.skillPos.z);
          player.repathT = 0.3;
        }
      }
    } else if (player.target) {
      const entity = this.ents.get(player.target);
      if (!this.canHurt(player, entity)) {
        player.target = null;
        player.skill = null;
      } else {
        player.lastTarget = entity.id;
        const range = player.skill ? this.skillRange(player, player.skill) : player.S.range;
        const distance = dist(player, entity);
        if (distance <= range) {
          player.path = [];
          player.rot = Math.atan2(entity.x - player.x, entity.z - player.z);
          acting = true;
          if (player.skill) {
            if (player.atkCd <= 0.15) {
              this.fire(player, player.skill, entity, null);
              player.skill = null;
            }
          } else if (player.atkCd <= 0) {
            // (apsNow: Deadly Momentum)
            const h = this.rollHit(player, 1);
            player.atkCd = 1 / this.apsNow(player);
            if (player.S.ranged) {
              this.events.push({
                e: 'shoot',
                id: player.id,
                tid: entity.id,
                w: player.S.weapon,
                el: player.mastery?.[0],
              });
              player.hitQ.push({ t: 0.18 + distance / 32, tid: entity.id, ...h, any: true, src: 'atk' });
              this.attackExtras(player, entity, h, { delay: 0.18 + distance / 32, source: 'atk' });
            } else {
              this.events.push({ e: 'swing', id: player.id });
              player.hitQ.push({ t: 0.26, tid: entity.id, ...h, src: 'atk' });
              this.attackExtras(player, entity, h, { delay: 0.26, source: 'atk' });
              if (player.S.leg?.oathbreaker && ++player.oathN % 3 === 0) {
                // Oathbreaker: every 3rd blow cleaves all around
                this.events.push({ e: 'skill', id: player.id, s: 'cleave' });
                for (const o of this.hitTargets(player, player.x, player.z, 2.8)) {
                  if (o !== entity) {
                    player.hitQ.push({ t: 0.3, tid: o.id, dmg: h.dmg * 0.5, crit: h.crit, any: true, src: 'oath' });
                  }
                }
              }
            }
          }
        } else {
          player.repathT -= dt;
          if (player.repathT <= 0 || !player.path.length) {
            this.pathTo(player, entity.x, entity.z);
            player.repathT = 0.3;
          }
        }
      }
    }
    const moving = this.stepPath(player, player.S.ms * (1 - this.slowOf(player)), dt);
    if (moving) {
      player.state = 'run';
    } else if (acting) {
      player.state = 'fight';
    } else {
      player.state = 'idle';
    }
    // gold is picked up just by walking over it; items still need a click
    if (player.hp > 0) {
      for (const l of this.loot.values()) {
        if (
          l.gold &&
          l.zone === player.zone &&
          (!l.own || l.own === player.id) &&
          Math.abs(player.x - l.x) < GOLD_REACH &&
          Math.abs(player.z - l.z) < GOLD_REACH &&
          Math.hypot(player.x - l.x, player.z - l.z) < GOLD_REACH
        ) {
          player.gold += l.gold;
          this.loot.delete(l.id);
          this.events.push({ e: 'gold', id: player.id, amt: l.gold });
          player.dirty = true;
          if (player.pickup === l.id) player.pickup = null;
        }
      }
    }
    if (player.brz != null) {
      // walking to a brazier: light it on arrival
      const D = player.dg && this.dungeons.get(player.dg);
      const B = D?.ob && DUNGEONS[D.key].braziers[player.brz];
      if (!B || D.ob.br[player.brz] || player.zone !== D.zone) {
        player.brz = null;
      } else if (Math.hypot(player.x - B.x, player.z - B.z) <= 2.2) {
        this.lightBrazier(D, player.brz);
        player.brz = null;
        player.path = [];
      } else if (!moving) this.pathTo(player, B.x, B.z);
    }
    if (player.chest) {
      // walking to a chest: open it on arrival
      const chest = this.chests.get(player.chest);
      if (!chest || chest.open || chest.zone !== player.zone) {
        player.chest = null;
      } else if (Math.hypot(player.x - chest.x, player.z - chest.z) <= CHEST_RULES.reach) {
        player.chest = null;
        player.path = [];
        this.openChest(player, chest);
      } else if (!moving) this.pathTo(player, chest.x, chest.z);
    }
    if (player.pickup) {
      const l = this.loot.get(player.pickup);
      // (someone else's loot: only they can take it)
      if (!l || l.zone !== player.zone || (l.own && l.own !== player.id)) {
        player.pickup = null;
      } else if (Math.hypot(player.x - l.x, player.z - l.z) < 1.3) {
        player.pickup = null;
        player.path = []; // he stops where he reaches it, so the client can show him bending for it
        if (l.gold) {
          player.gold += l.gold;
          this.loot.delete(l.id);
          this.events.push({ e: 'gold', id: player.id, amt: l.gold });
          player.dirty = true;
        } else if (l.mat) {
          player.mats[l.mat] = (player.mats[l.mat] || 0) + l.n;
          this.loot.delete(l.id);
          this.events.push({
            e: 'picked',
            id: player.id,
            n: `${MATS[l.mat].name} ×${l.n}`,
            r: l.mat === 'gstone' ? 2 : 0,
          });
          player.dirty = true;
          this.qEvent(player, 'tut', { k: 'pickup' });
        } else if (l.qi) {
          // a quest item: only the player it dropped for, and only while the quest still wants it
          if (l.owner !== player.id && !(l.dg && l.dg === player.dg)) {
            this.events.push({ e: 'deny', id: player.id, msg: 'That is not yours' });
          } else if (l.rune) {
            this.loot.delete(l.id);
            this.takeRune(player);
          } else {
            this.loot.delete(l.id);
            const step = player.qstate[l.q] && stepOf(player, l.q);
            if (step?.type === 'loot' && step.item === l.qi) {
              this.events.push({ e: 'qitem', id: player.id, q: l.q, item: l.qi });
              this.qAdvance(player, l.q, 1);
            }
          }
        } else {
          const q0 = l.item.qty;
          const stone = l.item.slot === 'stone' || l.item.slot === 'book';
          const got = this.addToInv(player, l.item);
          if (got === true) {
            this.loot.delete(l.id);
            this.events.push({
              e: 'picked',
              id: player.id,
              n: stone ? `${l.item.name} ×${q0}` : itemName(l.item),
              r: l.item.rarity,
              ...(stone ? { c: STONES[l.item.base]?.col } : {}),
            });
            this.qEvent(player, 'tut', { k: 'pickup' });
          } else if (got === 'part') {
            this.events.push({
              e: 'picked',
              id: player.id,
              n: stone
                ? `${l.item.name} ×${q0 - l.item.qty} (your bag is full)`
                : itemName(l.item) + ' (your belt is full)',
              r: 0,
              ...(stone ? { c: STONES[l.item.base]?.col } : {}),
            });
          } else {
            this.events.push({
              e: 'deny',
              id: player.id,
              msg:
                l.item.slot === 'potion'
                  ? `Your belt holds ${beltCap(player.equip, l.item.base)} ${
                      l.item.base === 'hp_potion' ? 'healing' : 'mana'
                    } potions`
                  : 'Inventory full',
            });
          }
        }
      } else if (!moving) this.pathTo(player, l.x, l.z);
    }
    if (player.portal === 'tp-back' || player.portal === 'tp-home') {
      const T = player.tp;
      let at;
      if (!T) {
        at = null;
      } else if (player.portal === 'tp-back') {
        at = T.home;
      } else {
        at = T.from;
      }
      if (!at || (player.portal === 'tp-back' ? player.zone !== 'town' : player.zone !== T.from.zone)) {
        player.portal = null;
      } else if (Math.hypot(player.x - at.x, player.z - at.z) < 0.9) {
        if (player.portal === 'tp-back') {
          this.useTownPortal(player);
        } else {
          player.portal = null;
          Object.assign(player, { zone: 'town', x: T.home.x + 0.8, z: T.home.z + 0.8, path: [] });
          this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'tp' });
        }
      } else if (!moving) player.portal = null;
    } else if (player.portal === 'dg-home') {
      const D = player.dg && this.dungeons.get(player.dg);
      if (!D?.home) {
        player.portal = null;
      } else if (Math.hypot(player.x - D.home.x, player.z - D.home.z) < 0.9) {
        player.portal = null;
        this.leaveDungeon(player);
      } else if (!moving) player.portal = null;
    } else if (player.portal) {
      const portal = PORTALS.find(portal => portal.id === player.portal);
      if (portal && Math.hypot(player.x - portal.x, player.z - portal.z) < 0.6 && portal.dungeon) {
        player.portal = null;
        this.enterDungeon(player, portal.dungeon);
      } else if (portal && Math.hypot(player.x - portal.x, player.z - portal.z) < 0.6 && portal.leave) {
        player.portal = null;
        this.leaveDungeon(player);
      } else if (portal && Math.hypot(player.x - portal.x, player.z - portal.z) < 0.6) {
        const to = portal.to === 'home' ? homeZone(player) : portal.to;
        Object.assign(player, {
          zone: to,
          x: portal.tx,
          z: portal.tz,
          path: [],
          portal: null,
          rot:
            portal.to === 'tavern' || portal.to === 'home' || portal.to === 'farm' || portal.to === 'market'
              ? Math.PI
              : 0,
        });
        this.events.push({ e: 'portal', id: player.id, zone: to });
        if (portal.to === 'home') this.qEvent(player, 'home');
      } else if (!moving) player.portal = null;
    }
  }

  tickEnemy(creature, dt) {
    // a broken Rift Stone, a wave creature: gone, not back
    if (creature.hp <= 0) {
      if (creature.temp || creature.def.stone) {
        if ((creature.goneT = (creature.goneT ?? 3) - dt) <= 0) this.ents.delete(creature.id);
        return;
      }
      // dungeon monsters never come back
      if (creature.dg) return;
      creature.respawnT -= dt;
      if (creature.respawnT <= 0) this.resetEnemy(creature);
      return;
    }
    if (creature.def.still) {
      // a thing, not a creature (the Matron's crystal pillars, Rift Stones)
      creature.state = 'idle';
      creature.aggro = null;
      if (creature.def.stone && !creature.dg && creature.hp >= creature.maxHp && (creature.scaleT -= dt) <= 0) {
        // a wild Rift Stone, untouched, keeps to the level of the nearest player (as the wild creatures do)
        creature.scaleT = 1;
        let near = null;
        let nd = STONE_LEVEL_REACH;
        for (const target of this.targets) {
          if (target.zone === creature.zone) {
            const distance = dist(target, creature);
            if (distance < nd) {
              nd = distance;
              near = target;
            }
          }
        }
        if (near) this.scaleTo(creature, near);
      }
      return;
    }
    // a wave creature left alone goes back into the rift
    if (creature.temp && !creature.aggro && (creature.idleT = (creature.idleT || 0) + dt) > RIFT.fade) {
      this.ents.delete(creature.id);
      return;
    } else if (creature.aggro) creature.idleT = 0;
    const slow = this.slowOf(creature);
    creature.atkCd = Math.max(0, creature.atkCd - dt * (1 - slow));
    if (creature.howlT > 0 && (creature.howlT -= dt) <= 0) creature.atkMul = null;
    // a rage wearing off (enemy-skills.js)   // a Pack Leader's howl wearing off (enemy-skills.js)
    if (creature.rageT > 0 && (creature.rageT -= dt) <= 0) creature.rageSpd = 0;
    // dragged in by a Vortex gem's Frost Nova (vortex, combat/slams.js): slides to its spot, then goes on
    if (creature.pull) {
      const pull = creature.pull;
      const k = Math.min(1, dt / pull.t);
      creature.x += (pull.x - creature.x) * k;
      creature.z += (pull.z - creature.z) * k;
      if ((pull.t -= dt) <= 0) creature.pull = null;
      return;
    }
    // (stunned or frozen mid-skill: the skill is broken off) // frozen solid, or stunned (the warrior): no moving, no
    // swinging
    if (creature.fx?.frz > 0 || creature.fx?.stun > 0) {
      if (creature.sk?.cast && !creature.sk.cast.go) creature.sk.cast = null;
      creature.state = creature.fx.frz > 0 ? 'frozen' : 'stunned';
      return;
    }
    const d = creature.def;
    if (!creature.aggro && !creature.returning) {
      let best = null;
      let aggro = d.aggro;
      // on the main map: creatures leave players alone until attacked (damage makes them, and their pack, fight back);
      // they still go for someone you escort. In the dungeons they attack on sight, as before.
      for (const target of this.targets) {
        if (target.hp > 0 && target.zone === creature.zone && (creature.dg || target.kind !== 'player')) {
          const distance = dist(target, creature);
          if (distance < aggro) {
            aggro = distance;
            best = target;
          }
        }
      }
      if (best) this.engage(creature, best.id);
    }
    if (creature.roarT > 0) {
      creature.roarT -= dt;
      creature.state = 'fight';
      if (creature.aggro) {
        const entity = this.ents.get(creature.aggro);
        if (entity) creature.rot = Math.atan2(entity.x - creature.x, entity.z - creature.z);
      }
      return;
    }
    let moving = false;
    let acting = false;
    if (creature.aggro) {
      const entity = this.ents.get(creature.aggro);
      // its own skill (shared/sim/enemy-skills.js)
      if (ENEMY_SKILL[creature.kind] && this.tickSkill(creature, dt, entity)) return;
      // a boss's or a guardian's own abilities
      const ai = BOSS_AI[creature.kind];
      if (ai && this[ai](creature, dt)) return;
      // (a playtest: a kiting archer dragged Warlord Brannoc past 24 m again and again, so he healed to full and was
      // never killed) in the wilds a creature still being hit (in the last 5 s) keeps fighting up to 60 m from home;
      // left alone, it goes back from 24 m as before
      const far = dist(creature, creature.home);
      const leash = creature.dg ? far > 60 : far > 60 || (far > 24 && this.time - (creature.lastHurt ?? -99) > 5);
      if (!entity || entity.hp <= 0 || entity.zone !== creature.zone || leash) {
        creature.aggro = null;
        creature.tactics = null;
        creature.returning = true;
        this.pathTo(creature, creature.home.x, creature.home.z);
      } else {
        const speed = d.speed * FIGHT.speed * (1 - slow) * (creature.rageT > 0 ? creature.rageSpd : 1);
        if (dist(creature, entity) <= (d.reach || 1.6)) {
          moving = fightInReach(this, creature, entity, dt * speed);
          acting = true;
        } else {
          pursue(this, creature, entity, dt);
          moving = this.stepPath(creature, speed, dt);
        }
      }
    } else if (creature.returning) {
      // no healing while still being shot at (a kiter past the 60 m cap)
      if (this.time - (creature.lastHurt ?? -99) > 5) {
        creature.hp = Math.min(creature.maxHp, creature.hp + creature.maxHp * 0.25 * dt);
      }
      moving = this.stepPath(creature, d.speed * 1.1, dt);
      if (!moving) creature.returning = false;
    } else {
      creature.wanderT -= dt;
      if (creature.wanderT <= 0) {
        creature.wanderT = rnd(3, 7);
        const a = Math.random() * 6.28;
        const r = rnd(1, 4);
        const x = creature.home.x + Math.cos(a) * r;
        const z = creature.home.z + Math.sin(a) * r;
        if (walkable(this.grids[creature.zone], x, z)) this.pathTo(creature, x, z);
      }
      // an idle stroll
      moving = this.stepPath(creature, 0.55, dt);
      if (moving) {
        creature.state = 'walk';
        return;
      }
    }
    if (moving) {
      creature.state = 'run';
    } else if (acting) {
      creature.state = 'fight';
    } else {
      creature.state = 'idle';
    }
  }

  // an enemy notices a player: bears roar first, wolves call the rest of their pack
  engage(e, pid) {
    if (e.aggro === pid) return;
    const fresh = !e.aggro;
    const who = this.ents.get(pid);
    if (fresh) this.scaleTo(e, who);
    e.aggro = pid;
    e.returning = false;
    this.events.push({ e: 'aggro', id: e.id });
    if (fresh && e.def.roar) e.roarT = e.def.roar;
    if (e.def.pack && e.spawn.pack) {
      for (const entity of this.ents.values()) {
        if (
          entity !== e &&
          entity.kind !== 'player' &&
          entity.hp > 0 &&
          !entity.aggro &&
          entity.spawn?.pack === e.spawn.pack &&
          dist(entity, e) < 7
        ) {
          this.scaleTo(entity, who);
          entity.aggro = pid;
          entity.returning = false;
          this.events.push({ e: 'aggro', id: entity.id });
        }
      }
    }
  }

  // keep creatures and players from standing inside each other. A grid of 0.75 m cells, so each one is only checked
  // against its neighbours (comparing every pair grew with the square of the number of creatures)
  separate() {
    const arr = (this._sepArr ||= []);
    const grid = (this._sepGrid ||= new Map());
    const C = 0.75;
    arr.length = 0;
    grid.clear();
    for (const entity of this.ents.values()) {
      if (entity.hp > 0 && !entity.roll && !entity.leap) arr.push(entity);
    }
    const key = (e, dx, dz) =>
      (ZONE_NUMBERS[e.zone] ?? 9) * 4e6 + (Math.floor(e.x / C) + dx + 1000) * 2000 + (Math.floor(e.z / C) + dz + 1000);
    for (let index = 0; index < arr.length; index++) {
      const e = arr[index];
      const k = key(e, 0, 0);
      e._si = index;
      let b = grid.get(k);
      if (!b) grid.set(k, (b = []));
      b.push(e);
    }
    for (let index = 0; index < arr.length; index++) {
      const a = arr[index];
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const cell = grid.get(key(a, ox, oz));
          if (!cell) continue;
          for (const b of cell) {
            // each pair once
            if (b._si <= index) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const distance = Math.hypot(dx, dz);
            const min = 0.75;
            if (distance > 0.001 && distance < min) {
              const push = (min - distance) / 2;
              const nx = (dx / distance) * push;
              const nz = (dz / distance) * push;
              const grid = this.grids[a.zone];
              if (!a.def?.still && walkable(grid, a.x - nx, a.z - nz)) {
                a.x -= nx;
                a.z -= nz;
              }
              if (!b.def?.still && walkable(grid, b.x + nx, b.z + nz)) {
                b.x += nx;
                b.z += nz;
              }
            }
          }
        }
      }
    }
  }

  // shared state (everyone sees this)
  // every chest (a few dozen at most); sent only when something changed (server.js)
  chestList() {
    return [...this.chests.values()].map(chest => ({
      id: chest.id,
      zn: chest.zone,
      x: chest.x,
      z: chest.z,
      r: +chest.rot.toFixed(2),
      k: chest.kind,
      o: chest.open ? 1 : 0,
    }));
  }

  snapshot() {
    const ents = [];
    for (const entity of this.ents.values()) {
      const o = {
        id: entity.id,
        k: entity.kind,
        n: entity.name,
        zn: entity.zone,
        x: +entity.x.toFixed(2),
        z: +entity.z.toFixed(2),
        r: +entity.rot.toFixed(2),
        hp: Math.ceil(entity.hp),
        mhp: entity.maxHp,
        st: entity.state,
        lv: entity.level,
      };
      // a bounty's hunted creature (shared/sim/bounty.js): named on its label for everyone
      if (entity.hunt) o.hn = 1;
      // the Crystal Matron's shield is up ('sh' is a player's shield item)
      if (entity.shield) o.ms = 1;
      // the Colossus's ice armour ('ar' is a player's armour pieces)
      if (entity.armour) o.ia = 1;
      // 1 burning, 2 poisoned (o.ps stacks), 4 chilled, 8 frozen, 16 marked, 32 shocked (o.sk stacks), 1024 the party's
      // quarry (Power Shot in a party, shared/sim/party.js), 512 a charged Shock (its next hit lands harder)
      if (entity.fx) {
        const f = entity.fx;
        const b =
          (f.ign ? 1 : 0) |
          (f.psn ? 2 : 0) |
          (f.chill ? 4 : 0) |
          (f.frz > 0 ? 8 : 0) |
          (f.mark > 0 ? 16 : 0) |
          (f.shock ? 32 : 0) |
          (f.stun > 0 ? 128 : 0) |
          (f.sunder ? 256 : 0) |
          (f.shock?.next ? 512 : 0) |
          (f.hunt ? 1024 : 0);
        if (b) {
          o.fx = b;
          if (f.psn) o.ps = f.psn.length;
          if (f.shock) o.sk = f.shock.n;
        }
      }
      if (entity.kind === 'escort') o.lk = entity.look;
      // hostile: in a dungeon, or fighting someone (main-map creatures are passive until attacked)
      if (entity.kind !== 'player' && entity.kind !== 'escort' && (entity.dg || entity.aggro)) {
        o.ag = 1;
      }
      // fighting someone right now: the only creatures a skill picks by itself (auto-target)
      if (entity.aggro && entity.kind !== 'player' && entity.kind !== 'escort') o.fg = 1;
      if (entity.kind === 'player') {
        const glints = forgeGlints(entity.equip);
        if (glints) o.glints = glints;
        Object.assign(o, {
          lk: entity.look,
          cls: entity.cls,
          xp: entity.xp,
          xpn: xpNeed(entity.level),
          mp: Math.floor(entity.mp),
          mmp: entity.maxMp,
          tg: entity.target,
          dt: +entity.deadT.toFixed(1),
          pvp: entity.pvp,
          wp: entity.S.weapon,
          sh: entity.S.shield,
          wq: armourCode(entity.equip.weapon),
          wl: weaponLook(entity.equip.weapon),
          sq: armourCode(entity.equip.offhand),
          ar: ARMOUR_SLOTS.map(slot => armourCode(entity.equip[slot])),
          bf: entity.buffs.map(buff => buff.s),
          lp: entity.leap ? +(entity.leap.t / entity.leap.dur).toFixed(2) : undefined,
          cd: { p: 0, h: +entity.potCd.toFixed(2) },
        });
      }
      ents.push(o);
    }
    const loot = [];
    // ow: whose it is (personal loot: server.js sends it to them alone)
    for (const l of this.loot.values()) {
      let o;
      if (l.gold) {
        o = { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), g: l.gold };
      } else if (l.mat) {
        o = { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), m: l.mat, mn: l.n };
      } else if (l.qi) {
        o = { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), qi: l.qi, o: l.owner };
      } else {
        o = {
          id: l.id,
          zn: l.zone,
          x: +l.x.toFixed(2),
          z: +l.z.toFixed(2),
          n: itemName(l.item),
          r: l.item.rarity,
          b: l.item.base,
          q: l.item.qty,
          lv: l.item.lvl,
          ...(l.item.look && { ll: l.item.look.lvl }),
        };
      }
      if (l.own) o.ow = l.own;
      loot.push(o);
    }
    const tps = []; // open town portals, both ends: [owner id, owner name, zone, x, z, 1 if the town end]
    for (const entity of this.ents.values()) {
      if (entity.kind === 'player' && entity.tp) {
        const T = entity.tp;
        tps.push(
          [entity.id, entity.name, 'town', +T.home.x.toFixed(2), +T.home.z.toFixed(2), 1],
          [entity.id, entity.name, T.from.zone, +T.from.x.toFixed(2), +T.from.z.toFixed(2), 0],
        );
      }
    }
    const events = this.events;
    this.events = [];
    return {
      t: 'snap',
      time: +this.time.toFixed(2),
      dp: +this.dayPhase().toFixed(5),
      ents,
      loot,
      tps,
      ev: events,
      chestVer: this.chestVer,
    };
  }

  // private state for one player (sent only to them). Full inventory only when it changed.
  privateFor(id) {
    const entity = this.ents.get(id);
    if (!entity || entity.kind !== 'player') return null;
    const me = {
      cds: Object.fromEntries(Object.entries(entity.cds).map(([k, v]) => [k, +v.toFixed(2)])),
      roll: +entity.rollCd.toFixed(2),
      pot: +entity.potCd.toFixed(2),
      buffs: entity.buffs.map(buff => ({
        s: buff.s,
        t: +buff.t.toFixed(1),
        ...(buff.d && { d: +buff.d.toFixed(1) }),
        ...(buff.stats && Object.keys(buff.stats).length && { st: buff.stats }),
        ...(buff.from && { from: 1 }),
        ...(buff.n && { n: buff.n }),
      })), // (d, st: the buff bar's full length and what it gives)
      hp: Math.ceil(entity.hp),
      mp: Math.floor(entity.mp),
      st: Math.floor(entity.st),
      mst: entity.maxSt,
      ...(entity.hotHp?.left > 0 && { hpp: Math.round(entity.hotHp.left) }),
      ...(entity.hotMp?.left > 0 && { mpp: Math.round(entity.hotMp.left) }),
      ptier: entity.ptier,
    }; // hpp/mpp: what potions are still restoring
    // the cave's objective, for the tracker
    const D = entity.dg && this.dungeons.get(entity.dg);
    me.dg = D
      ? {
          k: D.killed,
          n: D.total,
          ph: D.phase,
          dk: D.key,
          ...(D.home && { ho: [D.home.x, D.home.z] }),
          ...(D.ob && { br: D.ob.br, open: Object.keys(D.ob.open), ru: D.ob.runes, mini: D.ob.minis }),
          ...(D.boss?.bs?.phase && D.boss.hp > 0 && { bp: D.boss.bs.phase, ba: D.boss.armour ? 1 : 0 }),
        }
      : null;
    // the whole stash, when it has changed
    const st = this.stashOf(entity);
    if (st && entity.stashSent !== st.ver) {
      entity.stashSent = st.ver;
      me.stash = st.tabs;
    }
    this.tradeView(entity, me); // an open trade, a trade request
    // the board (new contracts at dawn) and where your hunted creature is
    const bounty = this.bountyBoard(entity);
    const hunt = this.huntPos(entity);
    if (hunt) me.hunt = hunt;
    if (entity.dirty) {
      entity.dirty = false;
      Object.assign(me, {
        full: true,
        name: entity.name,
        cls: entity.cls,
        level: entity.level,
        gold: entity.gold,
        mats: entity.mats,
        inv: entity.inv,
        equip: entity.equip,
        skills: entity.skills,
        bar: entity.bar,
        skillPts: entity.skillPts,
        sockets: entity.sockets || {},
        gems: entity.gems || {},
        passives: [...entity.passives],
        passivePts: entity.passivePts,
        attrPick: entity.attrPick || {},
        ...(entity.treeReset && { treeReset: 1 }),
        paths: entity.paths,
        stats: entity.S,
        vendor: entity.vendor,
        pvp: entity.pvp,
        kills: entity.kills,
        record: entity.record,
        played: this.secondsPlayed(entity),
        quests: entity.quests,
        qstate: entity.qstate,
        flags: entity.flags,
        bounty,
        dawn: this.bountyDawnIn(),
      });
    }
    return me;
  }
}

// the parts' methods onto the Sim (each part is a class only to hold its methods); a name in two places is an error
for (const P of [
  CreaturesPart,
  DungeonsPart,
  PlayersPart,
  ItemsPart,
  LearningPart,
  CastingPart,
  FirePart,
  UseGemsPart,
  AttacksPart,
  ArrowsPart,
  ArrowFlightPart,
  PlantingPart,
  BlastsPart,
  SlamsPart,
  BuffsPart,
  MovesPart,
  TargetsPart,
  DamagePart,
  DefencePart,
  HitPowerPart,
  OnHitPart,
  StrikesPart,
  OnDeathPart,
  KillsPart,
  GroundSkillsPart,
  GroundPulsesPart,
  StatusPart,
  QuestsPart,
  BountyPart,
  ArmouryPart,
  LooksPart,
  EnemySkillsPart,
  PartyPart,
  TradePart,
]) {
  for (const k of Object.getOwnPropertyNames(P.prototype)) {
    if (k === 'constructor') continue;
    if (Object.prototype.hasOwnProperty.call(Sim.prototype, k)) {
      throw new Error('Sim: ' + k + ' is defined twice');
    }
    Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(P.prototype, k));
  }
}
