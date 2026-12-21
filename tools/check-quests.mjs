// npm run check:quests — plays Act 1 (shared/quests.js) from start to finish through the real game
// rules, the way a player would: walking to places, talking to people, killing, looting, picking
// things up and escorting. Also checks every quest NPC, item spot and escort path is walkable and
// reachable from the town square. Fails if any quest can't be finished or pays nothing.
import { WAY, WAYSTONES, litWays, wayById } from '../shared/waystones.js';
import { Sim, TICK } from '../shared/sim.js';
import { QUESTS, ACT1, QUEST_NPCS, questState, stepOf } from '../shared/quests.js';
import { buildGrid, ENEMY_SPAWNS, PORTALS, VENDORS, regionAt } from '../shared/world.js';
import { genItem, genStone } from '../shared/items.js';
import { ARMS, WANTED_PER_TYPE } from '../shared/armoury.js';
import { walkable, findPath } from '../shared/path.js';
import { GLACIER } from '../shared/glacier.js';

const problems = [];
const g = buildGrid('town');
const ok = (x, z) => walkable(g, x, z) && findPath(g, 2, 4, x, z)?.length;
for (const [id, questNpc] of Object.entries(QUEST_NPCS)) {
  if (!ok(questNpc.x, questNpc.z)) problems.push(`NPC ${id} stands somewhere unreachable`);
}

for (const id of ACT1) {
  for (const step of QUESTS[id].steps) {
    // (spots in your house: checked on its own grid below)
    if (!step.zone) {
      for (const [x, z] of step.spots || []) {
        if (!ok(x, z)) problems.push(`${id}: item spot ${x},${z} unreachable`);
      }
    }
    for (const [x, z] of step.path || []) {
      if (!ok(x, z)) problems.push(`${id}: escort waypoint ${x},${z} unreachable`);
    }
    if (step.type === 'reach' && !ok(step.x, step.z)) {
      problems.push(`${id}: reach target unreachable`);
    }
  }
}

{
  const grid = buildGrid('home');
  for (const id of ACT1) {
    for (const step of QUESTS[id].steps) {
      if (step.zone === 'home') {
        for (const [x, z] of step.spots || []) {
          if (!walkable(grid, x, z)) problems.push(`${id}: item spot ${x},${z} in the house is blocked`);
        }
      }
    }
  }
}

for (const waystone of WAYSTONES) {
  if (!ok(waystone.x, waystone.z)) problems.push(`waystone ${waystone.id} unreachable`);
}

for (const enemySpawn of ENEMY_SPAWNS) {
  if (!ok(enemySpawn.x, enemySpawn.z)) {
    problems.push(`${enemySpawn.kind} spawns somewhere unreachable (${enemySpawn.x}, ${enemySpawn.z})`);
  }
}

for (const id of ACT1) {
  const reward = QUESTS[id].reward;
  if (!reward.stats && (!(reward.gold > 0) || !reward.items?.length)) {
    problems.push(`${id}: reward needs gold and at least one item, or a lasting bonus`);
  }
}

const sim = new Sim();
const ev = [];
const p = sim.addPlayer('p1', 'Hero', 0, 'archer', null);
sim.attachStash(p, 'g:check', null); // a stash, as the server gives every character (the house quest stores something)

const flush = () => {
  const s = sim.snapshot();
  for (const e of s.ev) {
    if (e.id === 'p1') ev.push(e);
  }
};

const tick = (n = 1) => {
  for (let index = 0; index < n; index++) {
    p.hp = p.maxHp;
    sim.tick(TICK);
  }
  flush();
};

const goTo = (x, z) => {
  p.x = x;
  p.z = z;
  p.path = [];
  tick();
};

const kill = kind => {
  let entity = [...sim.ents.values()].find(x => x.kind === kind && x.hp > 0);
  if (!entity) {
    const dead = [...sim.ents.values()].find(x => x.kind === kind);
    if (dead) {
      sim.resetEnemy(dead);
      entity = dead;
    }
  }
  if (!entity) return problems.push(`no ${kind} in the world`);
  entity.armor = 0;
  sim.damage(entity, 1e7, p, false, 'atk');
  sim.resetEnemy(entity);
  flush();
};

