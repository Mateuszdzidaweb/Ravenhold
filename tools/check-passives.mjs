// npm run check:passives — the passive tree v4 (shared/passive-tree.js), headless: the web's shape (every node
// reachable from the medallion, links both ways, nothing on top of anything else), taking nodes one by one and by
// route, attribute picks, refunds (in town, for gold, never cutting the path), old saves getting their points back
// (with the boss quests' extra ones), and each new node doing what its words say.
import { Sim, TICK } from '../shared/sim.js';
import { PASSIVES, routeTo, canRefund, refundCost, ALL_REGIONS } from '../shared/passive-tree.js';
import { STAMINA } from '../shared/skills.js';
import { PLAYER_CC } from '../shared/sim/combat/statuses.js';
import { TREE_VERSION } from '../shared/sim/players/restore/passives.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

// 1. the shape
{
  const N = Object.entries(PASSIVES);
  const nodeCount = N.length;
  const kinds = {};
  for (const [, n] of N) {
    kinds[n.kind] = (kinds[n.kind] || 0) + 1;
  }
  let oneWay = 0;
  for (const [id, n] of N) {
    for (const link of n.links) {
      if (!PASSIVES[link]?.links.includes(id)) oneWay++;
    }
  }
  const seen = new Set(['root']);
  const q = ['root'];
  for (let index = 0; index < q.length; index++) {
    for (const link of PASSIVES[q[index]].links) {
      if (!seen.has(link)) {
        seen.add(link);
        q.push(link);
      }
    }
  }
  let close = 0;
  for (let index = 0; index < N.length; index++) {
    for (let j = index + 1; j < N.length; j++) {
      if (Math.hypot(N[index][1].x - N[j][1].x, N[index][1].y - N[j][1].y) < 12) close++;
    }
  }
  ok(nodeCount >= 300 && nodeCount <= 400, `about 300–400 nodes`, `${nodeCount}: ${JSON.stringify(kinds)}`);
  ok(
    kinds.keystone === 10 && kinds.mech === 14 && kinds.notable >= 30,
    '10 keystones, 14 playstyle nodes, 30+ notables',
  );
  ok(
    oneWay === 0 && seen.size === nodeCount,
    'every link goes both ways and every node joins the medallion',
    `${oneWay} one-way, ${seen.size} reachable`,
  );
  ok(close === 0, 'no two nodes on top of each other (12 units)', `${close}`);
  ok(
    N.every(([, n]) => n.kind === 'root' || ALL_REGIONS[n.region]),
    'every node belongs to a region',
  );
}

const player = (cls = 'archer', lvl = 20) => {
  const sim = new Sim();
  const p = sim.addPlayer('p1', 'Hero', 0, cls, null);
  p.level = lvl;
  p.passivePts = lvl - 1;
  p.gold = 5000;
  sim.recalc(p);
  p.hp = p.maxHp;
  Object.assign(p, { zone: 'town', x: 0, z: 0, path: [] });
  return { sim, p };
};

const send = (sim, p, m) => {
  sim.handle(p.id, m);
};

