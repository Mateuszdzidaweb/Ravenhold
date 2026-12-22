// Quests (Act 1, shared/quests.js), escorts and experience.
// Part of the Sim (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim and they
// call each other and the rest of it as before.
import { SLOTS, genItem, genStone, vendorStock } from '../items.js';
import { baseZone } from '../dungeon.js';
import {
  ACT1,
  QUESTS,
  QUEST_NPCS,
  questMats,
  questRewardItem,
  questState,
  stepGift,
  stepGoal,
  stepOf,
} from '../quests.js';
import { isMonster } from '../records.js';
import { xpNeed } from './character.js';
import { dist } from './maths.js';

// The people you escort: how fast they walk, how far ahead of you they go before they wait, and their (weak) fighting.
const ESCORT = { speed: 1.7, leash: 6, fightRange: 6, reach: 1.7, atkRate: 1.5, dmg: [2, 4], dmgLvl: 0.5 };

// A kill step without `kinds` counts every monster.
function countsAsKill(step, death) {
  return step.kinds ? step.kinds.includes(death.kind) : death.ofMonster;
}

// A step for any dungeon counts how many are cleared, so it must see each clear once: what `dungeonProgress` repeats
// about the copy a player is in does not count.
function countsForDungeonStep(step, event) {
  if (step.dk === 'any') return event.justCleared === true;
  return (step.dk || 'glacier') === event.dk;
}

export class QuestsPart {
  // ------------------------------------------------------------ quests (Act 1, shared/quests.js)
  startQuest(player, id) {
    player.qstate[id] = { s: 0, n: 0, got: [] };
    player.dirty = true;
    this.events.push({ e: 'questaccept', id: player.id, q: id });
    this.onStep(player, id);
  }

  // quests marked auto (the tutorial) start as soon as they can
  autoQuests(player) {
    for (const id of ACT1) {
      if (QUESTS[id].auto && questState(player, id) === 'offer') this.startQuest(player, id);
    }
  }

  // something happened that a quest step may be waiting for
  qEvent(player, type, d = {}) {
    for (const id of Object.keys(player.qstate)) {
      const step = QUESTS[id].steps[player.qstate[id].s];
      if (!step || step.type !== type) continue;
      if (type === 'kill' && !countsAsKill(step, d)) continue;
      if (type === 'loot' && !step.kinds.includes(d.kind)) continue;
      if (type === 'talk' && step.npc !== d.npc) continue;
      // a control learned (tutorial)
      if (type === 'tut' && step.k !== d.k) continue;
      // a chest in that region / of that kind
      if (type === 'chest' && ((step.region && step.region !== d.region) || (step.kind && step.kind !== d.kind))) {
        continue;
      }
      // a Rift Stone inside that dungeon
      if (type === 'stone' && step.dk && step.dk !== d.dk) continue;
      // that waystone lit (shared/waystones.js)
      if (type === 'way' && step.id !== d.id) continue;
      // a dungeon's objectives (Frostfang Glacier): counts can only go up
      if (type === 'dungeon') {
        if (step.ev !== d.ev || !countsForDungeonStep(step, d)) continue;
        const want = d.n ?? player.qstate[id].n + 1;
        const k = want - player.qstate[id].n;
        if (k > 0) this.qAdvance(player, id, k);
        continue;
      }
      if (type === 'loot') {
        this.dropQuestItem(player, id, step, d);
        continue;
      }
      this.qAdvance(player, id, 1);
    }
  }

  // a creature's death, for the quests of one player
  questKill(player, creature) {
    const { kind, zone, x, z } = creature;
    this.qEvent(player, 'kill', { kind, ofMonster: isMonster(creature) });
    this.qEvent(player, 'loot', { kind, zone, x, z });
  }