const talkTo = npc => {
  const questNpc = QUEST_NPCS[npc];
  goTo(questNpc.x + 1, questNpc.z);
  sim.handle('p1', { t: 'talk', npc });
  flush();
};

const accept = id => {
  const questNpc = QUEST_NPCS[QUESTS[id].from];
  goTo(questNpc.x + 1, questNpc.z);
  sim.handle('p1', { t: 'questaccept', id });
  flush();
};

const handIn = id => {
  const questNpc = QUEST_NPCS[QUESTS[id].to];
  goTo(questNpc.x + 1, questNpc.z);
  sim.handle('p1', { t: 'quest', id });
  flush();
};

// an item from the bag to sell, salvage or store (made if there is none)
const spareItem = () => {
  let index = p.inv.findIndex(item => item && item.slot !== 'potion' && item.slot !== 'stone' && item.rarity < 2);
  if (index < 0) {
    index = p.inv.indexOf(null);
    p.inv[index] = genItem(p.level, { rarity: 0, base: 'a_boots' });
  }
  return index;
};

const goOut = () => {
  if (String(p.zone).startsWith('home')) {
    const portal = PORTALS.find(portal => portal.id === 'home-out');
    goTo(portal.x, portal.z - 0.6);
    sim.handle('p1', { t: 'portal', id: 'home-out' });
    tick(20 * 3);
  }
  if (p.dg) {
    sim.leaveDungeon(p);
    tick();
  }
};

const atSmith = () => {
  const vendor = VENDORS.find(vendor => vendor.id === 'smith');
  goOut();
  goTo(vendor.x + 1.2, vendor.z);
};

const leaveTown = () => {
  goOut();
  if (p.zone === 'town' && p.x < 40) goTo(60, 4);
};

// the armoury: bags full of plain pieces, one type after the other (npm run check:armoury covers its rules)
function handOverArms(id) {
  const questNpc = QUEST_NPCS[QUESTS[id].to];
  const bag = p.inv;
  goTo(questNpc.x + 1, questNpc.z);
  for (const { type } of ARMS) {
    p.inv = bag.map((_, index) => (index < WANTED_PER_TYPE ? genItem(p.level, { rarity: 0, base: type }) : null));
    sim.handle('p1', { t: 'arms', uids: p.inv.filter(Boolean).map(item => item.uid) });
  }
  p.inv = bag;
  flush();
}

