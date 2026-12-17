// npm run check:gems — gem sockets and skill gems (shared/gems.js) on a level-20 Lightning archer, headless: the socket and
// gem rules (Sim.gemOp), what each of the twelve gems does, measured, and that a save keeps them and a tree reset gives
// them back. Prints a line per check and fails if any is wrong.
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATH_LEVELS, TALENT } from '../shared/skills.js';
import { GEMS, GEM_FAMS, GEM_FAMS_LIVE, GRADES, FRENZY, DEV_PRICE, CHAIN, CASCADE_SHARE, CHARGE, RAIN, SALVO, COMET, MIASMA, VORTEX, SHATTER, WILDFIRE, OVERLOAD, ROT, CLUSTER, MINEFIELD, FUSE, BALLISTA, SNARE, DOWNPOUR, GRADE_CAP, devStock, isGem, gemId, gemGrade, tradeGems, genGem, genSocket, gemFits, gemLive, gemWhere, gemMods, liveGems, pickGem, NO_GEMS } from '../shared/gems.js';
import { POTION_TIERS, buyPrice } from '../shared/items.js';
import { skillMult } from '../shared/skills.js';
import { NPCS, VENDORS } from '../shared/world.js';

// the lightning skills' chance to Shock (9 Dec 2026) off here: a shock's stun and charged hit would blur the damage these checks measure (check:status tests it)
for (const S of Object.values(ACTIVE)) if (S.imbue?.shockChance) S.imbue.shockChance = 0;
TALENT.shock.stun = 0; TALENT.shock.next = 0;   // and a shock's stun and charged next hit (a charge left on an enemy would go to whichever hit came next)
let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`); if (!c) bad++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol * b;
function setup(layout = [[0, 8]], skills = { power: 1, larrow: 10, multi: 10, rod: 10, orb: 1 }) {
  const sim = new Sim(); sim.scaleTo = () => {}; sim.dev = true; const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, 'lightning']));
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 20, tree: 3, paths, skills });
  p.mastery = [];
  const tmpl = [...sim.ents.values()].find(e => e.kind !== 'player' && !e.def.elite);
  for (const e of sim.ents.values()) if (e.kind !== 'player') sim.ents.delete(e.id);
  const foes = layout.map(([dx, dz], i) => { const e = { ...tmpl, id: 'f' + i, hitQ: [], fx: null, path: [] }; Object.assign(e, { x: p.x + dx, z: p.z + dz, hp: 1e7, maxHp: 1e7, aggro: null, atkCd: 99, wanderT: 99, returning: false, armor: 0, def: { ...tmpl.def, resist: null } }); e.home = { x: e.x, z: e.z }; sim.ents.set(e.id, e); return e; });
  const fix = () => { p.S.crit = 0; p.S.luckyHit = 0; p.S.frzOnHit = p.S.ignOnHit = p.S.psnOnHit = p.S.shockOnHit = 0; p.S.dmgMin = p.S.dmgMax = 100; p.mp = p.maxMp = 9999; p.S.manaRegen = 0; p.S.regen = 0; p.S.manaCost = 1; p.S.leg = null; p.S.lifeOnHit = 0; p.S.manaOnHit = 0; p.lastHurt = sim.time; };   // (deterministic: fixed damage, no regeneration)
  const hold = () => { for (const f of foes) { f.atkCd = 99; f.aggro = null; f.path = []; f.x = f.home.x; f.z = f.home.z; } };
  // one cast of s at f0 (or a spot), ticked through: returns the events and the damage dealt to every foe
  const cast = (s, pos, keepHp = false) => { fix(); if (!keepHp) for (const f of foes) f.hp = f.maxHp; const hp0 = foes.map(f => f.hp); p.cds = {}; p.atkCd = 0; const ev = []; let cd = null;
    sim.handle('p1', pos ? typeof pos === 'string' ? { t: 'cast', s, id: pos } : { t: 'cast', s, x: pos.x, z: pos.z } : { t: 'cast', s, id: 'f0' });   // (pos: a spot, or another foe's id)
    let fired = false, atk = null; for (let i = 0; i < 30; i++) { hold(); if (!fired && !p.skill) { fired = true; atk = p.atkCd; cd = p.cds[s]; } if (fired) { p.target = null; p.atkCd = 99; } const m0 = p.mp; sim.tick(TICK); if (process.env.DBG && p.mp !== m0) console.error('  tick', i, 'mp', m0.toFixed(2), '->', p.mp.toFixed(2), 'regen', p.S.manaRegen, 'hot', !!p.hotMp?.left); ev.push(...sim.snapshot().ev); }
    return { ev, atk, cd, dmg: foes.map((f, i) => hp0[i] - f.hp), total: foes.reduce((a, f, i) => a + hp0[i] - f.hp, 0) }; };
  const gem = (id, g = 3) => { const it = genGem(id, g); sim.addToInv(p, it); return p.inv.indexOf(it); };
  const socket = (s, n) => { sim.addToInv(p, genSocket(n)); sim.handle('p1', { t: 'gem', op: 'socket', s, i: p.inv.findIndex(x => x?.base === 'socket' + n) }); };   // (stacks are copied into the bag: find the cell)
  const set = (s, k, id, g = 3) => { const i = gem(id, g); sim.handle('p1', { t: 'gem', op: 'set', s, i, k }); fix(); };
  const unset = (s, k) => { sim.handle('p1', { t: 'gem', op: 'unset', s, k }); fix(); };
  const denied = () => sim.events.filter(e => e.e === 'deny').map(e => e.msg);
  return { sim, p, foes, fix, hold, cast, gem, socket, set, unset, denied };
}

// ---- only the signature gems are in play (GEM_FAMS_LIVE, 22 Nov 2026): what that does, before every family is switched on for the rest
{ const live = liveGems(); ok(live.length === 42 && live.every(k => ['sig', 'arrow', 'react', 'might'].includes(GEMS[k].fam)) && devStock().length === 2 + GRADE_CAP * live.length && devStock().every(it => it.slot !== 'gem' || it.g <= GRADE_CAP), 'only the twenty-eight signature gems, the five arrow gems, the four reaction gems and the warrior\'s five might gems are in play and in the test stock, at the grades in play', `${live.join(' ')}; stock ${devStock().length}`);
  let other = 0; for (let i = 0; i < 600; i++) if (!['sig', 'arrow', 'react', 'might'].includes(GEMS[pickGem()].fam)) other++; ok(other === 0, 'only signature, arrow, reaction and might gems drop', `${other} others in 600`);
  let high = 0; for (let i = 0; i < 300; i++) if (gemGrade(40, 1) > GRADE_CAP) high++; ok(high === 0 && GRADE_CAP === 1, 'a dropped gem is never above the grade cap, grade I for now, even at level 40 from a boss', `${high} above in 300`);
  const T = setup([[0, 8]], { power: 1, larrow: 10, rod: 10 }); const { sim, p } = T; T.socket('rod', 1); const i = T.gem('brutality'); sim.handle('p1', { t: 'gem', op: 'set', s: 'rod', i, k: 0 });
  ok(!p.gems?.rod?.[0] && p.inv[i] && /set aside/.test(T.denied().at(-1) || ''), 'a set-aside gem can\'t be socketed', T.denied().at(-1));
  T.set('rod', 0, 'tether'); ok(p.gems.rod?.[0]?.base === 'gem_tether' && gemMods(p.gems.rod).tether === 0.4, 'a signature gem still goes in and works');
  const sim2 = new Sim(); sim2.scaleTo = () => {}; const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, 'lightning']));   // a save made when every gem was in play
  const q = sim2.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 20, tree: 3, paths, skills: { power: 1, larrow: 10, rod: 10 }, sockets: { larrow: 2, rod: 1 }, gems: { larrow: [genGem('brutality', 2), genGem('salvo', 1)], rod: [genGem('tether', 1)] }, inv: [genGem('haste', 3)] });
  const held = (q.gems.larrow || []).filter(Boolean).map(g => g.base).join(' '), M = gemMods(q.gems.larrow);
  ok(held === 'gem_brutality gem_salvo' && M.dmg === 1 && !M.shape && gemMods(q.gems.rod).tether === 0.2 && q.inv.some(it => it?.base === 'gem_haste'), 'a save keeps its set-aside gems, in sockets and bag, and they do nothing; its signature gem works', `${held}; dmg ${M.dmg} shape ${M.shape}`);
  sim2.handle('p1', { t: 'gem', op: 'unset', s: 'larrow', k: 0 }); ok(!q.gems.larrow?.[0] && q.inv.filter(it => it?.base === 'gem_brutality').length === 1, 'a set-aside gem still comes out of its socket');
}
// ---- the arrow gems (in play, 22 Nov 2026): Multiply (one more arrow) and Pierce (arrows fly on through their target) on every kind of skill that shoots arrows
{ const T = setup([[0, 4], [0, 7.2], [0, 10.2], [1.3, 4]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { multi: 10, barrage: 10, phoenix: 10 }); sim.recalc(p); const pw = ACTIVE.phoenix.width; ACTIVE.phoenix.width = 0.9;   // (Phoenix Arrow the piercing skill, its line as narrow as Incendiary Shot's was before it became a single shot, 24 Nov 2026) three in a line, f3 beside f0 (in Forked Volley's cone and Hail Barrage's spread, off f0's line)
  for (const s of ['power', 'multi', 'barrage', 'phoenix']) { T.socket(s, 1); T.socket(s, 2); }
  // (deterministic: the skills' own statuses off, since Forked Volley's arcs land at random, chill and burns add damage, and a Shock from one cast would raise the next; the gear's +% element damage off; every foe clean before each cast)
  const imbs = Object.fromEntries(['multi', 'barrage', 'phoenix'].map(s => [s, ACTIVE[s].imbue])); for (const s in imbs) ACTIVE[s].imbue = {};
  const cast = (s, pos) => { for (const f of foes) f.fx = null; p.S.elDmg = {}; return T.cast(s, pos); };
  const sk = ev => ev.find(e => e.e === 'skill') || {};
  const b0 = cast('power').dmg[0]; T.set('power', 0, 'pierce', 1); const far = cast('power', 'f2');
  ok(b0 > 0 && near(far.dmg[0], b0 * 0.5, 0.001) && near(far.dmg[1], b0 * 0.5, 0.001) && far.dmg[2] === b0 && far.dmg[3] === 0 && sk(far.ev).shape === 'pierce' && sk(far.ev).len === 4, 'Pierce I on Power Shot at the far one, 10 m out: the arrow passes through the two before it for 50% (the line always reaches its target, then 4 m more)', far.dmg.join(' '));
  T.unset('power', 0); T.set('power', 0, 'pierce'); T.set('power', 1, 'multiply'); const both = cast('power'); ok(near(both.dmg[0], 2 * b0, 0.001) && near(both.dmg[1], 1.4 * b0, 0.001) && near(both.dmg[2], 1.4 * b0, 0.001) && both.dmg[3] === 0 && sk(both.ev).twin === 1, 'Pierce and Multiply III together: two arrows down the line, the target hit twice in full, the rest twice at 70%', both.dmg.join(' '));
  T.unset('power', 0); T.unset('power', 1);
  const m0 = cast('multi'), h = m0.total / 2; ok(h > 0 && m0.dmg[0] === h && m0.dmg[3] === h, 'Forked Volley alone: one arrow at f0, one at the one beside it', m0.dmg.join(' '));
  T.set('multi', 0, 'multiply'); const m1 = cast('multi'); ok(near(m1.total, 3 * h, 0.001) && (sk(m1.ev).to || []).length === 2, 'Multiply III: Forked Volley looses three arrows, the third at full damage', `${m1.dmg.join(' ')}; to ${JSON.stringify(sk(m1.ev).to)}`);
  T.unset('multi', 0); T.set('multi', 0, 'pierce'); const m2 = cast('multi'); ok(m2.dmg[0] === h && near(m2.dmg[1], 0.7 * h, 0.001) && near(m2.dmg[2], 0.7 * h, 0.001) && m2.dmg[3] === h && sk(m2.ev).shape === 'pierce', 'Pierce III: both of its arrows fly on, the first through the two behind its target for 70%', m2.dmg.join(' '));
  T.unset('multi', 0);
  const spl = ACTIVE.barrage.splash; ACTIVE.barrage.splash = null;   // (its splash off: the hits alone)
  const g0 = cast('barrage'), hb = g0.dmg[0] / 3; ok(hb > 0 && g0.dmg[3] === 3 * hb && g0.dmg[1] === 0, 'Hail Barrage alone: six hailstones, three on f0 and three on the one beside it', g0.dmg.join(' '));
  T.set('barrage', 0, 'multiply'); const g1 = cast('barrage'); ok(g1.dmg[0] === 4 * hb && g1.dmg[3] === 3 * hb && (sk(g1.ev).to || []).length === 7, 'Multiply III: a seventh hailstone', g1.dmg.join(' '));
  T.unset('barrage', 0); T.set('barrage', 0, 'pierce'); const g2 = cast('barrage'); ok(near(g2.dmg[0], 3 * hb, 0.001) && near(g2.dmg[1], 2.1 * hb, 0.001) && near(g2.dmg[2], 2.1 * hb, 0.001) && near(g2.dmg[3], 3 * hb, 0.001) && sk(g2.ev).shape === 'pierce', 'Pierce III: every hailstone a line, the three at f0 through the two behind it for 70%', g2.dmg.join(' '));
  T.unset('barrage', 0); ACTIVE.barrage.splash = spl;
  const i = T.gem('pierce'); sim.handle('p1', { t: 'gem', op: 'set', s: 'phoenix', i, k: 0 }); ok(p.inv[i] && !p.gems.phoenix?.[0], 'Pierce on Phoenix Arrow (it pierces already): refused', T.denied().at(-1));
  const c0 = cast('phoenix'), hi = c0.dmg[0]; T.set('phoenix', 0, 'multiply'); const c1 = cast('phoenix');
  ok(hi > 0 && c0.dmg[2] === hi && c1.dmg[0] === 2 * hi && c1.dmg[1] === 2 * hi && c1.dmg[2] === 2 * hi && c1.dmg[3] === 0 && sk(c1.ev).twin === 1, 'Multiply III on Phoenix Arrow: a second arrow along the same line', `${c0.dmg.join(' ')} -> ${c1.dmg.join(' ')}`);
  T.unset('phoenix', 0); for (const s in imbs) ACTIVE[s].imbue = imbs[s]; ACTIVE.phoenix.width = pw;
  T.socket('rod', 1); const j = T.gem('multiply'); sim.handle('p1', { t: 'gem', op: 'set', s: 'rod', i: j, k: 0 }); ok(p.inv[j] && !p.gems.rod?.[0], 'Multiply on Storm Rod (no arrows): refused', T.denied().at(-1));
}
// ---- Cascade (in play, 23 Nov 2026): one signature gem for two skills, a different thing on each: Lightning Arrow's old leaps, Ice Shot's old bursting crystal
{ const T = setup([[0, 8], [0, 11], [0, 14], [0, 17], [0, 20], [5.5, 8]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { iceshot: 10 }); sim.recalc(p);   // five in a line 3 m apart (each leap's 5 m reaches the next), one 5.5 m beside the first (out of every leap's reach)
  const cast = (s, pos) => { for (const f of foes) f.fx = null; p.S.elDmg = {}; return T.cast(s, pos); }, leaps = c => c.ev.filter(e => e.e === 'arc' && e.b).length;
  const C3 = genGem('cascade', 3), ML = gemMods([C3], 'larrow'), MI = gemMods([C3], 'iceshot'), M0 = gemMods([C3]);
  ok(ML.chain === 4 && ML.chainShare === CASCADE_SHARE && !ML.charge && MI.charge === 40 && !MI.chain && !M0.chain && !M0.charge, 'a Cascade gem reads the skill it sits in: leaps on Lightning Arrow, a crystal on Ice Shot, nothing without a skill', `larrow chain ${ML.chain}, iceshot charge ${MI.charge}, none ${M0.chain}/${M0.charge}`);
  T.socket('power', 1); const ci = T.gem('cascade'); sim.handle('p1', { t: 'gem', op: 'set', s: 'power', i: ci, k: 0 }); ok(p.inv[ci] && !p.gems.power?.[0] && /Lightning Arrow and Ice Shot only/.test(T.denied().at(-1) || ''), 'a Cascade gem fits Lightning Arrow and Ice Shot only: refused on Power Shot', T.denied().at(-1));
  const base = cast('larrow').dmg[0]; T.socket('larrow', 1); T.set('larrow', 0, 'cascade', 1); const c1 = cast('larrow');
  ok(leaps(c1) === 2 && c1.dmg[0] === base && c1.dmg[2] > 0 && c1.dmg[3] === 0 && c1.dmg[5] === 0, 'Cascade I on Lightning Arrow: the bolt leaps to 2 more', `${leaps(c1)} leaps; ${c1.dmg.join(' ')}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'cascade'); const c3 = cast('larrow');
  ok(leaps(c3) === 4 && c3.dmg[0] === base && near(c3.dmg[1], base * 0.6, 0.01) && near(c3.dmg[2], base * 0.6 ** 2, 0.01) && near(c3.dmg[3], base * 0.6 ** 3, 0.01) && near(c3.dmg[4], base * 0.6 ** 4, 0.01) && c3.dmg[5] === 0, 'Cascade III on Lightning Arrow: leaps to the nearest, then on, up to 4, each 60% of the one before, none beyond 5 m (the old Lightning Arrow at II)', `${leaps(c3)} leaps; ${c3.dmg.join(' ')}`);
  T.socket('larrow', 2); T.set('larrow', 1, 'multiply'); const cm = cast('larrow');
  ok(p.gems.larrow?.[1]?.base === 'gem_multiply' && leaps(cm) === 4 && near(cm.dmg[0], base * 2, 0.01) && near(cm.dmg[1], base * 0.6, 0.01), 'Cascade beside Multiply on Lightning Arrow: both go in; the second bolt hits the target but doesn\'t leap again', `${leaps(cm)} leaps; ${cm.dmg.join(' ')}`);
  T.socket('iceshot', 1); T.set('iceshot', 0, 'cascade'); let cr = null, n = 0; for (; n < 60 && !cr; n++) { const c = cast('iceshot'); if (c.ev.some(e => e.e === 'charge')) cr = c; }
  const ce = cr?.ev.find(e => e.e === 'charge'), inR = f => ce && Math.hypot(f.x - ce.x, f.z - ce.z) <= CHARGE.r + 0.01;   // (the crystal grows where the first hit of the cast to roll it struck: the target's, or a shard's on a neighbour; the check failed one run in eight reading it as always the target's, until 24 Nov 2026)
  ok(cr && ce.el === 'frost' && near(ce.r, CHARGE.r, 0.01) && foes.filter(inR).length >= 1 && foes.every(f => !inR(f) || f.fx?.frz > 0), 'Cascade III on Ice Shot: an ice crystal grows where a hit of the cast strikes and bursts, freezing those within 3.4 m of it (the old Ice Shot at I)', cr ? `in ${n} casts, at ${ce.x}, ${ce.z}; ` + foes.map(f => (inR(f) ? 'in:' : 'out:') + (f.fx?.frz > 0 ? 'frozen' : 'not')).join(' ') : 'no crystal in 60 casts');
  let crys = 0; T.unset('iceshot', 0); for (let i = 0; i < 30; i++) if (cast('iceshot').ev.some(e => e.e === 'charge')) crys++; ok(crys === 0, 'Ice Shot without it grows no crystal (30 casts)');
  const sim2 = new Sim(); sim2.scaleTo = () => {}; const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, 'lightning']));
  const q = sim2.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 20, tree: 3, paths, skills: { power: 1, larrow: 10, rod: 10 }, sockets: { larrow: 1 }, gems: { larrow: [genGem('cascade', 2)] } });
  ok(q.gems.larrow?.[0]?.base === 'gem_cascade' && q.G.larrow?.chain === 3 && q.G.larrow?.chainShare === CASCADE_SHARE, 'a save with a Cascade gem in Lightning Arrow restores it, leaping 3 times at II', `chain ${q.G.larrow?.chain}`);
}
// ---- the reaction gems (in play, 23 Nov 2026): one for each element, for every skill of that element that hits enemies; each plays on the statuses the skills leave
{ const T = setup([[0, 8], [2.5, 8], [-6, 8], [0, 14]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { iceshot: 10, incend: 10, venom: 10, ward: 1 }); sim.recalc(p);   // f1 2.5 m beside f0 (inside every burst), f2 6 m to the other side (outside), f3 6 m behind it (past Incendiary Shot's 12 m line)
  ok(OVERLOAD.at === TALENT.shock.max && ROT.cap === TALENT.poison.cap && WILDFIRE.dur === TALENT.ignite.dur, 'the reaction gems\' numbers match the talents\' (Shock stacks, the poison cap, a burn\'s length)');
  const M = id => gemMods([genGem(id, 2)], 'iceshot'); ok(M('shatter').shatter === 0.55 && M('wildfire').wildfire === 3.5 && M('overload').overload === 1.5 && M('rot').rot === 0.1, 'grade II: Shatter +55% on chilled, Wildfire 3.5 m, Overload 150%, Rot +10% a stack');
  ok(gemFits('shatter', 'cone', 'frost', 'iceshot') && gemFits('shatter', 'zone', 'frost', 'trap') && !gemFits('shatter', 'single', 'lightning', 'larrow') && !gemFits('shatter', 'buff', 'frost', 'ward') && gemFits('rot', 'single', 'poison', 'venom') && !gemFits('rot', 'zone', 'poison', 'gas') && gemFits('overload', 'zone', 'lightning', 'rod') && gemFits('wildfire', 'vault', 'fire', 'vault'),
    'a reaction gem fits its element\'s skills that hit enemies: not another element\'s, not a buff, and Rot not Gas Arrow');
  T.socket('larrow', 1); const si = T.gem('shatter'); sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i: si, k: 0 }); ok(p.inv[si] && !p.gems.larrow?.[0] && /frost skills/.test(T.denied().at(-1) || ''), 'a Shatter gem is refused on Lightning Arrow, naming frost skills', T.denied().at(-1));
  const cast = (s, pos, keep) => { p.S.elDmg = {}; return T.cast(s, pos, keep); }, clean = () => { for (const f of foes) { f.fx = null; if (f.hp <= 0) Object.assign(f, { hp: f.maxHp, state: 'idle', respawnT: 0, aggro: null, path: [], returning: false }); } T.hold(); };   // (a dead one revived as it was: resetEnemy would give it a wolf's life and armour)
  // Shatter: hits on a chilled or frozen enemy harder (Ice Shot's own chill and freeze off: measured clean); a frozen kill bursts
  const imb0 = ACTIVE.iceshot.imbue; ACTIVE.iceshot.imbue = {};
  clean(); const base = cast('iceshot').dmg[0]; T.socket('iceshot', 1); T.set('iceshot', 0, 'shatter'); clean(); const un = cast('iceshot').dmg[0];
  clean(); foes[0].fx = { chill: { k: 0.25, t: 9 } }; const ch = cast('iceshot').dmg[0]; clean(); foes[0].fx = { frz: 9 }; const fz = cast('iceshot').dmg[0]; T.unset('iceshot', 0); clean(); foes[0].fx = { frz: 9 }; const fz0 = cast('iceshot').dmg[0];
  ok(base > 0 && un === base && near(ch, base * 1.65, 0.01) && near(fz0, base * (1 + TALENT.chill.frozenDmg / 100), 0.01) && near(fz, fz0 * 1.65, 0.01), 'Shatter III on Ice Shot: +65% on a chilled enemy, and on a frozen one on top of the frozen bonus; nothing on a clean one', `${base} clean -> ${un}; chilled ${ch}; frozen ${fz0} -> ${fz}`);
  T.set('iceshot', 0, 'shatter'); clean(); foes[0].hp = 1; foes[0].fx = { frz: 9 }; const kl = cast('iceshot', null, true);
  ok(foes[0].hp <= 0 && kl.ev.some(e => e.e === 'react' && e.k === 'shatter' && e.r === SHATTER.r) && !!foes[1].fx?.chill && !foes[2].fx?.chill, 'Shatter: a frozen enemy killed by Ice Shot bursts, chilling the one 2.5 m away and not the one 6 m away', foes.map(f => f.fx?.chill ? 'chilled' : 'not').join(' '));
  T.unset('iceshot', 0); clean(); foes[0].hp = 1; foes[0].fx = { frz: 9 }; const kl0 = cast('iceshot', null, true); ok(foes[0].hp <= 0 && !kl0.ev.some(e => e.e === 'react') && !foes[1].fx?.chill, 'without it, a frozen kill is just a kill');
  ACTIVE.iceshot.imbue = imb0;
  // Wildfire: an enemy that dies while burning from the skill passes its burn on (Incendiary Shot's line takes f0, not f1 and f2 beside it)
  T.socket('incend', 1); clean(); cast('incend'); ok(foes[0].fx?.ign?.src === 'incend' && !foes[1].fx?.ign, 'a burn remembers the skill that lit it (Incendiary Shot)', `src ${foes[0].fx?.ign?.src}`);
  T.set('incend', 0, 'wildfire'); clean(); foes[0].hp = 1; foes[0].fx = { ign: { dps: 20, t: 3, by: 'p1', src: 'incend' } }; const wf = cast('incend', null, true), we = wf.ev.find(e => e.e === 'react' && e.k === 'wildfire');
  ok(foes[0].hp <= 0 && we && we.r === 4 && we.to.includes('f1') && !we.to.includes('f2') && near(foes[1].fx?.ign?.dps || 0, 20, 0.01) && (foes[1].fx?.ign?.t || 0) > 2 && !foes[2].fx?.ign, 'Wildfire III: the burning enemy Incendiary Shot kills passes its burn, as hot and for a full burn, to the one 2.5 m away, not the one 6 m away', `to ${JSON.stringify(we?.to)}; f1 dps ${foes[1].fx?.ign?.dps} t ${foes[1].fx?.ign?.t?.toFixed(2)}`);
  clean(); foes[0].hp = 1; foes[0].fx = { ign: { dps: 20, t: 3, by: 'p1', src: 'incend' } }; p.hitQ = []; for (let i = 0; i < 14; i++) { T.hold(); sim.tick(TICK); } sim.events.length = 0;   // (the ticks' events dropped: the next cast would collect them)
  ok(foes[0].hp <= 0 && !!foes[1].fx?.ign, 'the burn itself killing it passes it on too (the gem sits in the skill that lit it)', `${foes[0].hp <= 0 ? 'dead' : 'alive'}; f1 ${foes[1].fx?.ign ? 'burning' : 'not'}`);
  T.unset('incend', 0); clean(); foes[0].hp = 1; foes[0].fx = { ign: { dps: 20, t: 3, by: 'p1', src: 'incend' } }; const wf0 = cast('incend', null, true); ok(foes[0].hp <= 0 && !wf0.ev.some(e => e.e === 'react') && !foes[1].fx?.ign, 'without it, the burn dies with it');
  // Overload: its hits Shock; at 5 stacks the enemy discharges on everything within 3 m, the stacks spent
  T.set('larrow', 0, 'overload'); clean(); const o1 = cast('larrow'), lb = o1.dmg[0];
  ok(lb > 0 && foes[0].fx?.shock?.n === 1 && o1.dmg[1] === 0 && !o1.ev.some(e => e.e === 'react'), 'Overload III on Lightning Arrow: the hit Shocks (one stack); no discharge yet', `${lb}; ${foes[0].fx?.shock?.n} stack`);
  clean(); foes[0].fx = { shock: { n: OVERLOAD.at - 1, t: 9 } }; const ov = cast('larrow');
  ok(near(ov.dmg[0], lb * (1 + (OVERLOAD.at - 1) * TALENT.shock.per / 100) + lb * 1.8, 0.01) && near(ov.dmg[1], lb * 1.8, 0.01) && ov.dmg[2] === 0 && !foes[0].fx?.shock && ov.ev.some(e => e.e === 'react' && e.k === 'overload' && e.r === OVERLOAD.r), 'the 5th stack discharges: 180% of the hit to the target and the one 2.5 m away, not the one 6 m away; the stacks spent', `${ov.dmg.join(' ')} (hit ${lb}); stacks after: ${foes[0].fx?.shock?.n ?? 0}`);
  T.unset('larrow', 0); clean(); foes[0].fx = { shock: { n: OVERLOAD.at, t: 9 } }; const ov0 = cast('larrow'); ok(ov0.dmg[1] === 0 && foes[0].fx?.shock?.n === OVERLOAD.at, 'without it, 5 stacks just sit there');
  // Rot: its hits deal more for every stack of poison on the enemy (Venom Shot's own stacks off: their ticks would blur the measure)
  const vimb = ACTIVE.venom.imbue; ACTIVE.venom.imbue = {}; T.socket('venom', 1); clean(); const vb = cast('venom').dmg[0]; T.set('venom', 0, 'rot'); clean(); const v0 = cast('venom').dmg[0];
  clean(); foes[0].fx = { psn: Array.from({ length: ROT.cap }, () => ({ dps: 0.01, t: 9, by: 'p1' })) }; const v6 = cast('venom').dmg[0]; clean(); foes[0].fx = { psn: [{ dps: 0.01, t: 9, by: 'p1' }] }; const v1 = cast('venom').dmg[0]; ACTIVE.venom.imbue = vimb;
  ok(vb > 0 && v0 === vb && near(v1, vb * 1.12, 0.01) && near(v6, vb * 1.72, 0.01), 'Rot III on Venom Shot: +12% a stack of poison on the enemy, +72% at the cap of 6, nothing on a clean one', `${vb} -> ${v0}; one stack ${v1}; six ${v6}`);
  // saved and restored; one saved in a skill of another element goes to the bag
  const sim2 = new Sim(); sim2.scaleTo = () => {}; const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, 'lightning']));
  const q = sim2.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 20, tree: 3, paths, skills: { power: 1, larrow: 10, rod: 10 }, sockets: { larrow: 1, rod: 1 }, gems: { larrow: [genGem('overload', 2)], rod: [genGem('shatter', 2)] } });
  ok(q.gems.larrow?.[0]?.base === 'gem_overload' && q.G.larrow?.overload === 1.5 && !q.gems.rod && q.inv.some(it => it?.base === 'gem_shatter'), 'a save with an Overload gem in Lightning Arrow restores it (150% at II); a Shatter gem saved in Storm Rod, a lightning skill, goes to the bag', `overload ${q.G.larrow?.overload}`);
}
// ---- the gap fillers (in play, 23 Nov 2026): signature gems for the skills no gem fitted: Cluster (Explosive Arrow), Singularity (Ball Lightning), Minefield (Frost Trap), Beacon (the four buffs)
{ const T = setup([[0, 8], [3.5, 5], [0, 13], [0, 20]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { explode: 10, orb: 10, trap: 10, kindle: 10, meteor: 1 }); sim.recalc(p);   // f0 8 m ahead, f1 3.5 m off the ball's path, f2 13 m out (past the bomblets), f3 20 m out (the one moved onto a trap)
  const run = (n, keep = true) => { const ev = []; for (let i = 0; i < n; i++) { if (keep) T.hold(); sim.tick(TICK); ev.push(...sim.snapshot().ev); } return ev; }, reset = () => { T.fix(); p.S.elDmg = {}; for (const f of foes) { f.hp = f.maxHp; f.fx = null; f.pull = null; f.x = f.home.x; f.z = f.home.z; f.aggro = null; f.path = []; } p.cds = {}; p.atkCd = 0; p.skill = null; p.target = null; sim.zones.splice(0); };   // (atkCd: T.cast leaves it at 99 to stop the bow; a cast sent by hand needs it clear)
  ok(gemWhere('beacon') === 'Kindle, Leeching Venom, Frost Ward, Stormcaller, Shield Wall, War Cry, Unbreakable and Berserker Rage only' && gemWhere('cluster') === 'Explosive Arrow only', 'where they fit, named (Beacon: the eight buffs, the warrior\'s too)', gemWhere('beacon'));
  T.socket('meteor', 1); const ci = T.gem('cluster'); sim.handle('p1', { t: 'gem', op: 'set', s: 'meteor', i: ci, k: 0 }); ok(p.inv[ci] && !p.gems.meteor?.[0] && /Explosive Arrow only/.test(T.denied().at(-1) || ''), 'a Cluster gem fits Explosive Arrow only: refused on Meteor Arrow', T.denied().at(-1));
  // Cluster: bomblets round the spot (the arrow's own burn off: measured clean)
  const eimb = ACTIVE.explode.imbue; ACTIVE.explode.imbue = {}; const at = { x: foes[0].x, z: foes[0].z }, cast = (s, pos) => { p.S.elDmg = {}; return T.cast(s, pos); };
  T.socket('explode', 1); reset(); const eb = cast('explode', at); T.set('explode', 0, 'cluster'); reset(); const ec = cast('explode', at), pts = ec.ev.find(e => e.e === 'skill')?.pts;
  ok(eb.dmg[0] > 0 && pts?.length === 5 && near(ec.dmg[0], eb.dmg[0] * 5 * 0.7, 0.01) && ec.dmg[2] === 0 && near(Math.hypot(pts[1][0] - at.x, pts[1][1] - at.z), CLUSTER.ring, 0.05) && pts[0][0] === +at.x.toFixed(2), 'Cluster III on Explosive Arrow: five bomblets of 70%, the first on the spot and four on a 1.5 m ring, all five on the enemy at the spot, none 5 m out', `${eb.dmg[0].toFixed(1)} -> ${ec.dmg[0].toFixed(1)}; pts ${JSON.stringify(pts)}`);
  T.unset('explode', 0); ACTIVE.explode.imbue = eimb;
  // Singularity: the ball drags everything near its path along (f1 3.5 m off it, within 4.5 m, rides with it to where it dies 15 m out; without the gem it only walks at the archer once its packmate is hit; f3 20 m out never moves)
  const moved = i => Math.hypot(foes[i].x - foes[i].home.x, foes[i].z - foes[i].home.z), drive = () => { let pulled = false; const ev = []; for (let i = 0; i < 56; i++) { sim.tick(TICK); ev.push(...sim.snapshot().ev); if (foes[1].pull) pulled = true; } return { pulled, z: foes[1].z - p.z, far: moved(3), ev }; };
  T.socket('orb', 1); reset(); sim.handle('p1', { t: 'cast', s: 'orb', id: 'f0' }); const n0 = drive();
  T.set('orb', 0, 'singularity'); reset(); sim.handle('p1', { t: 'cast', s: 'orb', id: 'f0' }); const n1 = drive(), ze = n1.ev.find(e => e.e === 'zone' && e.k === 'orb');
  ok(ze?.sg === 4.5 && !n0.pulled && n0.z < 6 && n1.pulled && n1.z > 8 && n1.far < 1, 'Singularity III on Ball Lightning: the one 3.5 m off its path is dragged along with it to where it dies, the one 20 m out is not, and nothing is dragged without the gem', `z ${n0.z.toFixed(1)} -> ${n1.z.toFixed(1)} m at 2.8 s, pulled ${n0.pulled} -> ${n1.pulled}; the far one ${n1.far.toFixed(1)}; reach ${ze?.sg}`);
  T.unset('orb', 0);
  // Minefield: four smaller mines round the spot, each springing on its own, twice (f3 moved onto one); the blast's hit alone is compared (the first 'hit' on f3: the frozen ground the trap leaves cuts it too, 24 Nov 2026)
  const spot = { x: p.x + 9, z: p.z }, traps = () => sim.zones.filter(z => z.k === 'trap'), onto = z => { foes[3].home = { x: z.x, z: z.z }; foes[3].hp = foes[3].maxHp; foes[3].fx = null; return run(12); }, firstHit = ev => ev.find(e => e.e === 'hit' && e.id === 'f3' && !e.dot)?.dmg || 0;
  T.socket('trap', 1); reset(); sim.handle('p1', { t: 'cast', s: 'trap', x: spot.x, z: spot.z }); run(16); const t1 = traps(), e1 = onto(t1[0]), tb = firstHit(e1), fz1 = foes[3].fx?.frz > 0;
  foes[3].home = { x: p.x, z: p.z + 20 }; T.set('trap', 0, 'minefield'); reset(); sim.handle('p1', { t: 'cast', s: 'trap', x: spot.x, z: spot.z }); run(16); const mines = traps(), rT = t1[0].r * MINEFIELD.r;   // (against the bare trap's own size: the gear the setup rolls can raise the skill's rank)
  ok(t1.length === 1 && tb > 0 && fz1 && mines.length === MINEFIELD.n && mines.every(z => near(Math.hypot(z.x - spot.x, z.z - spot.z), MINEFIELD.ring, 0.02) && near(z.r, rT, 0.01) && z.Z.trigger === MINEFIELD.trigger), 'Minefield III on Frost Trap: four mines on a 2.3 m ring round the spot, each 60% the size with a smaller trigger (one trap alone without it)', `${mines.length} mines, r ${mines[0]?.r.toFixed(2)} vs ${rT.toFixed(2)}`);
  const sp = onto(mines[0]), tm = firstHit(sp), bm = sp.find(e => e.e === 'boom' && e.el === 'frost');
  ok(near(tm, tb * 0.45, 0.03) && foes[3].fx?.frz > 0 && traps().length === MINEFIELD.n && bm && near(bm.r, rT, 0.05) && bm.rearm === MINEFIELD.rearm && bm.zid === mines[0].id && foes[0].hp === foes[0].maxHp, 'an enemy on one mine springs it alone: 45% of the trap\'s hit at III, frozen, the other three still armed and the sprung one re-arming; the burst names its size and the re-arm', `${tm.toFixed(1)} vs ${(tb * 0.45).toFixed(1)}; ${traps().length} left; r ${bm?.r}, rearm ${bm?.rearm}`);
  foes[3].fx = null; const sp2 = run(44), bm2 = sp2.filter(e => e.e === 'boom' && e.el === 'frost');
  ok(bm2.length === 1 && !bm2[0].rearm && traps().length === MINEFIELD.n - 1 && foes[3].fx?.frz > 0, 'still standing on it 2 s later: the mine springs again and is gone; three left', `${bm2.length} bursts, ${traps().length} left`);
  foes[3].home = { x: p.x, z: p.z + 20 }; T.unset('trap', 0);
  // Beacon: the buff also covers the allies within 12 m (a second player 6 m off; a third 20 m off; not without the gem; it ends for both)
  const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, 'lightning'])), ally = (id, dx) => { const q = sim.addPlayer(id, id, 0, 'archer', { cls: 'archer', name: id, look: 0, level: 20, tree: 3, paths, skills: { power: 1 } }); q.x = p.x + dx; q.z = p.z; q.zone = p.zone; return q; };
  const q2 = ally('p2', 6), q3 = ally('p3', 20), has = q => q.buffs.find(b => b.s === 'kindle');
  T.socket('kindle', 1); reset(); sim.handle('p1', { t: 'cast', s: 'kindle' }); run(20); const b0 = !!has(q2), bp0 = !!has(p);
  T.set('kindle', 0, 'beacon'); reset(); p.buffs = []; q2.buffs = []; sim.handle('p1', { t: 'cast', s: 'kindle' }); const be = run(20).find(e => e.e === 'beacon'), bq = has(q2), bp = has(p);
  ok(bp0 && !b0 && bp && bq && bq.t > 0 && bq.stats.dmgPct === bp.stats.dmgPct && bq.imb === bp.imb && !has(q3) && be?.r === 12 && be.to.includes('p2') && !be.to.includes('p3'), 'Beacon III on Kindle: the ally 6 m off gets the same buff, the one 20 m off does not (nor anyone without the gem)', `to ${JSON.stringify(be?.to)}; ally ${JSON.stringify(bq?.stats)} vs ${JSON.stringify(bp?.stats)}`);
  run(140); ok(!has(p) && !has(q2), 'it runs out for both together');
  sim.removePlayer?.('p2'); sim.removePlayer?.('p3');
}
// ---- Return, Fuse and Ballista (in play, 23 Nov 2026): three more arrow gems
{ const T = setup([[0, 8], [0, 4], [3, 6], [0, 14], [1.5, 8]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { phoenix: 10, barrage: 10 }); sim.recalc(p); const pw = ACTIVE.phoenix.width, pl = ACTIVE.phoenix.len; ACTIVE.phoenix.width = 0.9; ACTIVE.phoenix.len = 12;   // f0 the target 8 m out; f1 4 m out, on the way back; f2 3 m off the line; f3 14 m out, on a piercing line (past the 12 m Phoenix Arrow is cut to here, as Incendiary Shot was before it became a single shot, 24 Nov 2026); f4 1.5 m beside f0 (inside a fuse burst, off every line)
  const cast = (s, pos, keep) => { for (const f of foes) f.fx = null; p.S.elDmg = {}; return T.cast(s, pos, keep); }, sh = c => c.dmg.map(x => (x / c.dmg[0] || 0).toFixed(2)).join(' ');
  ok(gemWhere('return') === 'skills that shoot one arrow at an enemy, and the piercing shots' && gemFits('return', 'pierce', 'fire', 'phoenix') && !gemFits('return', 'barrage', 'frost', 'barrage') && gemFits('ballista', 'barrage', 'frost', 'barrage') && !gemFits('fuse', 'zone', 'lightning', 'rod'), 'where they fit: Return the single-arrow and piercing shots, Fuse and Ballista every arrow skill');
  T.socket('power', 1); T.socket('power', 2); const base = cast('power').dmg[0]; ok(base > 0 && cast('power').dmg[1] === 0, 'Power Shot alone: one hit', `${base}`);
  // Return: the arrow flies back from its target to the archer, striking its target again and everything in its way; a piercing arrow turns at the end of its line
  T.set('power', 0, 'return'); const r1 = cast('power'); ok(near(r1.dmg[0], base * 1.8, 0.01) && near(r1.dmg[1], base * 0.8, 0.01) && r1.dmg[2] === 0 && r1.dmg[3] === 0 && r1.dmg[4] === 0 && r1.ev.find(e => e.e === 'skill')?.ret === 1, 'Return III on Power Shot: the target hit and struck again at 80% on the way back, the one 4 m out on the way back for 80%, the ones off the line not', r1.dmg.map(x => (x / base).toFixed(2)).join(' '));
  T.set('power', 1, 'pierce'); const r2 = cast('power'); ok(near(r2.dmg[0], base * 1.8, 0.01) && near(r2.dmg[1], base * 1.5, 0.01) && near(r2.dmg[3], base * 1.5, 0.01) && r2.dmg[2] === 0 && r2.dmg[4] === 0, 'Return beside Pierce III: the arrow pierces the three on its 16 m line (70% past the target) and turns at the end, striking all three again at 80%', r2.dmg.map(x => (x / base).toFixed(2)).join(' '));
  T.unset('power', 0); T.unset('power', 1);
  const iimb = ACTIVE.phoenix.imbue; ACTIVE.phoenix.imbue = {}; T.socket('phoenix', 1); const ib = cast('phoenix'); T.set('phoenix', 0, 'return'); const ir = cast('phoenix'); ACTIVE.phoenix.imbue = iimb; T.unset('phoenix', 0); ACTIVE.phoenix.width = pw; ACTIVE.phoenix.len = pl;
  ok(ib.dmg[0] > 0 && ib.dmg[1] === ib.dmg[0] && ib.dmg[3] === 0 && near(ir.dmg[0], ib.dmg[0] * 1.8, 0.01) && near(ir.dmg[1], ib.dmg[0] * 1.8, 0.01) && ir.dmg[3] === 0 && ir.dmg[2] === 0, 'Return III on a piercing shot (Phoenix Arrow, its line cut to 12 m): the two on its line struck again at 80% from its end; the one at 14 m never', `${sh(ib)} -> ${sh(ir)}`);
  T.socket('barrage', 1); const bi = T.gem('return'); sim.handle('p1', { t: 'gem', op: 'set', s: 'barrage', i: bi, k: 0 }); ok(p.inv[bi] && !p.gems.barrage?.[0], 'Return does nothing on Hail Barrage: refused', T.denied().at(-1));
  // Fuse: each hit plants a fuse; they go off together a second after the last, on everything within 2 m; five at most; at once on a death
  T.socket('larrow', 1); T.socket('larrow', 2); const lb = cast('larrow').dmg[0]; T.set('larrow', 0, 'fuse');
  const fuses = (n, hp0 = null) => { for (const f of foes) { f.fx = null; f.hp = f.maxHp; } if (hp0) foes[0].hp = hp0; T.fix(); p.hitQ = []; p.S.elDmg = {}; sim.events.length = 0; for (let i = 0; i < n; i++) sim.fire(p, 'larrow', foes[0], null); const ev = []; for (let i = 0; i < 30; i++) { T.hold(); sim.tick(TICK); ev.push(...sim.snapshot().ev); } return { ev, dmg: foes.map(f => f.maxHp - f.hp), blasts: ev.filter(e => e.e === 'blast') }; };
  const f3 = fuses(3); ok(lb > 0 && near(f3.dmg[0], lb * 3 + lb * 1.2, 0.01) && near(f3.dmg[4], lb * 1.2, 0.01) && f3.dmg[1] === 0 && f3.blasts.length === 1 && f3.blasts[0].el === 'lightning' && f3.blasts[0].n === 3 && f3.blasts[0].r === FUSE.r && f3.ev.filter(e => e.e === 'fx' && e.k === 'fuse').length === 3, 'Fuse III on Lightning Arrow: three hits plant three fuses, which go off together a second later for 120% of a hit on the target and the one 1.5 m beside it, not the one 4 m off', `${f3.dmg.map(x => (x / lb).toFixed(2)).join(' ')}; blasts ${f3.blasts.length}`);
  const f7 = fuses(7); ok(near(f7.dmg[0], lb * 7 + lb * 2, 0.01) && f7.blasts[0]?.n === 5, 'seven hits: five fuses at most (200%)', `${(f7.dmg[0] / lb).toFixed(2)}; n ${f7.blasts[0]?.n}`);
  const fd = fuses(3, lb * 2.5); ok(foes[0].hp <= 0 && fd.blasts.length === 1 && fd.blasts[0].n === 2 && near(fd.dmg[4], lb * 0.8, 0.01), 'the third hit kills it with two fuses on it: they go off at once, 80% on the one beside it', `${fd.blasts.length} blast, n ${fd.blasts[0]?.n}; beside ${(fd.dmg[4] / lb).toFixed(2)}`);
  for (const f of foes) { f.fx = null; if (f.hp <= 0) Object.assign(f, { hp: f.maxHp, state: 'idle', respawnT: 0, aggro: null, path: [], returning: false }); } T.unset('larrow', 0);
  // Ballista: the cast plants a turret that fires the skill at the nearest enemy for six seconds
  T.set('larrow', 0, 'ballista'); for (const f of foes) { f.hp = f.maxHp; f.fx = null; } T.fix(); p.S.elDmg = {}; p.hitQ = []; p.cds = {}; p.atkCd = 0; sim.zones.splice(0); const mp0 = p.mp, mc = p.S.manaCost ?? 1; sim.events.length = 0;   // (mc: the cast's mana cost multiplier as it stands; the gear's)
  sim.handle('p1', { t: 'cast', s: 'larrow', id: 'f0' }); const bev = []; let planted = false; for (let i = 0; i < 140; i++) { T.hold(); sim.tick(TICK); bev.push(...sim.snapshot().ev); if (!planted && sim.zones.some(z => z.k === 'ballista')) { planted = true; p.target = null; p.skill = null; p.atkCd = 99; } }
  const bz = bev.find(e => e.e === 'zone' && e.k === 'ballista'), shots = bev.filter(e => e.e === 'bshot'), bd = foes.map(f => f.maxHp - f.hp);
  ok(bev.find(e => e.e === 'skill')?.ballista === 1 && bz && near(bz.r, BALLISTA.range, 0.01) && shots.length >= 10 && shots.length <= 11 && shots.every(e => e.tid === 'f1' && e.s === 'larrow') && near(bd[1], lb * 0.85 * shots.length, 0.01) && bd[0] === 0 && near(mp0 - p.mp, ACTIVE.larrow.mana * mc * BALLISTA.mana, 0.02) && !sim.zones.some(z => z.k === 'ballista'), 'Ballista III on Lightning Arrow: the cast plants a turret (no bolt of his own) that fires ten shots (eleven when its last pulse lands on its last tick, as a Storm Rod\'s) at the nearest enemy over six seconds, 85% each, for one cast\'s mana and a half, then is gone', `shots ${shots.length} at ${[...new Set(shots.map(e => e.tid))].join(',')}; dmg ${bd.map(x => (x / lb).toFixed(1)).join(' ')}; mana ${(mp0 - p.mp).toFixed(1)}`);
  T.set('larrow', 1, 'multiply'); for (const f of foes) { f.hp = f.maxHp; f.fx = null; } T.fix(); p.hitQ = []; p.cds = {}; p.atkCd = 0; sim.events.length = 0;
  sim.handle('p1', { t: 'cast', s: 'larrow', id: 'f0' }); const bev2 = []; planted = false; for (let i = 0; i < 24; i++) { T.hold(); sim.tick(TICK); bev2.push(...sim.snapshot().ev); if (!planted && sim.zones.some(z => z.k === 'ballista')) { planted = true; p.target = null; p.skill = null; p.atkCd = 99; } }
  sim.handle('p1', { t: 'cast', s: 'larrow', id: 'f0' }); p.atkCd = 0; for (let i = 0; i < 8; i++) { T.hold(); sim.tick(TICK); bev2.push(...sim.snapshot().ev); } p.target = null; p.skill = null; p.atkCd = 99;
  ok(bev2.filter(e => e.e === 'bshot').length >= 2 && bev2.filter(e => e.e === 'bshot').every(e => e.twin === 1) && sim.zones.filter(z => z.k === 'ballista').length === 1, 'a Multiply gem beside it: two arrows a shot; a second cast replaces the turret (one at a time)', `shots ${bev2.filter(e => e.e === 'bshot').length}, turrets ${sim.zones.filter(z => z.k === 'ballista').length}`);
  T.unset('larrow', 0); T.unset('larrow', 1); sim.zones.splice(0);
}
// ---- the gem trader (23 Nov 2026): Idony the Lapidary in town, three gems for one new one (shared/gems.js tradeGems, Sim.gemOp 'trade')
{ const T = setup([[0, 8]], { power: 1, larrow: 10, rod: 10 }); const { sim, p } = T; const V = VENDORS.find(v => v.kind === 'gems');
  ok(!!V && NPCS.some(n => n.zone === 'town' && n.look === V.npc && Math.hypot(n.x - V.x, n.z - V.z) < 0.1), 'a gem trader stands in town at her vendor\'s spot', `${V?.name} at ${V?.x}, ${V?.z}`);
  p.zone = 'town'; p.x = V.x + 1; p.z = V.z - 1.2; const gemsIn = () => p.inv.filter(isGem), give = ids => ids.map(([k, g]) => { const it = genGem(k, g); sim.addToInv(p, it); return p.inv.indexOf(it); }), trade = i => { sim.events.length = 0; sim.handle('p1', { t: 'gem', op: 'trade', v: V.id, i }); return sim.events.find(e => e.e === 'trade'); };
  const n0 = p.inv.filter(Boolean).length, idx = give([['brutality', 3], ['salvo', 2], ['chain', 3]]), ev = trade(idx), got = gemsIn();
  ok(ev && got.length === 1 && got[0].g === Math.min(2, GRADE_CAP) && gemLive(gemId(got[0])) && !['brutality', 'salvo', 'chain'].includes(gemId(got[0])) && p.inv.filter(Boolean).length === n0 + 1 && ev.to.uid === got[0].uid && ev.from.length === 3, 'three set-aside gems (III, II, III) traded for one gem in play of grade II, the lowest, or grade I under the cap, of a kind not among the three; the three gone', `${got[0]?.name} ${got[0]?.g}`);
  const two = give([['multiply', 1], ['pierce', 1]]); ok(!trade(two) && /three gems/.test(T.denied().at(-1) || '') && gemsIn().length === 3, 'two gems: refused', T.denied().at(-1));
  const one = give([['tether', 1]]); ok(!trade([two[0], two[0], one[0]]) && gemsIn().length === 4, 'the same cell twice: refused');
  const sock = p.inv.indexOf(null); p.inv[sock] = genSocket(1); ok(!trade([two[0], two[1], sock]) && gemsIn().length === 4, 'a socket among them: refused'); p.inv[sock] = null;
  p.x = V.x + 10; ok(!trade([...two, one[0]]) && gemsIn().length === 4, 'from afar: nothing happens'); p.x = V.x + 1;
  ok(!trade([...two, one[0]].map(i => i + 100)) && gemsIn().length === 4, 'cells that do not exist: refused');
  // never one of the three, at the lowest grade; the kinds spread
  const seen = new Set(); let wrong = 0; for (let n = 0; n < 60; n++) { const before = new Set(p.inv.filter(Boolean).map(x => x.uid)), ii = give([['multiply', 1], ['pierce', 2], ['tether', 3]]); trade(ii); const nu = p.inv.find(x => x && !before.has(x.uid)); if (!nu || !isGem(nu) || nu.g !== 1 || ['multiply', 'pierce', 'tether'].includes(gemId(nu)) || !gemLive(gemId(nu))) wrong++; else seen.add(gemId(nu)); if (nu) p.inv[p.inv.indexOf(nu)] = null; }
  ok(wrong === 0 && seen.size >= 8, 'sixty trades of Multiply I, Pierce II and Tether III: always a grade I gem in play of another kind, many kinds', `${seen.size} kinds, ${wrong} wrong`);
  const all = liveGems().map(k => genGem(k, 2)); ok(gemLive(gemId(tradeGems(all.slice(0, 3)))) && tradeGems(all.slice(0, 3)).g === Math.min(2, GRADE_CAP), 'tradeGems on its own: a gem in play at the lowest grade, under the cap');
}
for (const f of GEM_FAMS) GEM_FAMS_LIVE.add(f);   // every family on for the checks below (gemLive: true for all)
ok(Object.keys(GEMS).every(gemLive) && devStock().length === 2 + GRADE_CAP * Object.keys(GEMS).length, 'every family switched on for the rest of the checks', `stock ${devStock().length}`);

// ---- the rules
{ const T = setup(); const { sim, p } = T;
  const i = T.gem('brutality'); sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i, k: 0 }); ok(!p.gems?.larrow?.[0] && p.inv[i], 'a gem needs an open socket', T.denied().at(-1));
  sim.addToInv(p, genSocket(2)); sim.handle('p1', { t: 'gem', op: 'socket', s: 'larrow', i: p.inv.findIndex(x => x?.base === 'socket2') }); ok(!(p.sockets?.larrow), 'a Gem Socket II needs the first socket', T.denied().at(-1));
  T.socket('larrow', 1); ok(p.sockets?.larrow === 1, 'a Gem Socket I opens the first socket');
  T.socket('larrow', 1); ok(p.sockets.larrow === 1, 'a second Gem Socket I does nothing', T.denied().at(-1));
  sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i, k: 0 }); ok(p.gems.larrow[0]?.base === 'gem_brutality' && !p.inv[i], 'a gem goes into the open socket and leaves the bag');
  const j = T.gem('brutality'); sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i: j, k: 1 }); ok(p.inv[j], 'the second socket is not open yet', T.denied().at(-1));
  T.socket('larrow', 2); ok(p.sockets.larrow === 2, 'a Gem Socket II opens the second socket');
  sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i: j, k: 1 }); ok(p.inv[j], 'the same kind of gem only once per skill', T.denied().at(-1));
  T.set('larrow', 1, 'thrift'); ok(p.gems.larrow[1]?.base === 'gem_thrift', 'a different gem fills the second socket');
  ok(p.G.larrow && near(p.G.larrow.dmg, 1.6 * 0.9, 0.001) && near(p.G.larrow.mana, 1.15 * 0.3, 0.001), 'the mods fold: Brutality III x Thrift III', JSON.stringify(p.G.larrow));
  const n0 = p.inv.filter(Boolean).length; T.unset('larrow', 0); ok(!p.gems.larrow[0] && p.inv.filter(Boolean).length === n0 + 1, 'a gem taken out goes back to the bag');
  sim.handle('p1', { t: 'gem', op: 'set', s: 'power', i: j, k: 0 }); ok(p.inv[j], 'no socket on Power Shot yet', T.denied().at(-1));
  ok(gemMods([null, null]) === NO_GEMS, 'no gems: the neutral mods');
}
// ---- the twelve gems, measured
{ const T = setup(); const { p } = T;
  const base = T.cast('larrow').total; T.socket('larrow', 1); T.set('larrow', 0, 'brutality'); const b = T.cast('larrow');
  ok(near(b.total, base * 1.6, 0.03), 'Brutality III: +60% damage', `${base} -> ${b.total}`);
  T.cast('larrow'); ok(near(9999 - p.mp, ACTIVE.larrow.mana * 1.15, 0.02), 'Brutality: 15% more mana', `${(9999 - p.mp).toFixed(2)} vs ${ACTIVE.larrow.mana}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'thrift'); const mp1 = 9999; const th = T.cast('larrow');
  ok(near(mp1 - p.mp, ACTIVE.larrow.mana * 0.3, 0.05) && near(th.total, base * 0.9, 0.03), 'Thrift III: 70% less mana, 10% less damage', `mana ${mp1 - p.mp}, dmg ${th.total}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'executioner'); T.foes[0].maxHp = 5e7; const ex = T.cast('larrow', null, true); T.foes[0].maxHp = 1e7;   // (at 20% life)
  ok(near(ex.total, base * 1.8, 0.03), 'Executioner III: +80% below 35% life', `${ex.total}`);
  const ex2 = T.cast('larrow'); ok(near(ex2.total, base, 0.03), 'Executioner: nothing at full life', `${ex2.total}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'ambush'); const am = T.cast('larrow'); ok(near(am.dmg[0], base * 1.7, 0.03), 'Ambush III: +70% on a full-life enemy (the first hit)', `${am.dmg[0]}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'siphon'); p.hp = p.maxHp * 0.5; T.cast('larrow'); ok(near(p.hp, p.maxHp * 0.5 + p.maxHp * 0.03, 0.02), 'Siphon III: a hit heals 3% of max life', `${p.hp} of ${p.maxHp}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'overcharge'); const o1 = T.cast('larrow').total, o2 = T.cast('larrow').total; ok(near(o1, base, 0.03) && near(o2, base * 2, 0.03), 'Overcharge III: every 2nd cast double', `${o1}, ${o2}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'frenzy'); T.cast('larrow'); T.cast('larrow'); T.cast('larrow'); const fb = p.buffs.find(b => b.s === 'frenzy');
  ok(fb?.n === 3 && fb.stats.asPct === 18, 'Frenzy III: three casts, +18% attack speed', JSON.stringify(fb));
  for (let i = 0; i < FRENZY.dur / TICK + 5; i++) T.sim.tick(TICK); ok(!p.buffs.find(b => b.s === 'frenzy'), 'Frenzy wears off');
  T.unset('larrow', 0); T.set('larrow', 0, 'echo'); let echoes = 0; for (let i = 0; i < 60; i++) echoes += T.cast('larrow').ev.filter(e => e.e === 'skill' && e.echo).length;
  ok(echoes >= 18 && echoes <= 42, 'Echo III: about half the casts echo (60 casts)', `${echoes} echoes`);
  let spent = 0; for (let i = 0; i < 20; i++) { const m0 = 9999; T.cast('larrow'); spent += m0 - p.mp; } ok(near(spent, 20 * ACTIVE.larrow.mana, 0.02), 'an echo costs no mana (20 casts)', `${spent} vs ${20 * ACTIVE.larrow.mana}`);
  // Haste on a cooldown skill, cast speed on one without
  T.unset('larrow', 0); const a0 = T.cast('larrow').atk; T.set('larrow', 0, 'haste'); const a1 = T.cast('larrow').atk; ok(a0 > 0 && near(a1, a0 * 0.8, 0.12), 'Haste III: a no-cooldown skill is cast 20% faster', `${a0?.toFixed(3)} -> ${a1?.toFixed(3)}`);
  T.socket('rod', 1); T.set('rod', 0, 'haste'); const rc = T.cast('rod', { x: p.x, z: p.z + 6 }).cd; ok(near(rc, ACTIVE.rod.cd * 0.5 * (1 - (p.S.cdr || 0) / 100), 0.06), 'Haste III: Storm Rod cooldown halved', `${rc}`);
  T.unset('rod', 0); const r0 = T.sim.zones.find(z => z.s === 'rod')?.r; T.set('rod', 0, 'reach'); T.cast('rod', { x: p.x, z: p.z + 6 }); const r1 = T.sim.zones.find(z => z.s === 'rod')?.r;
  ok(r0 && r1 && near(r1, r0 * 1.7, 0.01), 'Reach III: the rod\'s zone 70% wider', `${r0} -> ${r1}`);
}
// Multiply: a Chain gem leaps once more; Lingering: Forked Volley's Shock lasts twice as long
{ const T = setup([[0, 8], [0, 11], [0, 14], [0, 17], [0, 20], [0, 23], [0, 26], [0, 29]]); const { p, foes } = T;
  const leaps = () => T.cast('larrow').ev.filter(e => e.e === 'arc').length;
  const lb = leaps(); T.socket('larrow', 1); T.set('larrow', 0, 'chain'); const l0 = leaps(); T.socket('larrow', 2); T.set('larrow', 1, 'multiply'); const l1 = leaps();
  ok(lb === 0 && l0 === 4 && l1 === 4, 'Lightning Arrow leaps 0 times alone, 4 with Chain III (a Multiply gem adds arrows, not leaps, since 22 Nov 2026)', `${lb}, ${l0}, ${l1}`);
  T.unset('larrow', 0); T.unset('larrow', 1);
  T.socket('multi', 1); T.cast('multi'); const t0 = foes[0].fx?.shock?.t; T.set('multi', 0, 'lingering'); foes[0].fx = null; T.cast('multi'); const t1 = foes[0].fx?.shock?.t;
  ok(t0 && t1 && near(t1 - t0, 4, 0.1), 'Lingering III: Shock lasts twice as long (4 s more)', `${t0.toFixed(2)} -> ${t1.toFixed(2)} left after the ticks`);
  T.socket('power', 1); foes[0].fx = null; const s0 = T.cast('power').dmg[0]; T.set('power', 0, 'multiply'); foes[0].fx = null; const s1 = T.cast('power').dmg[0];   // (fx cleared: the Shock left on it is charged since 9 Dec 2026)
  ok(s0 > 0 && near(s1, s0 * 2, 0.001), 'Multiply III: a single shot fires a second arrow for the full hit', `${s0} -> ${s1}`);
}
// ---- saved and restored; a reset gives the gems back
{ const T = setup(); const { sim, p } = T; T.socket('larrow', 1); T.socket('larrow', 2); T.set('larrow', 0, 'echo', 2); T.set('larrow', 1, 'siphon', 1);
  const save = sim.serialize(p); save.gems.ghost = [genGem('haste', 3), null]; save.sockets.ghost = 1;   // a gem on a skill that doesn't exist
  const sim2 = new Sim(); const q = sim2.addPlayer('p2', 'T', 0, 'archer', save);
  ok(q.sockets.larrow === 2 && q.gems.larrow?.[0]?.base === 'gem_echo' && q.gems.larrow[0].g === 2 && q.gems.larrow[1]?.base === 'gem_siphon', 'a save keeps the sockets and gems');
  ok(!q.sockets.ghost && !q.gems.ghost && q.inv.some(it => it?.base === 'gem_haste'), 'a gem on an unknown skill is put in the bag');
  ok(q.G.larrow?.echo === 0.37, 'the mods are rebuilt on load', JSON.stringify(q.G.larrow));
  q.gold = 1e6; const n0 = q.inv.filter(Boolean).length; sim2.handle('p2', { t: 'respec' }); const d = sim2.events.filter(e => e.e === 'deny').map(e => e.msg);
  ok(!q.gems.larrow && q.inv.filter(Boolean).length === n0 + 2 && q.sockets.larrow === 2, 'a tree reset returns the gems to the bag and keeps the sockets', d.join('; '));
}
// ---- the transform gems (shared/gems.js): shapes, strikes, elements, and their rules
{ const T = setup([[0, 6], [0, 9], [0, 12], [2, 6]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { iceshot: 10, venom: 10, explode: 10 }); sim.recalc(p);   // three in a line 3 m apart, one 2 m beside the first; (skills off his paths, given directly: a save keeps only the paths' own)
  T.socket('larrow', 1); T.socket('larrow', 2); const base = T.cast('larrow').dmg[0]; ok(base > 0 && T.cast('larrow').dmg[1] === 0, 'Lightning Arrow alone: one hit', `${base}`);
  T.set('larrow', 0, 'pierce'); const pr = T.cast('larrow'); ok(pr.dmg[0] === base && near(pr.dmg[1], base * 0.7, 0.001) && near(pr.dmg[2], base * 0.7, 0.001) && pr.dmg[3] === 0 && pr.ev.find(e => e.e === 'skill')?.shape === 'pierce' && pr.ev.find(e => e.e === 'skill')?.len === 8, 'Pierce III: the target for the full hit, the two behind it in the line for 70% (the arrow on 8 m past its target), not the one beside', pr.dmg.join(' '));
  T.set('larrow', 1, 'rain'); ok(p.gems.larrow[1] == null, 'one gem that shapes the shot per skill (Pierce holds off the set-aside Rain)', T.denied().at(-1)); T.unset('larrow', 0);
  T.set('larrow', 0, 'rain'); const rn = T.cast('larrow'); ok(near(rn.dmg[0], base * 3 * 0.45, 0.01) && near(rn.dmg[3], base * 3 * 0.45, 0.01) && rn.dmg[1] === 0 && rn.ev.find(e => e.e === 'skill')?.shape === 'rain', 'Rain III: three waves of 45% on everything within 2.5 m of the target', rn.dmg.join(' '));
  T.unset('larrow', 0); T.set('larrow', 0, 'salvo'); const sv = T.cast('larrow'); ok(near(sv.dmg[0], base * 3 * 0.55, 0.01) && sv.dmg[1] === 0 && near(9999 - p.mp, ACTIVE.larrow.mana * SALVO.mana, 0.02), 'Salvo III: three arrows of 55%, 25% more mana', `${sv.dmg[0]} vs ${base}, mana ${(9999 - p.mp).toFixed(2)}`);
  T.unset('larrow', 0); T.set('larrow', 0, 'blast'); const bl = T.cast('larrow'); ok(bl.dmg[0] === base && near(bl.dmg[3], base * 0.6, 0.01) && near(bl.dmg[1], base * 0.6, 0.01) && bl.dmg[2] === 0 && bl.ev.some(e => e.e === 'blast' && e.r === 3), 'Blast III: 60% to those within 3 m of the hit', bl.dmg.join(' '));
  T.set('larrow', 1, 'chain'); const cb = T.cast('larrow'); ok(cb.ev.filter(e => e.e === 'blast').length === 1 && cb.ev.filter(e => e.e === 'arc' && e.b).length === 3, 'Chain III beside Blast: one blast (a leap is not a direct hit), three leaps', `blasts ${cb.ev.filter(e => e.e === 'blast').length}, arcs ${cb.ev.filter(e => e.e === 'arc').length}`);
  T.unset('larrow', 0); const ch = T.cast('larrow'); ok(ch.dmg[0] === base && near(ch.dmg[3], base * 0.85, 0.01) && near(ch.dmg[1], base * 0.85 ** 2, 0.01) && near(ch.dmg[2], base * 0.85 ** 3, 0.01), 'Chain III: leaps to the nearest, then on, 85% weaker each', ch.dmg.join(' '));
  T.set('larrow', 0, 'blast');
  // Charge: a burst in the skill's element (lightning Shocks twice, frost freezes)
  T.unset('larrow', 0); T.unset('larrow', 1); T.set('larrow', 0, 'charge'); let cr = null; for (let i = 0; i < 40 && !cr; i++) { for (const f of foes) f.fx = null; const c = T.cast('larrow'); if (c.ev.some(e => e.e === 'charge')) cr = c; }
  ok(cr && near(cr.dmg[3], base * CHARGE.share, 0.01) && near(cr.dmg[1], base * CHARGE.share, 0.01) && cr.ev.find(e => e.e === 'charge').el === 'lightning' && foes[3].fx?.shock?.n === 2 && !(foes[3].fx?.frz > 0), 'Charge III on Lightning Arrow: a lightning charge bursts 80% on those within 3.4 m and Shocks them twice', cr ? cr.dmg.join(' ') + ' ' + JSON.stringify(foes[3].fx).slice(0, 60) : 'no charge in 40 casts');
  T.unset('larrow', 0); T.socket('iceshot', 1); T.set('iceshot', 0, 'charge'); cr = null; for (let i = 0; i < 40 && !cr; i++) { for (const f of foes) f.fx = null; const c = T.cast('iceshot'); if (c.ev.some(e => e.e === 'charge')) cr = c; }
  ok(cr && cr.ev.find(e => e.e === 'charge').el === 'frost' && foes.some(f => f.fx?.frz > 0), 'Charge III on Ice Shot: an ice crystal that freezes (planted on whichever hit lands first, a shard\'s too)', cr ? foes.map(f => f.fx?.frz > 0 ? 'frozen' : 'not').join(' ') : 'no charge in 40 casts');
  T.unset('iceshot', 0); let crys = 0; for (let i = 0; i < 30; i++) if (T.cast('iceshot').ev.some(e => e.e === 'charge')) crys++; ok(crys === 0, 'Ice Shot alone grows no crystal (30 casts)');
  // Potency: the skill's own status, stronger, by its element
  T.set('larrow', 0, 'potency'); for (const f of foes) f.fx = null; T.cast('larrow'); ok(foes[0].fx?.shock?.n === 1, 'Potency III on Lightning Arrow: the hit Shocks', JSON.stringify(foes[0].fx).slice(0, 60)); T.unset('larrow', 0);
  T.socket('venom', 1); for (const f of foes) f.fx = null; T.cast('venom'); const st0 = foes[0].fx?.psn?.length; T.set('venom', 0, 'potency'); for (const f of foes) f.fx = null; T.cast('venom');
  ok(st0 === 2 && foes[0].fx?.psn?.length === 3, 'Potency III on Venom Shot: one more stack of poison', `${st0} -> ${foes[0].fx?.psn?.length}`);
  T.socket('explode', 1); const at = { x: foes[0].x, z: foes[0].z }; for (const f of foes) f.fx = null; T.cast('explode', at); const dps0 = foes[0].fx?.ign?.dps; T.set('explode', 0, 'potency'); for (const f of foes) f.fx = null; T.cast('explode', at); const dps1 = foes[0].fx?.ign?.dps;
  ok(dps0 > 0 && near(dps1, dps0 * 2, 0.02), 'Potency III on Explosive Arrow: burns twice as hot', `${dps0} -> ${dps1}`);
  const frz0 = ACTIVE.iceshot.imbue.frz; ACTIVE.iceshot.imbue.frz = 0; let fr = 0; for (let i = 0; i < 30; i++) { for (const f of foes) f.fx = null; T.cast('iceshot'); if (foes[0].fx?.frz > 0) fr++; } const fr0 = fr;
  T.set('iceshot', 0, 'potency'); fr = 0; for (let i = 0; i < 40; i++) { for (const f of foes) f.fx = null; T.cast('iceshot'); if (foes[0].fx?.frz > 0) fr++; } ACTIVE.iceshot.imbue.frz = frz0;
  ok(fr0 === 0 && fr > 0, 'Potency III on Ice Shot: freezes a chilled enemy now and then (30%)', `${fr0} -> ${fr} of 40`); T.unset('iceshot', 0);
  T.socket('power', 1); const pi = T.gem('potency'); sim.handle('p1', { t: 'gem', op: 'set', s: 'power', i: pi, k: 0 }); ok(p.inv[pi] && !p.gems.power?.[0], 'Potency does nothing on a skill without an element: refused', T.denied().at(-1));
  // Tempo: a skill without a cooldown ramps up cast in a row; one with is shortened by the other skills cast
  T.set('larrow', 0, 'tempo'); for (const f of foes) f.fx = null; /* (fx cleared: a frozen enemy takes 30% more) */ const r1 = T.cast('larrow').dmg[0], r2 = T.cast('larrow').dmg[0], r3 = T.cast('larrow').dmg[0]; for (let i = 0; i < 60; i++) { T.hold(); sim.tick(TICK); } const r4 = T.cast('larrow').dmg[0];
  ok(near(r1, base, 0.01) && near(r2, base * 1.08, 0.01) && near(r3, base * 1.16, 0.01) && near(r4, base, 0.01), 'Tempo III on Lightning Arrow: +8% a cast in a row, back to normal after a pause', [r1, r2, r3, r4].map(x => (x / base).toFixed(2)).join(' '));
  T.unset('larrow', 0); T.socket('rod', 1); T.set('rod', 0, 'tempo'); p.cds.rod = 8; sim.fire(p, 'larrow', foes[0], null); sim.fire(p, 'larrow', foes[0], null); ok(near(p.cds.rod, 6, 0.01), 'Tempo III on Storm Rod: two other casts shorten its cooldown by 2 s', `${p.cds.rod}`); T.unset('rod', 0);
  T.socket('rod', 1); const i = T.gem('pierce'); sim.handle('p1', { t: 'gem', op: 'set', s: 'rod', i, k: 0 }); ok(p.inv[i] && !p.gems.rod?.[0], 'a shape gem does nothing on a zone: refused', T.denied().at(-1));
  const j = T.gem('brutality'); sim.handle('p1', { t: 'gem', op: 'set', s: 'rod', i: j, k: 0 }); ok(p.gems.rod?.[0]?.base === 'gem_brutality', 'a stat gem still goes on a zone');
  T.set('larrow', 0, 'rain'); const save = sim.serialize(p); save.gems.larrow[0] = genGem('rain', 3); save.gems.rod = [genGem('pierce', 2), null];
  save.gems.larrow[1] = { ...genGem('charge', 3), base: 'gem_crystal', name: 'Crystal Gem' }; save.inv[save.inv.indexOf(null)] = { ...genGem('potency', 2), base: 'gem_ember', name: 'Ember Gem' };   // gem kinds that no longer exist
  const sim2 = new Sim(); const q = sim2.addPlayer('p2', 'T', 0, 'archer', save); ok(q.gems.larrow?.[0]?.base === 'gem_rain' && !q.gems.rod && q.inv.some(it => it?.base === 'gem_pierce'), 'a saved gem that does not fit its skill goes to the bag');
  ok(q.gems.larrow?.[1]?.base === 'gem_charge' && q.gems.larrow[1].g === 3 && q.inv.some(it => it?.base === 'gem_potency' && it.g === 2) && !q.inv.some(it => it?.base === 'gem_ember'), 'old gem kinds in a save become what replaced them (Crystal -> Charge, Ember -> Potency)');
}
// ---- the signature gems (shared/gems.js): each fits one skill and remakes it
{ const T = setup([[0, 8], [1.3, 4.5], [-1.3, 11.5], [2, 8]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { blizzard: 10, meteor: 10, vault: 10, nova: 10, gas: 10 }); sim.recalc(p);   // f0 midway between a Tether pair of rods at 5 and 11 m, a decoy by each rod (struck instead of f0; 1.3 m off the line, out of the tether's 0.9), f3 2 m off the line
  const run = (n, keep = true) => { const ev = []; for (let i = 0; i < n; i++) { if (keep) T.hold(); sim.tick(TICK); ev.push(...sim.snapshot().ev); } return ev; }, reset = () => { T.fix(); p.S.elDmg = {}; for (const f of foes) { f.hp = f.maxHp; f.fx = null; f.pull = null; } p.cds = {}; sim.zones.splice(0); }, taken = i => foes[i].maxHp - foes[i].hp, d = f => Math.hypot(f.x - p.x, f.z - p.z);
  const place = (...at) => { at.forEach(([x, z], i) => { foes[i].home = { x: p.x + x, z: p.z + z }; }); T.hold(); };
  // the fit: one skill each
  T.socket('larrow', 1); const ti = T.gem('tether'); sim.handle('p1', { t: 'gem', op: 'set', s: 'larrow', i: ti, k: 0 }); ok(p.inv[ti] && !p.gems.larrow?.[0], 'a Tether gem fits Storm Rod only: refused on Lightning Arrow', T.denied().at(-1));
  // Tether: two rods at a time, a line of lightning between them
  T.socket('rod', 1); const rods = () => sim.zones.filter(z => z.k === 'rod'), rodAt = z => { reset(); sim.handle('p1', { t: 'cast', s: 'rod', x: p.x, z: p.z + z }); return run(16); };
  rodAt(3); p.cds = {}; sim.handle('p1', { t: 'cast', s: 'rod', x: p.x, z: p.z + 12 }); run(16); ok(rods().length === 1, 'Storm Rod alone: the second rod replaces the first');
  const rodImb = ACTIVE.rod.imbue; ACTIVE.rod.imbue = {};   // (its own arcs off: they would land on anyone)
  T.set('rod', 0, 'tether'); rodAt(11); for (const f of foes) f.hp = f.maxHp; const tv = run(48); ACTIVE.rod.imbue = rodImb; const rodZ = rods().map(z => (z.z - p.z).toFixed(1)).join(' ');
  const nT = tv.filter(e => e.e === 'tether').length, strike = 100 * skillMult('rod', 5);
  ok(rods().length === 2 && nT > 0 && near(taken(0), nT * strike * 0.4, 0.01) && taken(3) === 0, 'Tether III: one cast plants two rods, the second 6 m back; the line between them hits the enemy midway for 40% of a strike each pulse, not the one 2 m off it', `rods ${rods().length} at ${rodZ} m, tethers ${nT}, midway ${taken(0)} vs ${(nT * strike * 0.4).toFixed(1)}, beside ${taken(3)}`);
  // Mantle: the Blizzard round the archer, following them, freezing sooner
  T.socket('blizzard', 1); T.set('blizzard', 0, 'mantle'); reset(); place([1, 1], [0, 20], [0, 21], [0, 22]); sim.handle('p1', { t: 'cast', s: 'blizzard', x: p.x, z: p.z + 10 }); run(8);
  const bz = sim.zones.find(z => z.k === 'blizzard'); ok(bz?.on && bz.follow === 'p1' && Math.hypot(bz.x - p.x, bz.z - p.z) < 0.01 && bz.freezeAfter === 1.6, 'Mantle III: the Blizzard opens on the archer, not where they aimed, freezing after 1.6 s', bz ? `at ${Math.hypot(bz.x - p.x, bz.z - p.z).toFixed(2)} m, freezeAfter ${bz.freezeAfter}` : 'no blizzard');
  p.x += 1; foes[0].home.x += 1; run(2); ok(bz.x === p.x && bz.z === p.z, 'it keeps over the archer as they move');
  run(14); const frzEarly = foes[0].fx?.frz > 0; run(12); ok(!frzEarly && foes[0].fx?.frz > 0, 'an enemy inside freezes after 1.6 s (not yet at 1.2 s)', `early ${frzEarly}, frozen ${foes[0].fx?.frz > 0}`);
  // Shower: five smaller meteors round the spot
  T.socket('meteor', 1); const aft = ACTIVE.meteor.after, mImb = ACTIVE.meteor.imbue; ACTIVE.meteor.after = undefined; ACTIVE.meteor.imbue = {}; reset();   /* (no burning ground, no burns: the hits alone) */ place([0, 7.5], [0, 20], [0, 21], [0, 22]); const at = { x: foes[0].home.x, z: foes[0].home.z };
  const m0 = T.cast('meteor', at); run(10); const mb = taken(0); ok(mb > 0 && m0.ev.find(e => e.e === 'skill')?.pts == null, 'Meteor Arrow alone: one meteor', `${mb}`);
  T.set('meteor', 0, 'shower'); reset(); const sh = T.cast('meteor', at); run(16); const pts = sh.ev.find(e => e.e === 'skill')?.pts;
  ok(pts?.length === 5 && near(taken(0), mb * 5 * 0.8, 0.02), 'Shower III: five meteors of 80%, all on the enemy at the spot', `${pts?.length} meteors, ${taken(0)} vs ${(mb * 2).toFixed(1)}`);
  ACTIVE.meteor.after = aft; ACTIVE.meteor.imbue = mImb; reset(); T.cast('meteor', at); run(16); ok(sim.zones.filter(z => z.k === 'fire').length === 1, 'one patch of burning ground under the first meteor');
  // Comet: the vault lands in a burst of fire
  T.socket('vault', 1); reset(); const x0 = p.x, z0 = p.z; place([0, 7], [0, 13], [0, 20], [0, 21]); sim.handle('p1', { t: 'cast', s: 'vault', x: p.x, z: p.z + 6 }); run(16);
  const landed = Math.hypot(p.x - x0, p.z - z0 - 6) < 0.3; ok(landed && taken(0) === 0, 'Flame Vault alone: the landing hurts no one', `landed ${landed}, ${taken(0)}`); p.x = x0; p.z = z0;
  const vImb = ACTIVE.vault.imbue; ACTIVE.vault.imbue = {};   // (the burst measured without its burn: how many burn ticks fall inside the run varies with the landing's tick)
  T.set('vault', 0, 'comet'); reset(); sim.handle('p1', { t: 'cast', s: 'vault', x: p.x, z: p.z + 6 }); const lv = run(16); const want = skillMult('vault', 5) / ACTIVE.vault.mult * 1.2 * 100, hitC = taken(0), farC = taken(1); p.x = x0; p.z = z0;
  ACTIVE.vault.imbue = vImb; reset(); sim.handle('p1', { t: 'cast', s: 'vault', x: p.x, z: p.z + 6 }); run(16);   // (again with its burn: alight)
  ok(near(hitC, want, 0.02) && foes[0].fx?.ign && farC === 0 && lv.some(e => e.e === 'land' && e.r === COMET.r && e.el === 'fire'), 'Comet III: 120% weapon damage (at the vault\'s rank) within 3 m of the landing, alight; 7 m off, nothing', `${hitC} vs ${want.toFixed(1)}, ign ${!!foes[0].fx?.ign}, far ${farC}; hits ${JSON.stringify(lv.filter(e => e.e === 'hit').map(e => [e.id, e.dmg, e.dot || '']))}`); p.x = x0; p.z = z0;   // (the hits listed: it read 293 instead of 262 twice in a row on 23 Nov 2026, then 262 again; the gear the setup rolls is the suspect)
  // Vortex: the nova drags them in first (nothing holds them in place for this one)
  p.x = 0; p.z = 4;   // (an open spot: from the spawn itself, a wall east of it sometimes stood between the archer and the one 6.5 m east, so the nova's drag never saw it)
  T.socket('nova', 1); reset(); place([0, 6.5], [6.5, 0], [0, 12], [-6.5, 0]); foes[3].def = { ...foes[3].def, boss: true }; sim.handle('p1', { t: 'cast', s: 'nova' }); run(14, false);
  ok(foes.every((f, i) => taken(i) === 0) && near(d(foes[0]), 6.5, 0.01), 'Frost Nova alone: those 6.5 m off are out of its 4.5 m and stay put', foes.map(f => d(f).toFixed(1)).join(' '));
  T.set('nova', 0, 'vortex'); reset(); T.hold(); sim.handle('p1', { t: 'cast', s: 'nova' }); const vv = run(7, false); const pulled = [d(foes[0]), d(foes[1]), d(foes[2]), d(foes[3])]; run(8, false);
  ok(near(pulled[0], VORTEX.at, 0.05) && near(pulled[1], VORTEX.at, 0.05) && taken(0) > 0 && taken(1) > 0 && pulled[2] > 11 && taken(2) === 0 && near(pulled[3], 6.5, 0.01) && taken(3) === 0 && vv.some(e => e.e === 'vortex' && e.r === 9), 'Vortex III: those within 9 m dragged to 1.4 m and hit; the boss and the one at 12 m untouched', `at ${pulled.map(x => x.toFixed(1)).join(' ')} m, hit ${foes.map((f, i) => taken(i)).join(' ')}`);
  foes[3].def = { ...foes[3].def, boss: false };
  // Miasma: a death in the cloud makes another cloud
  T.socket('gas', 1); T.set('gas', 0, 'miasma'); reset(); place([0, 6], [1, 6], [-1, 6], [0, 12]); for (const f of foes) { f.xp = 0; f.def = { ...f.def, noLoot: true }; }
  sim.handle('p1', { t: 'cast', s: 'gas', x: p.x, z: p.z + 6 }); run(16); const gas = () => sim.zones.filter(z => z.k === 'gas'), g0 = gas()[0]; ok(g0?.on && gas().length === 1, 'Gas Arrow: one cloud');
  const kill = i => { foes[i].hp = 1; sim.damage(foes[i], 5, p, false, 'gas'); return run(8); };
  const mv = kill(0); ok(gas().length === 2 && near(gas()[1].r, g0.r * MIASMA.r, 0.01) && near(gas()[1].mult, g0.mult, 0.001) && gas()[1].depth === 1 && gas()[1].t <= MIASMA.dur && mv.some(e => e.e === 'boom' && e.el === 'gas'), 'Miasma III: an enemy dying in the cloud leaves a cloud as strong where it stood, three quarters the size, for 3 s', `clouds ${gas().length}`);
  kill(1); kill(2); ok(gas().length === 4 && g0.kids === 2 && gas()[3].depth === 2, 'two more deaths: the first cloud\'s second child, then a child of a child (two from each cloud, two deep)', `clouds ${gas().length}, kids ${g0.kids}, depths ${gas().map(z => z.depth || 0).join(' ')}`);
  kill(3); ok(gas().length === 4, 'a death outside every cloud makes none');
  const sv = sim.serialize(p); sv.gems.larrow = [genGem('tether', 2), null]; const q2 = new Sim().addPlayer('p3', 'T', 0, 'archer', sv); ok(!q2.gems.larrow && q2.inv.some(it => it?.base === 'gem_tether'), 'a saved signature gem on the wrong skill goes to the bag');
}

// ---- Frost Trap's frozen ground, Snare, Downpour, Plague Swarm and Contagion Shot's spreading infection (24 Nov 2026)
{ const T = setup([[0, 9], [6, 9], [0, 15], [-6, 9], [0, 1.5]], { power: 1, larrow: 10, rod: 10 }); const { sim, p, foes } = T; Object.assign(p.skills, { trap: 10, rain: 10, swarm: 10, contagion: 10 }); sim.recalc(p);   // f0 at the spot 9 m out, f1 and f3 6 m either side of it (outside the rank-5 trap's 4.9 m blast and its trigger, inside a Snare's reach), f2 6 m past it, f4 by the archer
  const run = (n, keep = true) => { const ev = []; for (let i = 0; i < n; i++) { if (keep) T.hold(); sim.tick(TICK); ev.push(...sim.snapshot().ev); } return ev; };
  const reset = () => { T.fix(); p.S.elDmg = {}; for (const f of foes) { f.hp = f.maxHp; f.fx = null; f.pull = null; f.x = f.home.x; f.z = f.home.z; f.aggro = null; f.path = []; } p.cds = {}; p.atkCd = 0; p.skill = null; p.target = null; p.delayed = []; sim.zones.splice(0); sim.events.length = 0; };
  const place = (...at) => { at.forEach(([x, z], i) => { foes[i].home = { x: p.x + x, z: p.z + z }; }); T.hold(); }, taken = i => foes[i].maxHp - foes[i].hp, d = (f, q) => Math.hypot(f.x - q.x, f.z - q.z);
  const spot = { x: p.x, z: p.z + 9 }, traps = () => sim.zones.filter(z => z.k === 'trap'), ice = () => sim.zones.filter(z => z.k === 'glacial'), far = [[0, 20], [6, 9], [0, 15], [-6, 9], [0, 1.5]];
  T.socket('trap', 1); T.socket('rain', 1);
  // the trap alone: f0 on the spot springs it; the ground stays frozen 4 s, chilling and cutting whoever stands on it
  reset(); place(...far); sim.handle('p1', { t: 'cast', s: 'trap', x: spot.x, z: spot.z }); run(16); const tr = traps()[0]?.r || 0; ok(traps().length === 1 && !ice().length, 'Frost Trap set and armed, nothing sprung', `${traps().length} traps`);
  place([0, 9]); const t0 = run(6), bt = t0.find(e => e.e === 'boom' && e.el === 'frost'), hit0 = t0.find(e => e.e === 'hit' && e.id === 'f0' && !e.dot)?.dmg || 0;
  ok(bt && !bt.rearm && foes[0].fx?.frz > 0 && hit0 > 0 && traps().length === 0 && ice().length === 1 && near(ice()[0].r, tr, 0.01) && near(ice()[0].t, 4, 0.1) && taken(1) === 0 && taken(3) === 0, 'f0 steps on it: the blast, f0 frozen, the trap gone, and the ground left frozen its size for 4 s; the two 6 m off untouched', `boom ${JSON.stringify(bt)}, ice ${ice().map(z => z.r.toFixed(2) + ' m ' + z.t.toFixed(1) + ' s').join()}`);
  foes[0].fx = null; foes[0].hp = foes[0].maxHp; const g0 = run(24), cut = taken(0);
  ok(foes[0].fx?.chill && !(foes[0].fx?.frz > 0) && cut > 0 && cut < hit0 * 0.5 && g0.filter(e => e.e === 'hit' && e.id === 'f0' && !e.dot).length >= 2, 'standing on the frozen ground: chilled and cut a little each half second, not frozen again', `chill ${!!foes[0].fx?.chill}, frozen ${foes[0].fx?.frz > 0}, ${cut.toFixed(1)} vs the blast's ${hit0.toFixed(1)}`);
  run(70); ok(!ice().length, 'the frozen ground is gone after 4 s');
  // Snare: the sprung trap first drags the pack onto it
  const si = T.gem('snare'); sim.handle('p1', { t: 'gem', op: 'set', s: 'rain', i: si, k: 0 }); ok(p.inv[si] && !p.gems.rain?.[0] && /Frost Trap only/.test(T.denied().at(-1) || ''), 'a Snare gem fits Frost Trap only: refused on Toxic Rain', T.denied().at(-1));
  T.set('trap', 0, 'snare'); reset(); place(...far); foes[2].def = { ...foes[2].def, boss: true }; sim.handle('p1', { t: 'cast', s: 'trap', x: spot.x, z: spot.z }); run(16);
  place([0, 9]); const sv = run(9, false), sn = sv.find(e => e.e === 'snare'), pulled = [d(foes[1], spot), d(foes[3], spot), d(foes[2], spot), d(foes[4], spot)];
  ok(sn && sn.r === 7 && near(pulled[0], SNARE.at, 0.05) && near(pulled[1], SNARE.at, 0.05) && pulled[2] > 5 && pulled[3] > 7 && sv.some(e => e.e === 'boom' && e.el === 'frost') && taken(1) > 0 && taken(3) > 0 && foes[1].fx?.frz > 0 && foes[3].fx?.frz > 0 && taken(2) === 0 && taken(4) === 0, 'Snare III: f0 springs it, the two 6 m off are dragged to 0.9 m and caught in the blast, frozen; the boss 6 m past it stays (it only walks); the one by the archer is out of its 7 m', `pulled to ${pulled.map(x => x.toFixed(1)).join(' ')} m; hit ${foes.map((f, i) => taken(i).toFixed(0)).join(' ')}`);
  foes[2].def = { ...foes[2].def, boss: false }; T.unset('trap', 0);
  // Downpour: twice the waves, each a share, following the enemy nearest the spot; every wave of Toxic Rain is announced as it falls
  const rimb = ACTIVE.rain.imbue; ACTIVE.rain.imbue = {}; reset(); place([0, 9], [20, 20], [20, -20], [-20, 20], [0, 1.5]);
  const r0 = T.cast('rain', spot); run(10); const rb = taken(0), w0 = r0.ev.filter(e => e.e === 'wave');
  ok(rb > 0 && w0.length === 3 && w0.every(e => e.s === 'rain' && e.x === +spot.x.toFixed(2) && e.n < 3), 'Toxic Rain alone: three waves on the spot, each announced to the client as it falls', `${w0.length} waves, ${rb.toFixed(0)}`);
  T.set('rain', 0, 'downpour'); reset(); T.cast('rain', spot); run(20); const rd = taken(0);
  ok(near(rd, rb * DOWNPOUR.x * 0.9, 0.02) && !p.delayed.length, 'Downpour III: six waves of 90%', `${rd.toFixed(0)} vs ${(rb * 1.8).toFixed(0)}`);
  reset(); sim.handle('p1', { t: 'cast', s: 'rain', x: spot.x, z: spot.z }); const ev1 = run(8); place([6, 9]); const ev2 = run(46), wx = ev2.filter(e => e.e === 'wave').map(e => e.x - p.x);
  ok(ev1.some(e => e.e === 'wave' && e.x === +spot.x.toFixed(2)) && wx.length === 5 && wx.every(x => near(x, 6, 0.01)) && taken(0) > rb * 1.5, 'its rain follows f0 when it moves 6 m aside after the first wave: the other five fall on it', `waves at ${wx.map(x => x.toFixed(2)).join(' ')} m aside; ${taken(0).toFixed(0)} vs the plain rain's ${rb.toFixed(0)}`);
  T.unset('rain', 0); ACTIVE.rain.imbue = rimb;
  // Plague Swarm: the arrow carries the swarm to the target; it bites twice a second, poisoning; its prey dead, it flies to the next; gone after 8 s
  reset(); place([0, 9], [3, 9], [0, 15], [-20, 20], [0, 1.5]); for (const f of foes) { f.xp = 0; f.def = { ...f.def, noLoot: true }; }
  sim.handle('p1', { t: 'cast', s: 'swarm', id: 'f0' }); const sw = run(50), swarm = () => sim.zones.find(z => z.k === 'swarm'), bites = ev => ev.filter(e => e.e === 'bite').length, b1 = bites(sw), zs = sw.find(e => e.e === 'zone' && e.k === 'swarm');
  ok(swarm() && swarm().hunt === 'f0' && b1 >= 4 && b1 <= 5 && taken(0) > 0 && foes[0].fx?.psn?.length >= 3 && taken(1) === 0 && zs && near(zs.x, foes[0].x, 0.01) && near(zs.z, foes[0].z, 0.01), 'Plague Swarm at f0: the swarm opens on it, four or five bites in 2.5 s, poison stacking with each; the one 3 m off untouched', `${b1} bites, ${foes[0].fx?.psn?.length} stacks, ${taken(0).toFixed(0)}; opened at ${zs?.x}, ${zs?.z} (f0 at ${foes[0].x.toFixed(2)}, ${foes[0].z.toFixed(2)})`);
  foes[0].hp = 1; sim.damage(foes[0], 5, p, false, 'swarm'); const sw2 = run(30), moved = sw2.filter(e => e.e === 'zmove').length;
  ok(foes[0].hp <= 0 && swarm()?.hunt === 'f1' && moved >= 3 && bites(sw2) >= 1 && taken(1) > 0 && near(d(swarm(), foes[1]), swarm().r * 0.5, 0.2), 'its prey dead, it flies to the one 3 m off (zmove events on the way) and feeds on it', `hunt ${swarm()?.hunt}, ${moved} moves, ${bites(sw2)} bites, ${swarm() ? d(swarm(), foes[1]).toFixed(2) : '-'} m off it`);
  run(100); ok(!swarm(), 'gone after 8 s');
  ok(gemFits('rot', 'swarm', 'poison', 'swarm') && !gemFits('multiply', 'swarm', 'poison', 'swarm') && !gemFits('shatter', 'swarm', 'poison', 'swarm'), 'a Rot gem fits it (its bites deal more by the poison on the enemy), no arrow gem, no other element\'s');
  // Contagion Shot: three stacks, and the infection spreads while the enemy lives: every 1.5 s a stack to the nearest enemy within 5 m
  reset(); place([0, 9], [2, 9], [0, 15], [-20, 20], [0, 1.5]); const cs = T.cast('contagion'), st = foes[0].fx?.psn?.length, inf = foes[0].fx?.infect;
  ok(st === 3 && inf?.t > 4 && cs.ev.some(e => e.e === 'fx' && e.k === 'infect' && e.id === 'f0') && !foes[1].fx?.psn, 'Contagion Shot: three stacks of poison and the infection on the target, none on the one 2 m off yet', `${st} stacks, infect ${JSON.stringify(inf)}`);
  const ce = run(20), sp1 = ce.find(e => e.e === 'spread'), top = Math.max(...(foes[0].fx?.psn || []).map(s => s.dps));
  ok(sp1 && sp1.id === 'f0' && sp1.to === 'f1' && foes[1].fx?.psn?.length === 1 && near(foes[1].fx.psn[0].dps, top, 0.01) && taken(1) > 0, 'a second and a half on: its strongest stack jumps to the one 2 m off, as a fresh stack', `${JSON.stringify(sp1)}; f1 ${foes[1].fx?.psn?.length} stack(s) at ${foes[1].fx?.psn?.[0]?.dps.toFixed(1)} dps vs ${top.toFixed(1)}`);
  run(30); ok(foes[1].fx?.psn?.length === 2 && !foes[2].fx?.psn, 'and again 1.5 s later; the one 6 m off never', `f1 ${foes[1].fx?.psn?.length}, f2 ${foes[2].fx?.psn?.length || 0}`);
}
// ---- a dev server's test stock: Mira sells both sockets and every gem for DEV_PRICE gold; a real server sells none of it
{ const T = setup(); const { sim, p } = T; const M = VENDORS.find(v => v.id === 'herbalist'); p.zone = 'town'; p.x = M.x + 1; p.z = M.z; p.gold = 100;
  const POTS = POTION_TIERS.length * 2, list = devStock(), buy = i => sim.handle('p1', { t: 'inv', op: 'buy', v: 'herbalist', i });
  ok(list.length === Object.keys(GEMS).length * GRADE_CAP + 2 && list.every(it => buyPrice(it) === DEV_PRICE), `the test stock: ${list.length} items at ${DEV_PRICE} gold`);
  buy(POTS); buy(POTS + 2 + GRADE_CAP - 1);   // a Gem Socket I, then Brutality at the highest grade in play
  ok(p.gold === 100 - 2 * DEV_PRICE && p.inv.some(it => it?.base === 'socket1') && p.inv.some(it => it?.base === 'gem_brutality' && it.g === GRADE_CAP), `bought a Gem Socket I and a Brutality ${GRADES[GRADE_CAP - 1]} from Mira for 10 gold each`, 'gold ' + p.gold);
  buy(POTS + list.length); ok(p.gold === 80, 'past the end of the stock: nothing');
  sim.dev = false; buy(POTS + 3); ok(p.gold === 80 && !p.inv.some(it => it?.base === 'gem_brutality' && it.g === 2), 'a real server sells no test stock');
  sim.dev = true; p.x += 10; buy(POTS + 3); ok(p.gold === 80, 'not from afar');
  p.x -= 10; buy(0); ok(p.gold === 80 - POTION_TIERS[0].price.hp_potion && p.inv.some(it => it?.base === 'hp_potion'), 'her bottles still sell as before');
}
console.log(bad ? `${bad} check(s) failed` : 'all gem checks passed'); process.exit(bad ? 1 : 0);