  // a "collect from enemies" step: the item drops at the body for that player only, to be picked up by hand.
  // Every miss raises the next chance by a quarter, so a pack of spawns always gives enough before it's cleared.
  dropQuestItem(player, id, step, d) {
    const st = player.qstate[id];
    const onGround = [...this.loot.values()].filter(l => l.qi && l.owner === player.id && l.q === id).length;
    if (st.n + onGround >= step.goal) return;
    if (Math.random() >= step.chance + 0.25 * (st.miss || 0)) {
      st.miss = (st.miss || 0) + 1;
      return;
    }
    st.miss = 0;
    const a = Math.random() * Math.PI * 2;
    this.dropLoot(d.zone, d.x + Math.cos(a) * 0.6, d.z + Math.sin(a) * 0.6, { qi: step.item, q: id, owner: player.id });
  }

  qReach(player) {
    // a place in town, or (zone 'home') in your house
    for (const id of Object.keys(player.qstate)) {
      const step = stepOf(player, id);
      if (
        step?.type === 'reach' &&
        baseZone(player.zone) === (step.zone || 'town') &&
        Math.hypot(player.x - step.x, player.z - step.z) < step.r
      ) {
        this.qAdvance(player, id, 1);
      }
    }
  }

  qAdvance(player, id, k) {
    const quest = QUESTS[id];
    const st = player.qstate[id];
    const step = quest.steps[st.s];
    if (!step) return;
    st.n += k;
    player.dirty = true;
    this.events.push({ e: 'qprog', id: player.id, q: id, s: st.s, n: st.n });
    if (st.n < stepGoal(step)) return;
    st.s++;
    st.n = 0;
    st.got = [];
    if (st.s < quest.steps.length) {
      this.events.push({ e: 'qstep', id: player.id, q: id, s: st.s });
      this.onStep(player, id);
    } else if (!quest.to) this.completeQuest(player, id);
    else this.events.push({ e: 'qready', id: player.id, q: id });
  }

  // a step begins: an escort sets off; a tutorial step already done counts at once
  onStep(player, id) {
    const step = stepOf(player, id);
    if (!step) return;
    if (step.give) this.giveStep(player, id, step);
    if (step.type === 'escort') {
      this.spawnEscort(player, id);
    } else if (
      step.type === 'equip' &&
      SLOTS.some(slot => slot !== 'weapon' && slot !== 'body' && player.equip[slot])
    ) {
      this.qAdvance(player, id, 1);
    } else if (step.type === 'dungeon') {
      // already done in the copy you're in: it counts at once
      this.dungeonProgress(player);
    } else if (step.type === 'home' && baseZone(player.zone) === 'home') {
      // already in your house
      this.qAdvance(player, id, 1);
    } else if (step.type === 'way' && player.flags.ways?.includes(step.id)) {
      // that waystone is already lit
      this.qAdvance(player, id, 1);
    }
    // (found by the playtest bot) a point spent before the step began counts: a player who spends the level-2 skill
    // point or the first passive point at once would otherwise wait a whole level for "learn a skill" / "spend a
    // passive point"
    else if (
      step.type === 'learn' &&
      (Object.keys(player.paths || {}).length || Object.values(player.skills).some(skill => skill > 1))
    ) {
      this.qAdvance(player, id, 1);
    } else if (step.type === 'passive' && player.passives.size > 1) {
      this.qAdvance(player, id, 1);
    }
    // "pick up what the wolves dropped": so the lesson never waits on a lucky drop, something falls at your feet as it
    // begins (yours alone); anything you pick up counts
    else if (step.type === 'tut' && step.k === 'pickup' && player.hp > 0) {
      const a = Math.random() * Math.PI * 2;
      this.dropLoot(player.zone, player.x + Math.cos(a) * 1.4, player.z + Math.sin(a) * 1.4, {
        item: genItem(Math.max(1, player.level), { rarity: 0 }),
        own: player.id,
      });
    }
  }