function playStep(id) {
  const st = stepOf(p, id);
  switch (st.type) {
    case 'reach':
      goTo(st.x, st.z);
      tick(6);
      break;
    case 'arms':
      handOverArms(id);
      break;
    case 'talk':
      talkTo(st.npc);
      break;
    case 'kill':
      for (let index = 0; index < st.goal; index++) {
        kill(st.kinds[0]);
      }
      break;
    case 'loot':
      for (let index = 0; index < 400 && stepOf(p, id) === st; index++) {
        kill(st.kinds[0]); // quest items drop at the body and are picked up by hand
        for (const l of [...sim.loot.values()]) {
          if (l.qi && l.owner === 'p1' && l.q === id) {
            sim.handle('p1', { t: 'pickup', id: l.id });
            goTo(l.x, l.z);
            tick(2);
          }
        }
      }
      break;
    case 'collect':
      st.spots.forEach(([x, z], index) => {
        goTo(x, z);
        sim.handle('p1', { t: 'gather', q: id, i: index });
        flush();
      });
      break;
    case 'equip': {
      const index = p.inv.findIndex(item => item && item.slot !== 'potion' && item.slot !== 'weapon');
      sim.handle('p1', { t: 'inv', op: 'equip', i: index });
      flush();
      break;
    }
    case 'learn':
      p.skillPts = Math.max(1, p.skillPts);
      sim.handle('p1', { t: 'path', lvl: 2, el: 'fire' });
      flush();
      break;
    case 'bind':
      sim.handle('p1', { t: 'bind', key: 'k2', s: 'power' });
      flush();
      break;
    case 'cast':
      for (let index = 0; index < st.goal; index++) {
        const entity = [...sim.ents.values()].find(x => x.kind === 'wolf' && x.hp > 0);
        p.cds = {};
        p.mp = p.maxMp;
        sim.handle('p1', { t: 'cast', s: 'power', id: entity.id });
        goTo(entity.x - 5, entity.z);
        tick(10);
      }
      break;
    case 'passive':
      p.passivePts = Math.max(1, p.passivePts);
      sim.handle('p1', { t: 'passive', id: 'int_e' });
      flush();
      break;
    case 'potion':
      sim.handle('p1', { t: 'potion', kind: 'hp' });
      flush();
      break;
    case 'escort': {
      // walk beside them, clearing any enemy near the way
      for (let index = 0; index < 20 * 120 && stepOf(p, id) === st; index++) {
        const x = [...sim.ents.values()].find(entity => entity.kind === 'escort' && entity.owner === 'p1');
        if (!x) break;
        p.x = x.x - 1;
        p.z = x.z;
        p.path = [];
        for (const entity of sim.ents.values()) {
          if (
            entity.kind !== 'player' &&
            entity.kind !== 'escort' &&
            entity.hp > 0 &&
            Math.hypot(entity.x - x.x, entity.z - x.z) < 9
          ) {
            entity.armor = 0;
            sim.damage(entity, 1e7, p, false, 'atk');
          }
        }
        tick();
      }
      break;
    }
    case 'dungeon':
      if (st.dk === 'cave') {
        // the Hollow Deep: in through the cave mouth; the Hollow King wakes when the last creature dies
        if (st.ev === 'enter') {
          goOut();
          const portal = PORTALS.find(portal => portal.id === 'cave-in');
          goTo(portal.x, portal.z + 1);
          sim.handle('p1', { t: 'portal', id: 'cave-in' });
          tick(20 * 12);
          if (!p.dg) problems.push(`${id}: could not enter the Hollow Deep`);
        } else if (st.ev === 'boss') {
          for (let k = 0; k < 6 && stepOf(p, id) === st; k++) {
            for (const entity of [...sim.ents.values()]) {
              if (entity.dg === p.dg && entity.hp > 0 && entity.kind !== 'player') {
                entity.armor = 0;
                sim.damage(entity, 1e9, p, false, 'atk');
              }
            }
            tick(20 * 3);
          }
        }
        break;
      } else {
        // Frostfang Glacier, played through: in, the braziers (F), each guardian's rune, the Colossus, and out again
        const D = () => sim.dungeons.get(p.dg);
        const foe = k =>
          [...sim.ents.values()].find(entity => entity.dg === p.dg && entity.kind === k && entity.hp > 0);
        if (st.ev === 'enter') {
          goTo(142, 40);
          sim.handle('p1', { t: 'portal', id: 'glacier-in' });
          tick(20 * 12);
          if (!D()) problems.push(`${id}: could not enter the glacier (level ${p.level})`);
        } else if (st.ev === 'icewall') {
          GLACIER.braziers.forEach(brazier => {
            p.zone = D().zone;
            goTo(brazier.x + 1.2, brazier.z);
            sim.handle('p1', { t: 'interact' });
            flush();
          });
        } else if (st.ev === 'rune') {
          for (const k of ['crystal_matron', 'bridge_warden', 'pale_herald']) {
            const e = foe(k);
            if (!e) {
              problems.push(`${id}: no ${k}`);
              continue;
            }
            e.armor = 0;
            e.shield = false;
            sim.damage(e, 1e9, p, false, 'atk');
            tick();
            for (const l of [...sim.loot.values()]) {
              if (l.rune && l.owner === 'p1') {
                goTo(l.x, l.z);
                sim.handle('p1', { t: 'pickup', id: l.id });
                tick(3);
              }
            }
          }
        } else if (st.ev === 'boss') {
          const e = foe('frost_colossus');
          if (!e) {
            problems.push(`${id}: the Colossus never woke`);
          } else {
            e.armour = false;
            sim.damage(e, 1e9, p, false, 'atk');
            tick();
          }
          sim.leaveDungeon(p);
          tick();
        }
        break;
      }
    // ---- the rebuilt questline's steps
    case 'way': {
      // walk up to the stone to light it
      const W = wayById(st.id);
      const L = sim.wayLanding(W);
      goTo(L.x, L.z);
      tick(10);
      break;
    }
    case 'travel': {
      const W = litWays(p).find(w => Math.hypot(p.x - w.x, p.z - w.z) <= WAY.reach) || litWays(p)[0];
      const L = sim.wayLanding(W);
      goTo(L.x, L.z);
      p.lastHurt = -99;
      sim.handle('p1', { t: 'way', to: litWays(p).find(w => w !== W).id });
      flush();
      break;
    }
    case 'tut': {
      if (st.k === 'roll') {
        p.st = p.maxSt || 100;
        p.rollCd = 0;
        sim.handle('p1', { t: 'roll', x: p.x + 3, z: p.z });
        tick(15);
      } else if (st.k === 'portal') {
        leaveTown();
        sim.handle('p1', { t: 'townportal' });
        tick(20 * 5);
      } else if (st.k === 'pickup') {
        // what fell at your feet (onStep)
        const l = [...sim.loot.values()]
          .filter(l => l.own === 'p1' && l.zone === p.zone && l.item)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (l) {
          sim.handle('p1', { t: 'pickup', id: l.id });
          tick(20 * 4);
        }
      } else {
        sim.handle('p1', { t: 'tut', k: st.k });
        flush();
      }
      break;
    }
    case 'buy':
      for (let index = 0; index < (st.goal || 1); index++) {
        const vendor = VENDORS.find(vendor => vendor.id === 'smith');
        goOut();
        goTo(vendor.x + 1.2, vendor.z);
        p.gold = Math.max(p.gold, 5000);
        sim.handle('p1', { t: 'inv', op: 'buy', v: vendor.id, i: 0 });
        flush();
      }
      break; // gear from Oswin (a full potion belt can't take more)
    case 'sell':
      for (let index = 0; index < (st.goal || 1); index++) {
        const vendor = VENDORS.find(vendor => vendor.id === 'herbalist');
        goOut();
        goTo(vendor.x + 1.2, vendor.z);
        const j = spareItem();
        sim.handle('p1', { t: 'inv', op: 'sell', v: vendor.id, i: j });
        flush();
      }
      break;
    case 'salvage': {
      atSmith();
      for (let index = 0; index < (st.goal || 1); index++) {
        const j = spareItem();
        sim.handle('p1', { t: 'inv', op: 'salvage', i: j });
        flush();
      }
      break;
    }
    case 'forge': {
      atSmith();
      for (let index = 0; index < (st.goal || 1); index++) {
        p.gold = Math.max(p.gold, 5000);
        p.mats.scrap += 200;
        p.mats.gstone += 5;
        sim.handle('p1', { t: 'inv', op: 'forge', a: { c: 'eq', i: 'weapon' } });
        flush();
      }
      break;
    }
    case 'craft': {
      let j = p.inv.indexOf(null);
      if (j < 0) {
        // a full bag: make room (a flaky failure)
        j = p.inv.findIndex(item => item && !item.qi && item.slot !== 'potion');
        p.inv[j] = null;
      }
      p.inv[j] = genStone('wyrd', 1);
      sim.handle('p1', { t: 'inv', op: 'move', a: { c: 'inv', i: j }, b: { c: 'eq', i: 'weapon' } });
      flush();
      break;
    }
    case 'home': {
      goOut();
      const portal = PORTALS.find(portal => portal.id === 'home-in');
      goTo(portal.x, portal.z + 0.8);
      sim.handle('p1', { t: 'portal', id: 'home-in' });
      tick(20 * 3);
      if (!String(p.zone).startsWith('home')) problems.push(`${id}: could not get into the house`);
      break;
    }
    case 'stash': {
      if (!String(p.zone).startsWith('home')) {
        const portal = PORTALS.find(portal => portal.id === 'home-in');
        goTo(portal.x, portal.z + 0.8);
        sim.handle('p1', { t: 'portal', id: 'home-in' });
        tick(20 * 3);
      }
      for (let index = 0; index < (st.goal || 1); index++) {
        const j = spareItem();
        sim.handle('p1', { t: 'inv', op: 'deposit', i: j, tab: 0 });
        flush();
      }
      goOut();
      break;
    }
    case 'chest':
      for (let index = 0; index < (st.goal || 1) && stepOf(p, id) === st; index++) {
        goOut();
        const want = c =>
          !c.open &&
          c.zone === 'town' &&
          !c.dg &&
          (!st.region || regionAt(c.x, c.z)?.id === st.region) &&
          (!st.kind || c.kind === st.kind);
        // an opened chest is replaced minutes later: don't wait
        if (![...sim.chests.values()].some(want)) sim.placeWildChest();
        const chest = [...sim.chests.values()].find(
          chest =>
            !chest.open &&
            chest.zone === 'town' &&
            !chest.dg &&
            (!st.region || regionAt(chest.x, chest.z)?.id === st.region) &&
            (!st.kind || chest.kind === st.kind),
        );
        if (!chest) {
          problems.push(`${id}: no closed chest${st.region ? ' in ' + st.region : ''}`);
          break;
        }
        for (const entity of sim.ents.values()) {
          if (
            entity.kind !== 'player' &&
            entity.zone === chest.zone &&
            entity.hp > 0 &&
            Math.hypot(entity.x - chest.x, entity.z - chest.z) < 14
          ) {
            entity.armor = 0;
            sim.damage(entity, 1e9, p, false, 'atk');
          }
        }
        goTo(chest.x + 0.8, chest.z);
        sim.handle('p1', { t: 'chest', id: chest.id });
        tick(20 * 2);
      }
      break;
    case 'stone':
      for (let index = 0; index < (st.goal || 1) && stepOf(p, id) === st; index++) {
        // a broken wild stone comes back minutes later: don't wait
        if (!st.dk && ![...sim.ents.values()].some(entity => entity.def?.stone && entity.hp > 0 && !entity.dg)) {
          sim.placeStone('town');
        }
        const entity = [...sim.ents.values()].find(
          entity => entity.def?.stone && entity.hp > 0 && (st.dk ? entity.dg === p.dg : !entity.dg),
        );
        if (!entity) {
          problems.push(`${id}: no Rift Stone ${st.dk ? 'in the ' + st.dk : 'in the wilds'}`);
          break;
        }
        entity.armor = 0;
        sim.damage(entity, 1e9, p, false, 'atk');
        tick();
      }
      break;
    default:
      problems.push(`${id}: unknown step type ${st.type}`);
  }
}