// 2. allocating
{
  const { sim, p } = player();
  const first = PASSIVES.root.links[0];
  send(sim, p, { t: 'passive', id: 'n_deadeye' });
  ok(!p.passives.has('n_deadeye'), "a far node can't be taken without route");
  const r = routeTo(p.passives, 'n_deadeye');
  send(sim, p, { t: 'passive', id: 'n_deadeye', route: 1 });
  ok(
    p.passives.has('n_deadeye') && p.passivePts === 19 - r.length,
    `route: Deadeye and the ${r.length} nodes before it, ${r.length} points`,
    `${p.passivePts} left`,
  );
  const crit0 = p.S.crit;
  ok(crit0 > 5, 'its crit counts', `${crit0}%`);
  const far = routeTo(p.passives, 'k_archmage');
  p.passivePts = far.length - 1;
  send(sim, p, { t: 'passive', id: 'k_archmage', route: 1 });
  ok(
    !p.passives.has('k_archmage') && sim.events.some(event => event.e === 'deny'),
    'a route longer than your points is refused',
  );
  sim.events.length = 0;
  // an attribute node: the one you pick
  const key = Object.keys(PASSIVES).find(id => PASSIVES[id].kind === 'attr' && routeTo(p.passives, id)?.length === 2);
  p.passivePts = 3;
  const int0 = p.S.int;
  send(sim, p, { t: 'passive', id: key, attr: 'int', route: 1 });
  ok(
    p.passives.has(key) && p.attrPick[key] === 'int' && p.S.int === int0 + 3,
    'an attribute node gives +3 to the attribute you pick',
    `${key}: Int ${int0} → ${p.S.int}`,
  );
  // made-up messages
  p.passivePts = 5;
  const taken = p.passives.size;
  for (const id of [['n_deadeye'], ['n_deadeye'], [first], 'constructor', '__proto__', null, {}]) {
    send(sim, p, { t: 'passive', id });
    send(sim, p, { t: 'passive', id, route: 1 });
  }
  ok(p.passives.size === taken && p.passivePts === 5, "a made-up node can't be taken, nor one twice");
  p.passivePts = 1;
  // refunds
  p.zone = 'town';
  p.x = 0;
  const gold = p.gold;
  const mid = r[1];
  send(sim, p, { t: 'unpassive', id: mid });
  ok(p.passives.has(mid), "a node others hang on can't be refunded");
  ok(canRefund(p.passives, key), 'a node at the end of a path can be');
  const pts = p.passivePts;
  send(sim, p, { t: 'unpassive', id: key });
  ok(
    !p.passives.has(key) && p.passivePts === pts + 1 && p.gold === gold - refundCost(p) && !p.attrPick[key],
    `refund: the point back for ${refundCost(p)} gold, the pick forgotten`,
  );
  Object.assign(p, { zone: 'town', x: 120, z: -70 });
  send(sim, p, { t: 'unpassive', id: 'n_deadeye' });
  ok(p.passives.has('n_deadeye'), 'no refunds outside town');
  // a save
  const s = JSON.parse(JSON.stringify(sim.serialize(p)));
  const { sim: s2, p: q } = player();
  s2.restore(q, s);
  s2.recalc(q);
  ok(
    q.passives.size === p.passives.size &&
      q.passivePts === p.passivePts &&
      JSON.stringify(q.attrPick) === JSON.stringify(p.attrPick),
    'saved and loaded as it was',
  );
  const { sim: twiceSim, p: twice } = player();
  twiceSim.restore(twice, { ...s, passives: [...s.passives, ['n_deadeye'], ['n_deadeye']] });
  ok(
    twice.passives.size === p.passives.size && twice.passivePts === p.passivePts + 2,
    'a node saved more than once gives the extra points back',
  );
  // an old (v3) save: every point back, plus the boss quests' points
  const old = {
    ...s,
    tree: 3,
    passives: ['root', 'agi1', 'agi2'],
    passivePts: 3,
    quests: { ...s.quests, ridgebattle: true, deep: true },
  }; // (bear: gone in the Act 1 rebuild)
  const { sim: s3, p: o } = player();
  o.level = 20;
  s3.restore(o, old);
  ok(
    o.passives.size === 1 && o.passivePts === 19 + 2 && o.treeReset,
    'a v3 save: every point back (19 for levels, 2 for boss quests), with a note',
    `${o.passivePts}`,
  );
}

// 3. the new nodes
const withNodes = (ids, cls = 'archer') => {
  const { sim, p } = player(cls, 40);
  p.passivePts = 200;
  for (const id of ids) {
    send(sim, p, { t: 'passive', id, route: 1 });
  }
  sim.events.length = 0;
  return { sim, p };
};

{
  const { sim: qs, p } = withNodes(['n_quickdraw']);
  const { p: w } = withNodes(['n_quickdraw'], 'warrior');
  const { p: w0 } = player('warrior', 40);
  const { p: a0 } = player('archer', 40);
  // the same bow on both (starting bows differ, and so did their speed)
  p.equip = structuredClone(a0.equip);
  qs.recalc(p);
  ok(
    p.S.aps > a0.S.aps && Math.abs(w.S.aps - w0.S.aps) < 0.02 + (w.S.aps - w0.S.aps) * 0 + 0.2,
    'Quickdraw: faster with a bow',
    `${a0.S.aps} → ${p.S.aps}`,
  );
}

