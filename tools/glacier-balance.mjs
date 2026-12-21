// npm run balance:glacier — can an ordinary archer get through Frostfang Glacier?
// An archer of level 15, 16 and 18 (Explosive Arrow and Power Shot at rank 5, cast whenever there's mana), wearing rare
// gear a level below (bow, four armour pieces, amulet) and carrying five healing potions (drunk below 40% life), fights
// each area's creatures, each guardian and the Colossus in the shared sim. Two players: one stands and shoots; one
// plays like a person: shoots the Matron's pillars first, steps (or rolls) out of red circles (and icicles), leads the
// Colossus past a burning brazier when he's armoured, and rolls back whenever a creature gets within reach and a roll
// is ready (otherwise it keeps shooting). Prints, per fight: survived?, time, potions, damage taken per second, and the
// most creatures on you at once.
import { Sim, TICK } from '../shared/sim.js';
import { genItem, genPotion } from '../shared/items.js';
import { GLACIER, glacierPlace } from '../shared/glacier.js';

const RUNS = +(process.argv.find(a => a.startsWith('--runs='))?.slice(7) || 4);
const LIMIT = 300;
const LEVELS = (process.argv.find(a => a.startsWith('--levels='))?.slice(9) || '15,16,18').split(',').map(Number);

function archer(sim, lvl) {
  // skills a level-15 archer has: the Fire path's Explosive Arrow and Power Shot, five ranks each
  const player = sim.addPlayer('p1', 'T', 0, 'archer', {
    cls: 'archer',
    name: 'T',
    look: 0,
    level: lvl,
    tree: 1,
    paths: { 2: 'fire' },
    skills: { power: 5, explode: 5 },
  });
  for (const base of ['bow', 'a_body', 'a_helmet', 'a_boots', 'a_gloves', 'amulet']) {
    const item = genItem(Math.max(1, lvl - 1), { base, rarity: 1, cls: 'archer' });
    player.equip[item.slot] = item;
  }
  player.inv = player.inv.map(() => null);
  player.inv[0] = genPotion('hp_potion', 5);
  sim.recalc(player);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  return player;
}