  // (a playtest of all seven builds: two bots could not forge for 'fireice' with no Golden Stone) a step's `give`
  // (shared/quests.js stepGift), handed over once: onStep also runs at every login, so qstate.gave.at keeps the steps
  // that gave
  giveStep(player, id, step) {
    const st = player.qstate[id];
    const g = (st.gave ||= { scrap: 0, gstone: 0, at: [] });
    if (g.at.includes(st.s)) return;
    const G = stepGift(player, step);
    g.at.push(st.s);
    g.scrap += G.scrap;
    g.gstone += G.gstone;
    player.dirty = true;
    if (G.scrap || G.gstone) {
      player.mats.scrap += G.scrap;
      player.mats.gstone += G.gstone;
      this.events.push({ e: 'mats', id: player.id, scrap: G.scrap, gstone: G.gstone, why: 'quest' });
    }
    for (const r of G.items) {
      const stone = genStone(r.stone, r.qty || 1);
      const got = this.addToInv(player, stone);
      // a full bag: at your feet
      if (got !== true) {
        this.dropLoot(player.zone, player.x, player.z, { item: stone, own: player.id });
      }
      this.events.push({ e: 'picked', id: player.id, n: `${stone.name} ×${r.qty || 1}`, r: 0 });
    }
  }

  // hand in: gold, items and experience
  completeQuest(player, id) {
    // M: the mats less what its steps gave
    const reward = QUESTS[id].reward;
    const M = questMats(player, id);
    player.quests[id] = true;
    delete player.qstate[id];
    if (reward.gold) {
      player.gold += reward.gold;
      this.events.push({ e: 'gold', id: player.id, amt: reward.gold, why: 'quest' });
    }
    // a bonus for good (lastingStats), from this moment on
    if (reward.stats) this.recalc(player);
    // a boss quest: a passive point (the v4 tree)
    if (reward.passive) {
      player.passivePts += reward.passive;
      this.events.push({ e: 'qpassive', id: player.id, n: reward.passive });
    }
    // Iron Scrap and Golden Stones
    if (M && (M.scrap || M.gstone)) {
      player.mats.scrap += M.scrap;
      player.mats.gstone += M.gstone;
      this.events.push({ e: 'mats', id: player.id, scrap: M.scrap, gstone: M.gstone, why: 'quest' });
    }
    for (const [index, value] of reward.items.entries()) {
      const item = this.retier(player, questRewardItem(player, id, index));
      const got = this.addToInv(player, item);
      // bag (or belt) full: it, or what's left of it, lands at your feet
      if (got !== true) {
        this.dropLoot(player.zone, player.x, player.z, { item: item, own: player.id });
      }
      this.events.push({
        e: 'picked',
        id: player.id,
        n: value.potion || value.stone ? `${item.name} ×${value.qty || 1}` : item.name,
        r: item.rarity || 0,
      });
    }
    this.giveXp(player, reward.xp);
    player.dirty = true;
    this.events.push({ e: 'questdone', id: player.id, q: id });
    this.autoQuests(player);
  }

  // ---- escorts: someone walks a path while you keep them alive; they wait whenever you're more than 10 m away
  spawnEscort(player, qid) {
    const step = stepOf(player, qid);
    const questNpc = QUEST_NPCS[step.npc];
    const id = 'x' + this.nextId++;
    const [x, z] = step.path[0];
    for (const entity of [...this.ents.values()]) {
      if (entity.kind === 'escort' && entity.owner === player.id && entity.qid === qid) {
        this.ents.delete(entity.id);
      }
    }
    this.ents.set(id, {
      id,
      kind: 'escort',
      owner: player.id,
      qid,
      npc: step.npc,
      name: questNpc.name,
      look: questNpc.look,
      zone: 'town',
      x,
      z,
      rot: 0,
      level: player.level,
      hp: step.hp,
      maxHp: step.hp,
      armor: 2 * player.level,
      path: [],
      wp: 1,
      repathT: 0,
      atkCd: 0,
      state: 'idle',
      hitQ: [],
      lastHurt: -99,
      fx: null,
      def: {},
      buffs: [],
    });
  }