{
  const { p } = withNodes(['n_tumbler']);
  ok(p.S.rollCost === Math.round(STAMINA.roll * 0.7), 'Tumbler: rolls cost 30% less', `${p.S.rollCost}`);
  const st = p.st;
}

{
  const { sim, p } = withNodes(['k_immovable']);
  p.st = p.maxSt;
  sim.startRoll(p, p.x + 3, p.z);
  ok(!p.roll, "Immovable: you can't roll");
  const entity = [...sim.ents.values()].find(entity => entity.kind !== 'player');
  sim.stun(p, 1, entity);
  sim.freeze(p, 1, entity);
  ok(!(p.fx?.stun > 0) && !(p.fx?.frz > 0), "Immovable: creatures' stuns and freezes don't take");
}

{
  const { sim, p } = withNodes(['m_steadfast']);
  const entity = [...sim.ents.values()].find(entity => entity.kind !== 'player');
  sim.stun(p, 1, entity);
  ok(Math.abs(p.fx.stun - 0.5) < 0.01, 'Steadfast: a 1 s stun lasts 0.5 s', `${p.fx.stun}`);
}

{
  const { sim, p: player } = withNodes(['k_bloodmagic'], 'warrior');
  ok(player.maxMp === 0 && player.S.bloodMagic, 'Blood Magic: no mana');
  player.skills.bash = 1;
  const hp = player.hp;
  const entity = [...sim.ents.values()].find(entity => entity.kind !== 'player' && entity.hp > 0);
  Object.assign(entity, { zone: player.zone, x: player.x + 1.2, z: player.z });
  player.pvp = false;
  sim.fire(player, 'bash', entity, null);
  ok(player.hp < hp, 'Blood Magic: a skill costs life', `${hp} → ${player.hp.toFixed(1)}`);
}

{
  const { p } = withNodes(['k_elementalconduit']);
  ok(p.S.crit === 0 && p.S.statusEff === 80, 'Elemental Conduit: no crits, statuses 80% stronger');
}

{
  const { sim, p } = withNodes(['k_deadlymomentum']);
  p.movedAt = sim.time;
  const fast = sim.apsNow(p);
  p.movedAt = sim.time - 3;
  const slow = sim.apsNow(p);
  ok(
    Math.abs(fast / p.S.aps - 1.25) < 0.01 && Math.abs(slow / p.S.aps - 0.9) < 0.01,
    'Deadly Momentum: +25% after moving, −10% standing',
    `${fast.toFixed(2)} / ${slow.toFixed(2)}`,
  );
}

{
  const { sim, p } = withNodes(['n_concussiveblows'], 'warrior');
  p.S.stunOnHit = 100;
  const entity = [...sim.ents.values()].find(
    entity => entity.kind !== 'player' && entity.hp > 0 && !entity.def.boss && !entity.def.still,
  );
  sim.gearProcs(p, entity, 5, 'atk');
  ok(entity.fx?.stun > 0, 'Concussive Blows: hits can stun');
}

{
  const { sim, p } = withNodes(['n_shieldwalldrill'], 'warrior');
  const { sim: s0, p: w0 } = withNodes(
    [...new Set(routeTo(new Set(['root']), 'n_shieldwalldrill'))].slice(0, -1),
    'warrior',
  ); // the same road, without the notable
  for (const [s, q] of [
    [sim, p],
    [s0, w0],
  ]) {
    q.equip.offhand = { base: 'shield', stats: { armor: 30, block: 10 }, mods: {} };
    s.recalc(q);
  }
  ok(
    p.S.armor > w0.S.armor && p.S.block > w0.S.block,
    'Shield Wall Drill: more armour and block with a shield',
    `armour ${w0.S.armor} → ${p.S.armor}, block ${w0.S.block} → ${p.S.block}`,
  );
}

{
  const { p } = withNodes(['n_pounce'], 'warrior');
  ok(p.S.leapDmg === 30, 'Pounce: +30% with leaps and charges');
}

ok(TREE_VERSION === 4, 'TREE_VERSION is 4');
console.log(bad ? `\n${bad} FAILED` : '\nall passed');
process.exit(bad ? 1 : 0);
