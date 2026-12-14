// npm run balance:glacier — can an ordinary archer get through Frostfang Glacier? (14 Nov 2026)
// An archer of level 15, 16 and 18 (Explosive Arrow and Power Shot at rank 5, cast whenever there's mana), wearing rare gear a level below (bow, four armour pieces, amulet) and carrying five
// healing potions (drunk below 40% life), fights each area's creatures, each guardian and the Colossus in the shared sim.
// Two players: one stands and shoots; one plays like a person: shoots the Matron's pillars first, steps (or rolls) out of
// red circles (and icicles), leads the Colossus past a burning brazier when he's armoured, and rolls back whenever a creature gets within reach and a roll is ready (otherwise it keeps shooting).
// Prints, per fight: survived?, time, potions, damage taken per second, and the most creatures on you at once.
import { Sim, TICK } from '../shared/sim.js';
import { genItem, genPotion } from '../shared/items.js';
import { GLACIER, glacierPlace } from '../shared/glacier.js';

const RUNS = +(process.argv.find(a => a.startsWith('--runs='))?.slice(7) || 4), LIMIT = 300;
const LEVELS = (process.argv.find(a => a.startsWith('--levels='))?.slice(9) || '15,16,18').split(',').map(Number);

function archer(sim, lvl) {
  // skills a level-15 archer has: the Fire path's Explosive Arrow and Power Shot, five ranks each
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: lvl, tree: 1, paths: { 2: 'fire' }, skills: { power: 5, explode: 5 } });
  for (const base of ['bow', 'a_body', 'a_helmet', 'a_boots', 'a_gloves', 'amulet']) { const it = genItem(Math.max(1, lvl - 1), { base, rarity: 1, cls: 'archer' }); p.equip[it.slot] = it; }
  p.inv = p.inv.map(() => null); p.inv[0] = genPotion('hp_potion', 5); sim.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
  return p;
}
// one fight: `setup` leaves only the creatures to fight and places the archer; returns a result row
function fight(lvl, kite, setup) {
  const sim = new Sim(), p = archer(sim, lvl); sim.enterDungeon(p, 'glacier');
  const D = sim.dungeons.get(p.dg); D.ob.br = D.ob.br.map(() => 1); for (const g of GLACIER.gates) sim.openGate(D, g);   // the way open
  const foes = setup(sim, p, D); sim.events.length = 0;
  let t = 0, taken = 0, most = 0, hp = p.hp, teles = [];
  const x0 = p.x, z0 = p.z;   // where the fight starts: the bot keeps within 12 m of it (a creature dragged too far gives up and heals)
  const away = (fx, fz, far) => { let a = Math.atan2(p.x - fx, p.z - fz); for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) { const b = a + turn, x = p.x + Math.sin(b) * far, z = p.z + Math.cos(b) * far; if (Math.hypot(x - x0, z - z0) <= 12) return { x, z }; } return { x: x0, z: z0 }; };
  while (t < LIMIT && p.hp > 0 && foes.some(e => e.hp > 0)) {
    teles = teles.filter(c => (c.t -= TICK) > 0);
    const near = foes.filter(e => e.hp > 0 && e.aggro === p.id).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    most = Math.max(most, near.filter(e => Math.hypot(e.x - p.x, e.z - p.z) < (e.def.reach || 1.6) + 0.6).length);
    if (p.hp < p.maxHp * 0.4 && !(p.potCd > 0)) sim.handle('p1', { t: 'potion', kind: 'hp' });
    const close = near[0] && Math.hypot(near[0].x - p.x, near[0].z - p.z) < (near[0].def.reach || 1.6) + 1.2, inCircle = teles.find(c => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 0.6);
    const pillar = kite && [...sim.ents.values()].filter(e => e.hp > 0 && e.kind === 'crystal_pillar' && e.zone === p.zone).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];   // regrown ones too
    const armoured = kite && foes.find(e => e.armour && e.hp > 0);
    if (armoured && !inCircle) {   // the Colossus in ice armour: go round to the far side of the nearest burning brazier, so he follows through it
      const B = GLACIER.hallBraziers.slice().sort((a, b) => Math.hypot(a.x - armoured.x, a.z - armoured.z) - Math.hypot(b.x - armoured.x, b.z - armoured.z))[0], a = Math.atan2(B.x - armoured.x, B.z - armoured.z), to = { x: B.x + Math.sin(a) * 2.5, z: B.z + Math.cos(a) * 2.5 };
      if (Math.hypot(to.x - p.x, to.z - p.z) > 1 && (!p.path?.length || p.target)) sim.handle('p1', { t: 'move', ...to }); }
    else if (kite && inCircle) { const to = away(inCircle.x, inCircle.z, inCircle.r + 1.5 - Math.hypot(inCircle.x - p.x, inCircle.z - p.z)); if (!(p.rollCd > 0) && p.st >= 25) sim.handle('p1', { t: 'roll', ...to }); else if (!p.path?.length) sim.handle('p1', { t: 'move', ...to }); }
    else if (kite && close && !(p.rollCd > 0) && p.st >= 25) sim.handle('p1', { t: 'roll', ...away(near[0].x, near[0].z, 5) });   // back off with a roll when one's ready; otherwise keep shooting
    else { const tgt = pillar || near[0] || foes.filter(e => e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (tgt && p.mp >= 16 && !(p.cds.explode > 0) && !p.skill && Math.hypot(tgt.x - p.x, tgt.z - p.z) < 12) sim.handle('p1', { t: 'cast', s: 'explode', x: tgt.x, z: tgt.z });   // Explosive Arrow whenever there's mana
      else if (tgt && p.target !== tgt.id && !p.skill) sim.handle('p1', { t: 'attack', id: tgt.id }); }
    sim.tick(TICK); for (const ev of sim.events) { if (ev.e === 'tele') teles.push({ x: ev.x, z: ev.z, r: ev.r, t: ev.t }); if (ev.e === 'icicles') for (const [x, z] of ev.pts) teles.push({ x, z, r: ev.r, t: ev.t }); if (ev.e === 'aim' && Math.hypot(ev.tx - p.x, ev.tz - p.z) < 1) teles.push({ x: ev.tx, z: ev.tz, r: 0.9, t: ev.t + 0.4 }); } sim.events.length = 0; t += TICK;   // (aim: a Rime Caster's throw, step off the spot)
    if (p.hp < hp) taken += hp - p.hp; hp = p.hp;
    if (process.env.TRACE && Math.abs(t % 15) < TICK) console.log(`  t${t.toFixed(0)} me ${p.x.toFixed(1)},${p.z.toFixed(1)} hp${p.hp|0} mp${p.mp|0} tgt ${sim.ents.get(p.target)?.kind || '-'} skill ${p.skill || '-'} roll ${!!p.roll} | ` + [...sim.ents.values()].filter(e => e.hp > 0 && e.kind !== 'player' && e.zone === p.zone).map(e => `${e.kind}:${e.hp|0}@${e.x.toFixed(0)},${e.z.toFixed(0)}`).join(' ') + ` sh:${foes.some(e => e.shield)}`);
  }
  const pots = 5 - (p.inv[0]?.qty ?? 0);
  return { won: p.hp > 0 && !foes.some(e => e.hp > 0), t, pots, dps: taken / Math.max(1, t), most, hpLeft: p.hp / p.maxHp, why: p.hp <= 0 ? 'died' : t >= LIMIT ? 'time' : 'won', left: foes.filter(e => e.hp > 0).map(e => e.kind + ':' + Math.round(e.hp)).join(' ') };
}
const only = (sim, D, keep) => { const kept = []; for (const e of [...sim.ents.values()]) if (e.dg === D.id && e.kind !== 'player') { if (keep(e)) kept.push(e); else sim.ents.delete(e.id); } return kept; };
const stand = (p, x, z) => Object.assign(p, { x, z, path: [] });
// the fights: each area's pack (the archer at its edge, nearest the way in), each guardian, the Colossus
const mid = id => { const q = GLACIER.packs.filter(P => P.pack === id).flatMap(P => P.pts); return { x: q.reduce((a, v) => a + v[0], 0) / q.length, z: q.reduce((a, v) => a + v[1], 0) / q.length, r: 5, tunnel: true }; };   // (the tunnels' wolf packs, 13 Dec 2026, are in no named place)
const FIGHTS = [
  ...Object.keys(Object.fromEntries(GLACIER.packs.map(P => [P.pack, 1]))).map(id => [id, (sim, p, D) => {
    const r = glacierPlace(id) || mid(id), k = only(sim, D, e => e.spawn?.pack === id + '~' + D.id), a = Math.atan2(r.x - 800, r.z - 6);
    const b = r.tunnel ? [a, a + 1.57, a - 1.57, a + 3.14].find(b => GLACIER.inside(r.x - Math.sin(b) * 6, r.z - Math.cos(b) * 6, 0.8)) ?? a : a;   // (in a tunnel: along it)
    stand(p, r.x - Math.sin(b) * (r.r + 1), r.z - Math.cos(b) * (r.r + 1)); return k; }]),
  ...GLACIER.minis.map(M => [M.id, (sim, p, D) => { const k = only(sim, D, e => e.mini === M.id || e.kind === 'crystal_pillar'); stand(p, M.x + (M.id === 'warden' ? 4 : 0), M.z + (M.id === 'matron' ? 9 : M.id === 'herald' ? -7 : 0)); return k; }]),
  ['colossus', (sim, p, D) => { const k = only(sim, D, e => e.kind === 'frost_colossus'); stand(p, GLACIER.boss.x - 10, GLACIER.boss.z); return k; }],
];
const pad = (s, n) => String(s).padEnd(n);
if (!process.argv.includes('--lib')) {
console.log(`Frostfang Glacier fights, ${RUNS} runs each (rare gear a level below, 5 potions). won = runs survived; time and potions are averages over the runs won`);
for (const lvl of LEVELS) {
  console.log(`\nlevel ${lvl}            ${pad('stand and shoot', 34)}play well (pillars, dodge, roll back)`);
  for (const [name, setup] of FIGHTS) {
    const cols = [false, true].map(kite => {
      const rs = Array.from({ length: RUNS }, () => fight(lvl, kite, setup)), won = rs.filter(r => r.won), avg = (k, list = won) => list.length ? list.reduce((a, r) => a + r[k], 0) / list.length : 0;
      return `${won.length}/${RUNS} won ${won.length ? `${avg('t').toFixed(0)}s ${avg('pots').toFixed(1)}pot` : '      '} ${avg('dps', rs).toFixed(0).padStart(3)}dmg/s ${avg('most', rs).toFixed(1)}on`;
    });
    console.log(pad(name, 20) + pad(cols[0], 34) + cols[1]);
  }
}

}
export { fight, FIGHTS };