// Deeds (shared/deeds.js) need no playing through here: `npm run check:deeds` covers them.
const MISSIONS = ACT1.filter(id => !QUESTS[id].deed);
const log = [];

for (let guard = 0; guard < 400; guard++) {
  const next = MISSIONS.find(id => questState(p, id) !== 'done');
  if (!next) break;
  const state = questState(p, next);
  if (state === 'locked') {
    // level up to reach it (the act's own experience may not be enough in a check this short)
    const missing = [].concat(QUESTS[next].after || []).filter(q => !p.quests[q]);
    if (missing.length) {
      problems.push(`${next} is locked behind ${missing.join(', ')}, which isn't done yet (check the quest order)`);
      break;
    }
    sim.giveXp(p, 100 * Math.pow(p.level, 1.25));
    flush();
    continue;
  }
  if (state === 'offer') {
    accept(next);
    if (questState(p, next) === 'offer') {
      problems.push(`${next}: could not be accepted`);
      break;
    }
    continue;
  }
  if (state === 'ready') {
    const gold = p.gold;
    handIn(next);
    if (!p.quests[next]) {
      problems.push(`${next}: could not be handed in`);
      break;
    }
    log.push(`${next.padEnd(11)} lvl ${String(p.level).padStart(2)}  +${p.gold - gold} gold`);
    continue;
  }
  const before = JSON.stringify(p.qstate[next]);
  playStep(next);
  if (p.quests[next]) {
    log.push(`${next.padEnd(11)} lvl ${String(p.level).padStart(2)}  (completed by itself)`);
    continue;
  }
  if (JSON.stringify(p.qstate[next]) === before) {
    problems.push(`${next}: step "${stepOf(p, next)?.text}" made no progress`);
    break;
  }
}

console.log(log.join('\n'));
const fails = ev.filter(e => e.e === 'questfail').map(e => e.q);
if (fails.length) problems.push('escorts died: ' + fails.join(', '));
const notDone = MISSIONS.filter(id => !p.quests[id]);

console.log(
  `\nAct 1: ${MISSIONS.length - notDone.length}/${MISSIONS.length} quests done, level ${p.level}, ${p.gold} gold, ${
    p.inv.filter(Boolean).length
  } items in the bag`,
);

if (problems.length) {
  console.log('PROBLEMS:\n- ' + problems.join('\n- '));
  process.exit(1);
}

console.log('all quests can be finished');