// one fight: `setup` leaves only the creatures to fight and places the archer; returns a result row
function fight(lvl, kite, setup) {
  const sim = new Sim();
  const player = archer(sim, lvl);
  sim.enterDungeon(player, 'glacier');
  // the way open
  const dungeon = sim.dungeons.get(player.dg);
  dungeon.ob.br = dungeon.ob.br.map(() => 1);
  for (const gate of GLACIER.gates) {
    sim.openGate(dungeon, gate);
  }
  const foes = setup(sim, player, dungeon);
  sim.events.length = 0;
  let t = 0;
  let taken = 0;
  let most = 0;
  let hp = player.hp;
  let teles = [];
  // where the fight starts: the bot keeps within 12 m of it (a creature dragged too far gives up and heals)
  const x0 = player.x;
  const z0 = player.z;
  const away = (fx, fz, far) => {
    let angle = Math.atan2(player.x - fx, player.z - fz);
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const b = angle + turn;
      const x = player.x + Math.sin(b) * far;
      const z = player.z + Math.cos(b) * far;
      if (Math.hypot(x - x0, z - z0) <= 12) return { x, z };
    }
    return { x: x0, z: z0 };
  };
  while (t < LIMIT && player.hp > 0 && foes.some(foe => foe.hp > 0)) {
    teles = teles.filter(tele => (tele.t -= TICK) > 0);
    const near = foes
      .filter(foe => foe.hp > 0 && foe.aggro === player.id)
      .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    most = Math.max(
      most,
      near.filter(e => Math.hypot(e.x - player.x, e.z - player.z) < (e.def.reach || 1.6) + 0.6).length,
    );
    if (player.hp < player.maxHp * 0.4 && !(player.potCd > 0)) {
      sim.handle('p1', { t: 'potion', kind: 'hp' });
    }
    const close = near[0] && Math.hypot(near[0].x - player.x, near[0].z - player.z) < (near[0].def.reach || 1.6) + 1.2;
    const inCircle = teles.find(tele => Math.hypot(tele.x - player.x, tele.z - player.z) < tele.r + 0.6);
    const pillar =
      kite &&
      [...sim.ents.values()]
        .filter(entity => entity.hp > 0 && entity.kind === 'crystal_pillar' && entity.zone === player.zone)
        // regrown ones too
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
    const armoured = kite && foes.find(foe => foe.armour && foe.hp > 0);
    if (armoured && !inCircle) {
      // the Colossus in ice armour: go round to the far side of the nearest burning brazier, so he follows through it
      const B = GLACIER.hallBraziers
        .slice()
        .sort(
          (a, b) => Math.hypot(a.x - armoured.x, a.z - armoured.z) - Math.hypot(b.x - armoured.x, b.z - armoured.z),
        )[0];
      const angle = Math.atan2(B.x - armoured.x, B.z - armoured.z);
      const to = { x: B.x + Math.sin(angle) * 2.5, z: B.z + Math.cos(angle) * 2.5 };
      if (Math.hypot(to.x - player.x, to.z - player.z) > 1 && (!player.path?.length || player.target)) {
        sim.handle('p1', { t: 'move', ...to });
      }
    } else if (kite && inCircle) {
      const to = away(
        inCircle.x,
        inCircle.z,
        inCircle.r + 1.5 - Math.hypot(inCircle.x - player.x, inCircle.z - player.z),
      );
      if (!(player.rollCd > 0) && player.st >= 25) {
        sim.handle('p1', { t: 'roll', ...to });
      } else if (!player.path?.length) sim.handle('p1', { t: 'move', ...to });
    } else if (kite && close && !(player.rollCd > 0) && player.st >= 25) {
      // back off with a roll when one's ready; otherwise keep shooting
      sim.handle('p1', { t: 'roll', ...away(near[0].x, near[0].z, 5) });
    } else {
      const tgt =
        pillar ||
        near[0] ||
        foes
          .filter(foe => foe.hp > 0)
          .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
      // Explosive Arrow whenever there's mana
      if (
        tgt &&
        player.mp >= 16 &&
        !(player.cds.explode > 0) &&
        !player.skill &&
        Math.hypot(tgt.x - player.x, tgt.z - player.z) < 12
      ) {
        sim.handle('p1', { t: 'cast', s: 'explode', x: tgt.x, z: tgt.z });
      } else if (tgt && player.target !== tgt.id && !player.skill) {
        sim.handle('p1', { t: 'attack', id: tgt.id });
      }
    }
    // (aim: a Rime Caster's throw, step off the spot)
    sim.tick(TICK);
    for (const event of sim.events) {
      if (event.e === 'tele') teles.push({ x: event.x, z: event.z, r: event.r, t: event.t });
      if (event.e === 'icicles') {
        for (const [x, z] of event.pts) {
          teles.push({ x, z, r: event.r, t: event.t });
        }
      }
      if (event.e === 'aim' && Math.hypot(event.tx - player.x, event.tz - player.z) < 1) {
        teles.push({ x: event.tx, z: event.tz, r: 0.9, t: event.t + 0.4 });
      }
    }
    sim.events.length = 0;
    t += TICK;
    if (player.hp < hp) taken += hp - player.hp;
    hp = player.hp;
    if (process.env.TRACE && Math.abs(t % 15) < TICK) {
      console.log(
        `  t${t.toFixed(0)} me ${player.x.toFixed(1)},${player.z.toFixed(1)} hp${player.hp | 0} mp${
          player.mp | 0
        } tgt ${sim.ents.get(player.target)?.kind || '-'} skill ${player.skill || '-'} roll ${!!player.roll} | ` +
          [...sim.ents.values()]
            .filter(entity => entity.hp > 0 && entity.kind !== 'player' && entity.zone === player.zone)
            .map(entity => `${entity.kind}:${entity.hp | 0}@${entity.x.toFixed(0)},${entity.z.toFixed(0)}`)
            .join(' ') +
          ` sh:${foes.some(foe => foe.shield)}`,
      );
    }
  }
  const pots = 5 - (player.inv[0]?.qty ?? 0);
  return {
    won: player.hp > 0 && !foes.some(foe => foe.hp > 0),
    t,
    pots,
    dps: taken / Math.max(1, t),
    most,
    hpLeft: player.hp / player.maxHp,
    why: player.hp <= 0 ? 'died' : t >= LIMIT ? 'time' : 'won',
    left: foes
      .filter(foe => foe.hp > 0)
      .map(foe => foe.kind + ':' + Math.round(foe.hp))
      .join(' '),
  };
}