  tickEscort(creature, dt) {
    const entity = this.ents.get(creature.owner);
    const step = entity?.qstate?.[creature.qid] && stepOf(entity, creature.qid);
    if (!step || step.type !== 'escort') {
      this.ents.delete(creature.id);
      return;
    }
    if (creature.hp < creature.maxHp && this.time - creature.lastHurt > 4) {
      creature.hp = Math.min(creature.maxHp, creature.hp + creature.maxHp * 0.02 * dt);
    }
    // fights back when something comes for him, with weak blows: you are the one who has to win the fight
    creature.atkCd = Math.max(0, creature.atkCd - dt);
    let foe = null;
    let fightRange = ESCORT.fightRange;
    for (const entity of this.ents.values()) {
      if (entity.aggro === creature.id && entity.hp > 0 && entity.zone === creature.zone) {
        const distance = dist(entity, creature);
        if (distance < fightRange) {
          fightRange = distance;
          foe = entity;
        }
      }
    }
    if (foe) {
      creature.rot = Math.atan2(foe.x - creature.x, foe.z - creature.z);
      if (fightRange > ESCORT.reach) {
        if (!creature.path.length || (creature.repathT -= dt) <= 0) {
          this.pathTo(creature, foe.x, foe.z);
          creature.repathT = 0.4;
        }
        creature.state = this.stepPath(creature, ESCORT.speed, dt) ? 'walk' : 'fight';
      } else {
        creature.path = [];
        creature.state = 'fight';
        if (creature.atkCd <= 0) {
          creature.atkCd = ESCORT.atkRate;
          this.events.push({ e: 'swing', id: creature.id });
          this.damage(
            foe,
            ESCORT.dmg[0] + Math.random() * (ESCORT.dmg[1] - ESCORT.dmg[0]) + creature.level * ESCORT.dmgLvl,
            creature,
            false,
            'escort',
          );
        }
      }
      return;
    }
    // waits for you
    if (entity.zone !== creature.zone || entity.hp <= 0 || dist(entity, creature) > ESCORT.leash) {
      creature.path = [];
      creature.state = 'idle';
      return;
    }
    let [gx, gz] = step.path[creature.wp];
    if (Math.hypot(gx - creature.x, gz - creature.z) < 1) {
      if (++creature.wp >= step.path.length) {
        this.ents.delete(creature.id);
        this.events.push({ e: 'escorted', id: entity.id, q: creature.qid });
        this.qAdvance(entity, creature.qid, 1);
        return;
      }
      [gx, gz] = step.path[creature.wp];
      creature.path = [];
    }
    if (!creature.path.length || (creature.repathT -= dt) <= 0) {
      this.pathTo(creature, gx, gz);
      creature.repathT = 1;
    }
    // well under the player's 2.85, so you can keep up
    creature.state = this.stepPath(creature, ESCORT.speed * (1 - this.slowOf(creature)), dt) ? 'walk' : 'idle';
  }

  escortDied(e) {
    const entity = this.ents.get(e.owner);
    this.ents.delete(e.id);
    for (const entity of this.ents.values()) {
      if (entity.aggro === e.id) entity.aggro = null;
    }
    if (entity?.qstate?.[e.qid]) {
      delete entity.qstate[e.qid];
      entity.dirty = true;
      this.events.push({ e: 'questfail', id: entity.id, q: e.qid, npc: e.npc });
    }
  }

  giveXp(player, xp) {
    player.xp += xp;
    this.events.push({ e: 'xp', id: player.id, amt: xp });
    while (player.xp >= xpNeed(player.level)) {
      player.xp -= xpNeed(player.level);
      player.level++;
      player.skillPts++;
      player.passivePts++;
      player.vendor = vendorStock(player.level, player.cls); // the smith restocks every time you level
      this.recalc(player);
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      this.events.push({ e: 'lvl', id: player.id, lvl: player.level });
      this.autoQuests(player); // some tutorial quests wait for a level
    }
    player.dirty = true;
  }
}