const only = (sim, D, keep) => {
  const kept = [];
  for (const entity of [...sim.ents.values()]) {
    if (entity.dg === D.id && entity.kind !== 'player') {
      if (keep(entity)) kept.push(entity);
      else sim.ents.delete(entity.id);
    }
  }
  return kept;
};

const stand = (p, x, z) => Object.assign(p, { x, z, path: [] });

// the fights: each area's pack (the archer at its edge, nearest the way in), each guardian, the Colossus
// (the tunnels' wolf packs, are in no named place)
const mid = id => {
  const q = GLACIER.packs.filter(pack => pack.pack === id).flatMap(pack => pack.pts);
  return {
    x: q.reduce((a, v) => a + v[0], 0) / q.length,
    z: q.reduce((a, v) => a + v[1], 0) / q.length,
    r: 5,
    tunnel: true,
  };
};

const FIGHTS = [
  ...Object.keys(Object.fromEntries(GLACIER.packs.map(pack => [pack.pack, 1]))).map(id => [
    id,
    (sim, p, D) => {
      const r = glacierPlace(id) || mid(id);
      const k = only(sim, D, e => e.spawn?.pack === id + '~' + D.id);
      const angle = Math.atan2(r.x - 800, r.z - 6);
      const b = r.tunnel
        ? [angle, angle + 1.57, angle - 1.57, angle + 3.14].find(b =>
            GLACIER.inside(r.x - Math.sin(b) * 6, r.z - Math.cos(b) * 6, 0.8),
          ) ?? angle
        : angle; // (in a tunnel: along it)
      stand(p, r.x - Math.sin(b) * (r.r + 1), r.z - Math.cos(b) * (r.r + 1));
      return k;
    },
  ]),
  ...GLACIER.minis.map(M => [
    M.id,
    (sim, p, D) => {
      const k = only(sim, D, e => e.mini === M.id || e.kind === 'crystal_pillar');
      stand(p, M.x + (M.id === 'warden' ? 4 : 0), M.z + (M.id === 'matron' ? 9 : M.id === 'herald' ? -7 : 0));
      return k;
    },
  ]),
  [
    'colossus',
    (sim, p, D) => {
      const k = only(sim, D, e => e.kind === 'frost_colossus');
      stand(p, GLACIER.boss.x - 10, GLACIER.boss.z);
      return k;
    },
  ],
];

const pad = (s, n) => String(s).padEnd(n);

if (!process.argv.includes('--lib')) {
  console.log(
    `Frostfang Glacier fights, ${RUNS} runs each (rare gear a level below, 5 potions). won = runs survived; time and potions are averages over the runs won`,
  );
  for (const lvl of LEVELS) {
    console.log(`\nlevel ${lvl}            ${pad('stand and shoot', 34)}play well (pillars, dodge, roll back)`);
    for (const [name, setup] of FIGHTS) {
      const cols = [false, true].map(kite => {
        const rs = Array.from({ length: RUNS }, () => fight(lvl, kite, setup));
        const won = rs.filter(r => r.won);
        const avg = (k, list = won) => (list.length ? list.reduce((a, r) => a + r[k], 0) / list.length : 0);
        return `${won.length}/${RUNS} won ${
          won.length ? `${avg('t').toFixed(0)}s ${avg('pots').toFixed(1)}pot` : '      '
        } ${avg('dps', rs).toFixed(0).padStart(3)}dmg/s ${avg('most', rs).toFixed(1)}on`;
      });
      console.log(pad(name, 20) + pad(cols[0], 34) + cols[1]);
    }
  }
}

export { fight, FIGHTS };
