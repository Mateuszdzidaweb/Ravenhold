// Combat: skills, attacks, damage (armour, resistances, elemental blows), the archer tree's effects, Legendary effects, statuses.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { DUNGEONS } from '../dungeon.js';
import { LEGENDARIES, OURO, RUNES, greyMul, isGear, rollLoot } from '../items.js';
import { walkable } from '../path.js';
import { ACTIVE, MASTERY, POINT_RANKS, STAMINA, SWARM, TALENT, WAYS, aimOf, armourDR, rankReq, rankTier, skillMult, skillRadius } from '../skills.js';
import { bookDrops } from '../books.js';
import { addToRecord, recordKill } from '../records.js';
import { RIFT } from '../rift.js';
import { PARTY } from './party.js';
import { SUNDER, CONCUSSION, AFTERSHOCK, CHARGE_W } from '../gems.js';   // the warrior's gems (26 Nov 2026)
import { CHAIN, CHARGE, CHARGE_IMB, ECHO_DELAY, FRENZY, LOW_LIFE, NO_GEMS, PIERCE_W, POTENCY, RAIN, SALVO, TEMPO, TETHER, SHOWER, COMET, VORTEX, MIASMA, SHATTER, WILDFIRE, OVERLOAD, CLUSTER, SINGULARITY, MINEFIELD, FUSE, BALLISTA, SNARE, DOWNPOUR } from '../gems.js';
import { QUAKE_ECHO } from '../skills.js';
const GEAR_FREEZE = 1.5;   // seconds frozen by gear's chance to Freeze on Hit (9 Dec 2026; a frost skill's freeze is TALENT.chill.freeze, 2.5)
import { ARROW_KINDS, PLAYER_CC, BAR_KEYS, COLOSSUS, ELEM_K, MARK_ARC, MATRON_SHIELD, NO_PROC, RESPAWN, SRC_EL, dist, rankOf, rnd } from './common.js';

function runeHitMultiplier(player, target, source) {
  const gear = player.S.leg;
  if (source === 'atk' && gear.runebound_gloves) {
    player.runeHits = ((player.runeHits || 0) + 1) % RUNES.basicHits;
    if (!player.runeHits) return 1 + RUNES.basicPercent / 100;
  }
  if (gear.runebound_bow && ACTIVE[source] && dist(player, target) >= RUNES.distance) {
    return 1 + RUNES.skillPercent / 100;
  }
  return 1;
}

function recoverRuneStamina(player, time) {
  if (player.hp <= 0 || player.hp >= player.maxHp * RUNES.lowLife / 100) return;
  if (player.runeStaminaAt > time || player.st >= player.maxSt) return;
  player.st = Math.min(player.maxSt, player.st + RUNES.stamina);
  player.runeStaminaAt = time + RUNES.staminaCooldown;
}

export class CombatPart {
  // ------------------------------------------------------------ skills
  learn(p, s) {
    const S = ACTIVE[s]; if (!S || S.cls !== p.cls || p.skillPts <= 0 || (S.path && !p.skills[s])) return;
    const next = (p.skills[s] || 0) + 1; if (next > POINT_RANKS || p.level < rankReq(s, next)) return;   // (points go up to M1; from there it takes skill books: readBook, items.js)
    p.skills[s] = next; p.skillPts--; p.dirty = true;
    if (next === POINT_RANKS) { if (p.mem?.[s] > next) p.skills[s] = p.mem[s]; this.events.push({ e: 'skillup', id: p.id, s, r: p.skills[s] }); }   // mastered (after a tree reset: back to the M it had reached)
    if (next === 1) { const free = BAR_KEYS.find(k => !p.bar[k]); if (free) p.bar[free] = s; }
    this.qEvent(p, 'learn');
  }
  cast(p, m) {
    const s = m.s, S = ACTIVE[s], rank = p.skills[s]; if (!S || !rank) return;
    if ((p.cds[s] || 0) > 0) return;
    if (!this.serpent(p) && (p.S.bloodMagic ? p.hp <= S.mana * (p.S.manaCost ?? 1) : p.mp < S.mana * (p.S.manaCost ?? 1))) { this.events.push({ e: 'nomana', id: p.id }); return; }   // (Spellweaver: cheaper; The Ouroboros: free; Blood Magic: paid in life, never the last of it)
    p.target = null; p.skill = null; p.skillPos = null; p.portal = null; p.pickup = null;
    const aim = aimOf(s);
    if (aim === 'self') return this.fire(p, s, null, null);
    if (aim === 'ground') {
      if (S.kind === 'zone' && p.G?.[s]?.mantle) return this.fire(p, s, null, { x: p.x, z: p.z });   // a Mantle gem's Blizzard: round the archer, wherever they aimed
      // a spot on the ground; sent an enemy instead (or nothing), aim where that enemy (or your target) stands
      let x = +m.x, z = +m.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) { let t = this.ents.get(m.id || p.lastTarget); if (!this.canHurt(p, t)) t = this.nearestFoe(p, S.range + 2); if (!t) return this.events.push({ e: 'deny', id: p.id, msg: 'No target' }); x = t.x; z = t.z; }
      if (S.kind === 'vault') { const dx = x - p.x, dz = z - p.z, k = Math.min(1, S.range / (Math.hypot(dx, dz) || 1)); return this.fire(p, s, null, { x: p.x + dx * k, z: p.z + dz * k }); }
      p.skill = s; p.skillPos = { x, z }; return;
    }
    // no target given, or it's gone: the nearest creature in reach that is fighting
    let t = this.ents.get(m.id || p.lastTarget); if (!this.canHurt(p, t)) t = this.nearestFoe(p, this.skillRange(p, s) + 2);
    if (!t) return this.events.push({ e: 'deny', id: p.id, msg: 'No target' });
    p.skill = s; p.target = t.id; p.repathT = 0;
  }
  // the nearest foe in reach for a skill cast at nothing: only creatures already fighting (18 Nov 2026, the user: auto-target
  // only attacking enemies; a calm one has to be clicked), or a player in PvP
  // The Ouroboros (the Legendary ring) awake on a player: its window of free skills
  serpent(p) { return !!(p.S?.leg?.ouroboros && p.buffs?.some(b => b.s === 'ouro')); }
  nearestFoe(p, r) { let best = null, bd = r; for (const t of this.ents.values()) { if (!this.canHurt(p, t) || (t.kind !== 'player' && !t.aggro)) continue; const d = dist(p, t); if (d < bd) { bd = d; best = t; } } return best; }
  skillRange(p, s) { const S = ACTIVE[s]; if (aimOf(s) === 'ground' || S.kind === 'charge') return S.range; if (S.kind === 'fissure') return S.len * 0.7;   /* (Fault Line: cast from up to 7 m) */ /* (charge: Shield Charge runs from that far) */ return p.S.ranged || S.kind === 'multishot' || S.kind === 'barrage' ? p.S.range : p.S.range; }
  // attacks a second, now (Deadly Momentum, the passive tree: 15% faster if you moved in the last second, 10% slower if not)
  apsNow(p) { return p.S.momentum ? p.S.aps * (this.time - (p.movedAt ?? -9) <= 1 ? 1.25 : 0.9)   /* Deadly Momentum (1.15 until 17 Dec 2026) */ : p.S.aps; }
  rollHit(p, mult) { const crit = Math.random() * 100 < p.S.crit, lucky = p.S.luckyHit > 0 && Math.random() * 100 < p.S.luckyHit;   // Lucky Strike (passive tree): double damage
    return { dmg: rnd(p.S.dmgMin, p.S.dmgMax) * mult * (crit ? p.S.critMulti / 100 : 1) * (lucky ? 2 : 1), crit }; }
  // the passive tree's playstyle nodes on an attack or a single arrow (18 Nov 2026): Twin Shot (a second arrow at another enemy
  // nearby, or a second blow in melee) and Piercing Shots (on through the target to the next enemy behind it; in melee, one beside it)
  attackExtras(p, t, h, t0, src, mult = 1) {
    const S = p.S, roll = c => c > 0 && Math.random() * 100 < c;
    if (roll(S.twinCh)) {
      if (S.ranged) { let o = null, bd = 6; for (const e of this.ents.values()) if (e !== t && e.zone === t.zone && this.canHurt(p, e)) { const d = dist(e, t); if (d < bd && dist(p, e) <= S.range) { bd = d; o = e; } }
        const tt = o || t; this.events.push({ e: 'shoot', id: p.id, tid: tt.id, w: S.weapon, el: p.mastery?.[0], twin: 1 }); p.hitQ.push({ t: t0 + 0.12, tid: tt.id, ...this.rollHit(p, mult), any: true, src }); }
      else p.hitQ.push({ t: t0 + 0.2, tid: t.id, ...this.rollHit(p, mult), src });
    }
    if (roll(S.pierceCh)) {
      let o = null, bd = S.ranged ? 8 : 2.6;
      if (S.ranged) { const a = Math.atan2(t.x - p.x, t.z - p.z), sa = Math.sin(a), ca = Math.cos(a);
        for (const e of this.ents.values()) { if (e === t || e.zone !== t.zone || !this.canHurt(p, e)) continue; const dx = e.x - t.x, dz = e.z - t.z, along = dx * sa + dz * ca; if (along > 0 && along < bd && Math.abs(dx * ca - dz * sa) < 1.0) { bd = along; o = e; } } }
      else for (const e of this.ents.values()) { if (e === t || e.zone !== p.zone || !this.canHurt(p, e)) continue; const d = dist(e, p); if (d < bd) { bd = d; o = e; } }
      if (o) p.hitQ.push({ t: t0 + (S.ranged ? bd / 32 : 0.05), tid: o.id, dmg: h.dmg * (S.ranged ? 0.7 : 0.5), crit: h.crit, any: true, src: 'pierce' });
    }
  }
  hitTargets(p, cx, cz, radius, arcDir = null) {
    const out = [];
    for (const t of this.ents.values()) {
      if (!this.canHurt(p, t)) continue; const d = Math.hypot(t.x - cx, t.z - cz); if (d > radius) continue;
      if (arcDir != null) { const a = Math.atan2(t.x - p.x, t.z - p.z); let da = Math.abs(((a - arcDir + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (da > 1.2 && d > 1.0) continue; }
      out.push(t);
    }
    return out;
  }
  // o.free: an Echo gem's recast (no mana, no cooldown, not counted, no echo of its own)
  fire(p, s, t, pos, o = {}) {
    const S = ACTIVE[s], rank = rankOf(p, s), G = p.G?.[s] || NO_GEMS; let mult = (o.mult ?? skillMult(s, rank) * G.dmg) * (p.S?.leapDmg && (S.kind === 'leap' || S.kind === 'vault' || S.kind === 'charge') ? 1 + p.S.leapDmg / 100 : 1), ov = false; const from = o.from || p;   // (Pounce: leaps and charges, passive tree)   // (o.from, o.mult: a Ballista gem's turret firing the skill from its own spot, for its share: zonePulse)
    // the transform gems (shared/gems.js): a Shape gem changes how a shot is loosed (shaped, shapedShot); cast numbers this
    // cast for its Strike gems (once a cast); q0: where its hits start in the queue
    const shaped = G.shape && (S.kind === 'single' || S.kind === 'cone') ? G.shape : null, lined = G.shape === 'pierce' && (S.kind === 'multishot' || S.kind === 'barrage'), cast = p.castN = (p.castN || 0) + 1, q0 = p.hitQ.length;   // (lined: a Pierce gem on Forked Volley or Hail Barrage, each arrow a line)
    // the skill's gems (shared/gems.js): Overcharge doubles every nth cast; Echo queues a free recast; Frenzy stacks attack speed
    if (!o.free && G !== NO_GEMS) {
      if (G.nth) { const N = p.gemN ||= {}; N[s] = (N[s] || 0) + 1; if (N[s] % G.nth === 0) { ov = true; mult *= 2; } }
      if (G.echo && S.kind !== 'leap' && S.kind !== 'vault' && Math.random() < G.echo) (p.echoQ ||= []).push({ t: ECHO_DELAY, s, tid: t?.id, x: pos?.x, z: pos?.z });
      if (G.frenzy) { const b = p.buffs.find(b => b.s === 'frenzy'); if (b) { b.n = Math.min(FRENZY.max, b.n + 1); b.t = FRENZY.dur; b.stats.asPct = G.frenzy * b.n; } else p.buffs.push({ s: 'frenzy', t: FRENZY.dur, n: 1, stats: { asPct: G.frenzy } }); this.recalc(p); }
      // Tempo on a skill without a cooldown: cast in a row (within TEMPO.window s), it ramps up, TEMPO.max times
      if (G.tempoRamp && !S.cd) { const T = p.tempo ||= {}, r = T[s], n = r && this.time - r.at <= TEMPO.window ? Math.min(TEMPO.max, r.n + 1) : 1; T[s] = { n, at: this.time }; mult *= 1 + G.tempoRamp * (n - 1); }
    }
    // Tempo on another skill with a cooldown: this cast shortens it
    if (!o.free) for (const s2 in p.G || {}) if (s2 !== s && p.G[s2].tempoCd && ACTIVE[s2]?.cd && p.cds[s2] > 0) p.cds[s2] = Math.max(0, p.cds[s2] - p.G[s2].tempoCd);
    const cost = o.free || this.serpent(p) ? 0 : S.mana * (p.S.manaCost ?? 1) * G.mana; if (p.S.bloodMagic) { p.hp = Math.max(1, p.hp - cost); p.lastHurt = this.time; } else p.mp -= cost;   // The Ouroboros awake: skills are free
    if (cost && p.S.leg?.ouroboros && (p.ouroMp = (p.ouroMp || 0) + cost) >= OURO.mana) {   // ...and every OURO.mana spent wakes it
      p.ouroMp = 0; p.buffs.push({ s: 'ouro', t: OURO.dur, stats: {} }); this.events.push({ e: 'fx', id: p.id, k: 'ouro' }); }
    if (!o.free) { p.cds[s] = (S.cd || 0.25) * (1 - (p.S.cdr || 0) / 100) * (S.cd ? G.cd : 1); p.atkCd = 1 / this.apsNow(p) * (S.cd ? 1 : G.cast); } p.dirty = true;   // Spellweaver, Quickened Mind (passive tree); Haste (gem)
    if (p.kind === 'player') this.qEvent(p, 'cast');
    const ev = { e: 'skill', id: p.id, s };
    const learnedRank = p.skills[s] || 0;
    const look = rankTier(learnedRank);
    if (look) {
      ev.mt = look;
      const archerPath = S.cls === 'archer' && (S.el === 'fire' || S.el === 'poison' || S.el === 'lightning');
      if (S.el === 'frost' || archerPath) {
        ev.rank = learnedRank;
      }
    }
    if (t) ev.tid = t.id; if (pos) { ev.x = +pos.x.toFixed(2); ev.z = +pos.z.toFixed(2); } if (ov) ev.ov = 1; if (o.free) ev.echo = 1;
    if (shaped || lined) { ev.shape = shaped || 'pierce'; if (ev.shape === 'pierce') ev.len = G.len; }   // for the client's effects (len: how far past its target a piercing arrow flies)
    if (G.twin && t && (S.kind === 'single' || S.kind === 'cone' || S.kind === 'pierce')) ev.twin = 1;   // a Multiply gem's second arrow (the client's phantom)
    if (G.comet) ev.comet = 1;   // a Comet gem's Flame Vault: the client trails flame through the leap
    const returning = G.ret && t && (S.kind === 'single' || S.kind === 'cone' || S.kind === 'pierce'); if (returning) ev.ret = 1;   // a Return gem (shared/gems.js): the arrow flies back (returnFlight below; the client draws it)
    if (G.ballista && !o.from) {   // a Ballista gem (shared/gems.js): the cast plants a ballista a step ahead of the archer instead, which fires the skill from there at the nearest enemy every BALLISTA.gap s (zonePulse: fire with o.from and o.mult); one at a time (spawnZone)
      ev.ballista = 1; this.events.push(ev); const a = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.rot, bx = p.x + Math.sin(a) * 0.9, bz = p.z + Math.cos(a) * 0.9, ok = walkable(this.grids[p.zone], bx, bz);
      this.spawnZone(p, s, ok ? bx : p.x, ok ? bz : p.z, mult * G.ballista, 0.35, { k: 'ballista', r: BALLISTA.range, dur: Math.max(BALLISTA.dur, S.cd || 0), tick: Math.max(BALLISTA.gap, (S.cd || 0) / BALLISTA.cdShots) }); return; }   /* (17 Dec 2026) a skill with a cooldown: BALLISTA.cdShots shots a cooldown (the turret stays the cooldown), not one every 0.6 s */
    if (o.from) this.events.push({ e: 'bshot', id: p.id, s, tid: t?.id, zid: o.zid, x: +o.from.x.toFixed(2), z: +o.from.z.toFixed(2), ...(ev.twin && { twin: 1 }), ...(ev.ret && { ret: 1 }) }); else this.events.push(ev);   // (a ballista's shot: drawn from the turret, not the archer)
    const travel = t => p.S.ranged ? dist(from, t) / 32 : S.windup ?? 0.25;   // (windup: a warrior's heavy blow lands after the draw-back, 30 Nov 2026)
    if (S.kind === 'single') { if (shaped) this.shapedShot(p, s, t, mult, G, shaped, travel(t), cast, from); else { if (S.execute && t.hp < t.maxHp * (S.execute.below + G.headsman)) mult *= 1 + S.execute.bonus;   /* Execute: double against an enemy that low (a Headsman gem raises the line); stun, conc, sunder: Shield Bash and its Concussion gem, a Sunder gem, applied as the hit lands (sim.js) */
      if (p.kind === 'player') this.huntMark(p, s, t);   // (Power Shot marks the party's quarry: party.js)
      const h = this.rollHit(p, mult); p.hitQ.push({ t: travel(t), tid: t.id, ...h, any: p.S.ranged || true, src: s, ...(S.stun && { stun: S.stun * (1 + G.concussion), conc: G.concussion ? CONCUSSION.r : 0 }), ...(G.sunder && { sunder: G.sunder }) }); if (p.kind === 'player') this.attackExtras(p, t, h, travel(t), s, mult); if (returning) this.returnFlight(p, from, t, mult * G.ret, s, travel(t)); } }
    else if (S.kind === 'buff') { p.buffs = p.buffs.filter(b => b.s !== s); const k = 1 + S.per * (rank - 1), buff = { s, t: S.dur * G.zoneDur, d: S.dur * G.zoneDur, stats: Object.fromEntries(Object.entries(S.buff).map(([a, v]) => [a, Math.round(v * k)])), imb: S.imbue, ward: S.ward, leech: S.leech }; const hp0 = p.maxHp; p.buffs.push(buff); this.recalc(p); if (p.maxHp > hp0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp - hp0);   // (a Shield Wall: its extra life comes with it)
      if (G.beacon) { const to = [];   // a Beacon gem (shared/gems.js): the buff also covers every ally within G.beacon m (the other players in the zone it can't hurt), as long and as strong (the 'beacon' event draws it)
        for (const q of this.ents.values()) if (q !== p && q.kind === 'player' && q.hp > 0 && q.zone === p.zone && !this.canHurt(p, q) && dist(p, q) <= G.beacon) { q.buffs = q.buffs.filter(b => b.s !== s); q.buffs.push({ ...buff, stats: { ...buff.stats }, from: p.id }); this.recalc(q); to.push(q.id); }
        this.events.push({ e: 'beacon', id: p.id, s, r: G.beacon, to }); } else if (p.kind === 'player') this.rally(p, s, buff); }   // (War Cry rallies the party: party.js)
    else if (S.kind === 'fork') {
      // the arrow hits its target, then forks to the nearest others (Lightning Arrow) or jumps on from enemy to enemy (Chain Lightning)
      const t0 = travel(t), hit = new Set([t.id]); let from = t, k = S.share;
      p.hitQ.push({ t: t0, tid: t.id, ...this.rollHit(p, mult), any: true, src: s });
      for (let i = 0; i < S.forks + (p.S.chains || 0); i++) {
        let best = null, bd = S.reach;
        for (const o of this.ents.values()) if (!hit.has(o.id) && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, from); if (d < bd) { bd = d; best = o; } }
        if (!best) break; hit.add(best.id);
        p.hitQ.push({ t: t0 + 0.08 * (S.chain ? i + 1 : 1), tid: best.id, ...this.rollHit(p, mult * k), any: true, src: 'chain', arc: from.id, bolt: S.bolt });
        if (S.chain) { from = best; k *= S.share; }
      }
    } else if (S.kind === 'cone') {
      const t0 = travel(t);
      const a = Math.atan2(t.x - p.x, t.z - p.z);
      const cone = S.cone;
      const reach = S.reach * G.area;
      const burst = S.burst * G.area;
      ev.aim = a;
      if (G.area !== 1) ev.area = G.area;
      if (shaped) this.shapedShot(p, s, t, mult, G, shaped, t0, cast, from); else { p.hitQ.push({ t: t0, tid: t.id, ...this.rollHit(p, mult), any: true, src: s }); if (returning) this.returnFlight(p, from, t, mult * G.ret, s, t0); }   // (Ice Shot's crystal: the Charge gem's since 21 Nov 2026, strikeGems; a Return gem: the arrow back, the shards stay)
      for (const o of this.ents.values()) {
        if (o === t || !this.canHurt(p, o)) continue; const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz); if (d > Math.max(reach, burst) || d < 0.01) continue;
        const da = Math.abs(((Math.atan2(dx, dz) - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d <= burst || (d <= reach && da < cone)) p.hitQ.push({ t: t0 + d / 40, tid: o.id, ...this.rollHit(p, mult * S.share), any: true, src: s, mult: mult * S.share });
      }
    } else if (S.kind === 'fissure') {   // Fault Line (Earthbreaker, 6 Dec 2026): the slam lands after the windup and a crack runs out along the aim, hitting each enemy in its way as it gets there (36 m/s, pierceLine); a Long Fault gem runs it further
      ev.len = +(S.len * (1 + G.faultLen) * this.quakeK(p)).toFixed(1); this.pierceLine(p, t, ev.len, S.width, mult, s, (S.windup ?? 0.3) - 0.15);
    } else if (S.kind === 'pierce') {
      ev.len = S.len * G.area;
      this.pierceLine(p, t, S.len * G.area, S.width, mult, s, 0, from);   // passes through every enemy in a line towards the target
      if (returning) { const L = S.len * G.area, a = Math.atan2(t.x - from.x, t.z - from.z); this.returnFlight(p, from, { x: from.x + Math.sin(a) * L, z: from.z + Math.cos(a) * L }, mult * G.ret, s, 0.15 + L / 36); }   // a Return gem: back from the end of the line
      if (S.el === 'fire') { const D = p.dg && this.dungeons.get(p.dg), a = Math.atan2(t.x - from.x, t.z - from.z), sa = Math.sin(a), ca = Math.cos(a); if (D?.ob) for (const B of DUNGEONS[D.key].braziers) { const dx = B.x - p.x, dz = B.z - p.z, along = dx * sa + dz * ca; if (along > 0 && along < S.len && Math.abs(dx * ca - dz * sa) < S.width + 0.6) this.fireAt(p, B.x, B.z, 0); } }   // a burning arrow through a brazier lights it
    } else if (S.kind === 'zone') {
      const dly = G.mantle ? 0.2 : Math.hypot(pos.x - p.x, pos.z - p.z) / 30 + 0.2;
      if (G.minefield && S.zone.k === 'trap') { const a0 = Math.random() * Math.PI * 2, r = skillRadius(s, rank) * MINEFIELD.r;   // a Minefield gem (shared/gems.js): G.minefield smaller traps on a ring round the spot, each springing on its own (a smaller trigger), G.mineShare of the hit; spawnZone keeps that many
        const near = this.hitTargets(p, pos.x, pos.z, MINEFIELD.seek).filter(o => !o.def?.boss).sort((u, v) => Math.hypot(u.x - pos.x, u.z - pos.z) - Math.hypot(v.x - pos.x, v.z - pos.z));   /* (17 Dec 2026) the mines go down by the enemies nearest the spot, the rest on the ring */
        for (let i = 0; i < G.minefield; i++) { const a = a0 + i / G.minefield * Math.PI * 2, o = near[i]; this.spawnZone(p, s, o ? o.x : pos.x + Math.sin(a) * MINEFIELD.ring, o ? o.z : pos.z + Math.cos(a) * MINEFIELD.ring, mult * G.mineShare, dly + i * 0.05, { ...S.zone, r, trigger: MINEFIELD.trigger, rearm: MINEFIELD.rearm }); } }   // (rearm: each mine springs twice, zonePulse)
      else if (s === 'blizzard' || s === 'gas' || s === 'rod') {
        this.spawnZone(p, s, pos.x, pos.z, mult, dly, S.zone, { rank: learnedRank });
      } else {
        this.spawnZone(p, s, pos.x, pos.z, mult, dly);
      }
      if (G.tether && S.zone.k === 'rod') {
        const dx = p.x - pos.x, dz = p.z - pos.z;
        const fraction = Math.min(1, TETHER.gap / (Math.hypot(dx, dz) || 1));
        const x = pos.x + dx * fraction, z = pos.z + dz * fraction;
        this.spawnZone(p, s, x, z, mult * TETHER.rod2, dly + 0.15, S.zone, { rank: learnedRank });
      }
    }
    else if (S.kind === 'orb') { // Ball Lightning drifts from the archer towards the target
      const a = Math.atan2(t.x - p.x, t.z - p.z), v = S.zone.speed;
      this.spawnZone(p, s, p.x + Math.sin(a), p.z + Math.cos(a), mult, 0.15, S.zone, {
        rank: learnedRank,
        vx: Math.sin(a) * v,
        vz: Math.cos(a) * v,
        ...(G.singularity && { sg: G.singularity * G.area }),
      });
    }
    else if (S.kind === 'swarm') {
      this.spawnZone(p, s, t.x, t.z, mult, travel(t), S.zone, { hunt: t.id, held: 0, rank: learnedRank });
    }
    else if (S.kind === 'selfAoe') {
      const hits = (S.hits || 1) + (G.cyclone || 0), r = S.radius * G.area * (S.el === 'quake' ? this.quakeK(p) : 1); let who = this.hitTargets(p, p.x, p.z, r, S.arc && !G.widearc ? p.rot : null), t0 = S.windup ?? 0.22;   // (cyclone, widearc: the warrior's Whirlwind and Cleave gems)
      if (G.vortex) { who = this.vortex(p, r, G.vortex * G.area); t0 += VORTEX.t; }   // a Vortex gem (Frost Nova): the enemies around are dragged in first, and the nova bursts on all of them
      for (let i = 0; i < hits; i++) for (const e of who) p.hitQ.push({ t: t0 + i * 0.25 + (S.wave ? dist(p, e) / S.wave : 0), tid: e.id, ...this.rollHit(p, mult), any: true, src: s, ...(S.stun && i === 0 && { stun: S.stun + G.impale }) });   // (stun: Ground Slam's stagger, Spire Wave's (an Impale gem: longer); wave: Spire Wave's spikes reach each enemy at S.wave m/s)
      if (S.wave) ev.r = +r.toFixed(1);   // (the client's ring of spikes, as far as it reaches)
      if (S.erupt) { const E = S.erupt; (p.delayed ||= []).push({ t: t0 + E.delay, x: p.x, z: p.z, r: E.r * G.area * this.quakeK(p), mult: mult * E.mult * (1 + G.deepTremor), src: s, prime: 0, cast, fx: 'erupt' }); }   // Tremor: the ground erupts again where it fell (a Deep Tremor gem: harder)
      if (G.aftershock) p.delayed = (p.delayed || []).concat([{ t: t0 + AFTERSHOCK.delay, x: p.x, z: p.z, r, mult: mult * G.aftershock, src: s, prime: 0, cast }]);   // an Aftershock gem: a second tremor over the same ground
    } else if (S.kind === 'groundAoe') {
      const hits = S.hits || 1, d0 = S.melee ? 0 : Math.hypot(pos.x - p.x, pos.z - p.z) / 30;   // (melee: the warrior's slams at a spot, no arrow's flight)
      if (S.pulses) {
        ev.r = S.radius * G.area;
        ev.flight = d0;
        p.delayed ||= [];
        S.pulses.forEach((pulse, index) => {
          p.delayed.push({
            t: d0 + S.delay + index * S.gap,
            x: pos.x, z: pos.z, r: ev.r * pulse.scale,
            mult: mult * pulse.share, src: s, prime: index === 0, cast,
          });
        });
      } else if (s === 'explode' || s === 'meteor') {
        ev.r = S.radius * G.area;
        ev.flight = d0;
      }
      if (S.el === 'quake') {   // Earthbreaker's slams at a spot (6 Dec 2026): Molten Rift (molten ground after it: a Magma gem's longer) and Titan's Fall (the maul's stun, then S.shocks aftershocks: a Cataclysm gem's more)
        const r = S.radius * G.area * this.quakeK(p), t1 = S.delay ?? 0.2, after = S.after && { ...S.after, r: S.after.r * this.quakeK(p), dur: S.after.dur + G.magma };   // (spawnZone adds the Reach gem's area itself)
        (p.delayed ||= []).push({ t: t1, x: pos.x, z: pos.z, r, mult, src: s, after, prime: 1, cast, fx: S.big ? 'maul' : 'rift', ...(S.stun && { stun: S.stun }) });
        if (S.shocks) for (let i = 0; i < S.shocks.n + G.cataclysm; i++) p.delayed.push({ t: t1 + (i + 1) * S.shocks.gap, x: pos.x, z: pos.z, r: r * 0.9, mult: mult * S.shocks.mult, src: s, prime: 0, cast, fx: 'erupt' });
        ev.r = +r.toFixed(1);
      } else if (!S.pulses) {
      if (G.shower && S.big) {   // a Shower gem (Meteor Arrow): G.shower smaller meteors, the first on the spot, the rest on a ring round it, SHOWER.gap s apart; the ground burns under the first; ev.pts for the client
        const a0 = Math.random() * Math.PI * 2, pts = [];
        for (let i = 0; i < G.shower; i++) { const a = a0 + (i - 1) / (G.shower - 1) * Math.PI * 2, x = i ? pos.x + Math.sin(a) * SHOWER.ring : pos.x, z = i ? pos.z + Math.cos(a) * SHOWER.ring : pos.z; pts.push([+x.toFixed(2), +z.toFixed(2)]);
          p.delayed = (p.delayed || []).concat([{ t: d0 + (S.delay ?? 0.2) + i * SHOWER.gap, x, z, r: S.radius * SHOWER.r * G.area, mult: mult * G.showerShare, src: s, after: i ? undefined : S.after, prime: i ? 0 : 1, cast }]); }
        ev.pts = pts;
      } else if (G.cluster && hits === 1 && !S.big) {   // a Cluster gem (Explosive Arrow): G.cluster bomblets, the first on the spot, the rest on a ring round it, CLUSTER.gap s apart, each CLUSTER.r of the radius for G.clusterShare of the hit; ev.pts for the client
        const a0 = Math.random() * Math.PI * 2, pts = [];
        for (let i = 0; i < G.cluster; i++) { const a = a0 + (i - 1) / (G.cluster - 1) * Math.PI * 2, x = i ? pos.x + Math.sin(a) * CLUSTER.ring : pos.x, z = i ? pos.z + Math.cos(a) * CLUSTER.ring : pos.z; pts.push([+x.toFixed(2), +z.toFixed(2)]);
          p.delayed = (p.delayed || []).concat([{ t: d0 + (S.delay ?? 0.2) + i * CLUSTER.gap, x, z, r: S.radius * CLUSTER.r * G.area, mult: mult * G.clusterShare, src: s, after: i ? undefined : S.after, prime: i ? 0 : 1, cast }]); }
        ev.pts = pts;
      } else { const n = G.downpour ? hits * DOWNPOUR.x : hits, m = G.downpour ? mult * G.downpour : mult; let tid;   // a Downpour gem (shared/gems.js): twice the waves for a share each, following the enemy nearest the spot (tid: sim.js recentres each wave on it)
        if (G.downpour) { let bd = S.radius * G.area + 1; for (const o of this.hitTargets(p, pos.x, pos.z, bd)) { const d = Math.hypot(o.x - pos.x, o.z - pos.z); if (d < bd) { bd = d; tid = o.id; } } }
        for (let i = 0; i < n; i++) p.delayed = (p.delayed || []).concat([{ t: d0 + (S.delay ?? 0.2) + i * 0.35, x: pos.x, z: pos.z, r: S.radius * G.area, mult: m, src: s, after: i === n - 1 ? S.after : undefined, prime: 1, cast, ...(hits > 1 && { wave: i, tid, rank: learnedRank }) }]); }
      }   // prime, cast: a wave's first hit works the Strike gems (sim.js); wave: each wave of Toxic Rain is announced to the client as it falls ('wave', sim.js)
    } else if (S.kind === 'leap' || S.kind === 'vault') {
      const g = this.grids[p.zone]; let tx = pos.x, tz = pos.z; if (!walkable(g, tx, tz)) { tx = p.x; tz = p.z; }
      if (S.kind === 'vault') this.spawnZone(p, s, p.x, p.z, mult); // fire where you stood
      const comet = S.kind === 'vault' && G.comet;   // a Comet gem (shared/gems.js): you land in a burst of fire, G.comet of weapon damage within COMET.r m, the skill's ignite (sim.js, the landing)
      p.leap = { fx: p.x, fz: p.z, tx, tz, t: 0, dur: 0.55, mult: comet ? mult / S.mult * G.comet : mult, r: comet ? COMET.r * G.area : S.radius || 0, stun: G.shockwave || 0, ...(comet && { src: s, imb: S.imbue, el: S.el }) }; p.path = []; p.target = null; p.rot = Math.atan2(tx - p.x, tz - p.z);
    } else if (S.kind === 'charge') {   // Shield Charge (the warrior, 26 Nov 2026): a dash at the enemy; the hit and a stun on arrival, enemies run through take S.share (a Trample gem: the full hit, stunned too). The run is the leap's (sim.js), its arrival chargeLand
      const g = this.grids[p.zone], d = dist(p, t), a = Math.atan2(t.x - p.x, t.z - p.z), run = Math.max(0, Math.min(d - 1.1, S.range)); let tx = p.x + Math.sin(a) * run, tz = p.z + Math.cos(a) * run;
      for (let k = run; k > 0 && !walkable(g, tx, tz); k -= 0.5) { tx = p.x + Math.sin(a) * k; tz = p.z + Math.cos(a) * k; }
      if (!walkable(g, tx, tz)) { tx = p.x; tz = p.z; }
      p.leap = { fx: p.x, fz: p.z, tx, tz, t: 0, dur: Math.max(0.12, Math.min(0.5, run / 18)), mult, r: 0, src: s, charge: 1, tid: t.id, stun: S.stun, share: G.trample ? 1 : S.share, stunAll: G.trampleStun || 0 }; p.path = []; p.target = null; p.rot = a;
    } else if (S.kind === 'multishot') {
      // Forked Volley (20 Nov 2026, the user: too strong, two arrows instead of a fan of five; then: no splitting off sideways
      // to enemies far apart, only to ones close together, and one enemy can take both): the first arrow at the target; each
      // other at the nearest enemy within S.reach m of the target and within S.cone (radians) of his aim that no arrow is
      // aimed at yet; with none, at the target too
      const n = S.arrows + (p.S.extraArrows || 0) + G.proj, base = Math.atan2(t.x - p.x, t.z - p.z), aimed = [t];   // the Huntsman's set adds an arrow
      ev.to = [];
      for (let i = 1; i < n; i++) {
        let best = null, bd = S.reach;
        for (const e of this.ents.values()) { if (aimed.includes(e) || !this.canHurt(p, e)) continue; const d = dist(e, t);
          if (d < bd && dist(p, e) < p.S.range && Math.cos(Math.atan2(e.x - p.x, e.z - p.z) - base) > Math.cos(S.cone)) { bd = d; best = e; } }
        aimed.push(best || t); ev.to.push((best || t).id);
      }
      aimed.forEach((e, i) => { const m = i >= n - G.proj ? mult * G.twin : mult; if (lined) this.pierceLine(p, e, dist(p, e) + G.len, PIERCE_W, m, s, 0, p, G.pierceRest || 1); else p.hitQ.push({ t: dist(p, e) / 32, tid: e.id, ...this.rollHit(p, m), any: true, src: s }); });   // (loosed together; a Multiply gem's extra arrow for its share; a Pierce gem: each a line on through its enemy)
    } else if (S.kind === 'barrage') {
      // Hail Barrage: the arrows go round the target and the (up to three) nearest enemies within S.spread m of it, the target
      // first (all on the target when it's alone); ev.to: each arrow's enemy, for the client
      const pool = [t]; if (S.spread) { const near = []; for (const o of this.ents.values()) if (o !== t && this.canHurt(p, o) && dist(o, t) <= S.spread) near.push(o); near.sort((x, y) => dist(x, t) - dist(y, t)); pool.push(...near.slice(0, 3)); }
      ev.to = [];
      for (let i = 0; i < S.arrows + G.proj; i++) { const e = pool[i % pool.length], m = i >= S.arrows ? mult * G.twin : mult; ev.to.push(e.id); if (lined) this.pierceLine(p, e, dist(p, e) + G.len, PIERCE_W, m, s, i * 0.09, p, G.pierceRest || 1); else p.hitQ.push({ t: dist(p, e) / 32 + i * 0.09, tid: e.id, ...this.rollHit(p, m), any: true, src: s, splash: S.splash }); }   // splash: on those next to it (sim.js); a Multiply gem's extra hailstone for its share; a Pierce gem: each a line on through its enemy (no splash)
    }
    if (S.snare) {
      for (let index = q0; index < p.hitQ.length; index++) {
        const hit = p.hitQ[index];
        if (hit.src !== s || hit.tid !== t.id || hit.ret) continue;
        hit.snare = true;
        break;
      }
    }
    for (let i = q0; i < p.hitQ.length; i++) { const h = p.hitQ[i]; if (h.src === s && !h.arc && !h.ret) { h.prime = 1; h.cast = cast; h.mult ??= mult; } }   // (not a Return gem's second strikes)
    // a Multiply gem's extra arrow on a single shot, a cone or a line: 0.12 s behind the first, for its share of the hit (a Pierce
    // gem's or a piercing skill's second arrow flies the same line); on Forked Volley and Hail Barrage it is one more of theirs (above)
    if (G.twin && t && (S.kind === 'single' || S.kind === 'cone' || S.kind === 'pierce')) {
      if (shaped === 'pierce') this.pierceLine(p, t, dist(p, t) + G.len, PIERCE_W, mult * G.twin, s, 0.12, p, G.pierceRest || 1);
      else if (S.kind === 'pierce') this.pierceLine(p, t, S.len * G.area, S.width, mult * G.twin, s, 0.12);
      else p.hitQ.push({ t: travel(t) + 0.12, tid: t.id, ...this.rollHit(p, mult * G.twin), any: true, src: s });
    }
  }
  // a Shape gem's shot (shared/gems.js): the skill's main hit loosed as a line through everything in its way (Pierce), as a
  // rain of arrows on the target's spot (Rain: ground waves, sim.js) or as three quick arrows (Salvo); the skill's extras (a
  // cone's shards, its statuses, a bloom) stay as they are
  shapedShot(p, s, t, mult, G, shape, t0, cast, from = p) {   // from: where the arrow is loosed (a Ballista gem's turret)
    const S = ACTIVE[s];
    if (shape === 'pierce') { const L = dist(from, t) + G.len, h = this.pierceLine(p, t, L, PIERCE_W, mult, s, 0, from, G.pierceRest || 1); if (h && p.kind === 'player') this.attackExtras(p, t, h, t0, s, mult);   // (on through the target and G.len m past it)
      if (G.ret) { const a = Math.atan2(t.x - from.x, t.z - from.z); this.returnFlight(p, from, { x: from.x + Math.sin(a) * L, z: from.z + Math.cos(a) * L }, mult * G.ret, s, 0.15 + L / 36); } }   // a Return gem: back from the end of the line
    else if (shape === 'rain') for (let i = 0; i < G.waves; i++) (p.delayed ||= []).push({ t: t0 + RAIN.delay + i * RAIN.gap, x: t.x, z: t.z, r: RAIN.r, mult: mult * G.share, src: s, prime: 1, cast });
    else if (shape === 'salvo') for (let i = 0; i < G.salvo; i++) { const h = this.rollHit(p, mult * G.share); p.hitQ.push({ t: t0 + i * SALVO.gap, tid: t.id, ...h, any: true, src: s, mult: mult * G.share }); if (!i && p.kind === 'player') this.attackExtras(p, t, h, t0, s, mult * G.share); }
  }
  // Earthbreaker (6 Dec 2026): the Stoneblood mastery's larger slams; Bedrock Roar's aftershock, once for each cast of an Earthbreaker
  // skill, where its first hit landed (sim.js calls this with each prime hit), p.S.quakeEcho % of the hit, QUAKE_ECHO.delay s later
  quakeK(p) { return 1 + (p.S?.quakeArea || 0) / 100; }
  quakeEcho(p, t, h) { if (!p.S?.quakeEcho || ACTIVE[h.src]?.el !== 'quake' || p.echoCast === h.cast) return; p.echoCast = h.cast;
    (p.delayed ||= []).push({ t: QUAKE_ECHO.delay, x: t.x, z: t.z, r: QUAKE_ECHO.r, mult: (h.mult || 1) * p.S.quakeEcho / 100, src: h.src, prime: 0, fx: 'echo' }); }
  pierceLine(p, t, len, width, mult, s, t0 = 0, from = p, rest = 1) {   /* rest: a Pierce gem's share for everything but the target (17 Dec 2026) */   // hits every enemy in a line from `from` (the archer, or a Ballista gem's turret) towards t, len m long and width m wide, in the order the arrow (loosed t0 s on) reaches them; returns the target's hit
    const a = Math.atan2(t.x - from.x, t.z - from.z), sa = Math.sin(a), ca = Math.cos(a); let ht = null;
    for (const o of this.ents.values()) { if (!this.canHurt(p, o)) continue; const dx = o.x - from.x, dz = o.z - from.z, along = dx * sa + dz * ca, off = Math.abs(dx * ca - dz * sa);
      if (along > 0 && along < len && off < width) { const h = { t: t0 + 0.15 + along / 36, tid: o.id, ...this.rollHit(p, o === t ? mult : mult * rest), any: true, src: s }; p.hitQ.push(h); if (o === t) ht = h; } }
    return ht;
  }
  // a skill's direct hit landed (sim.js: the hits fire() marked prime, and a ground wave's first): its Strike gems (shared/gems.js).
  // Chain: the cast's first hit leaps on to the nearest enemies, each leap weaker, drawn as a bolt (lightning) or a streak in
  // the element's colour (the 'arc' event); Charge: once a cast, a charge planted on the enemy bursts a moment later in the
  // skill's element (a delayed ground hit: it freezes for frost, else a status, CHARGE_IMB); Blast: every hit bursts on the
  // enemies round it. None trigger from another gem's hits.
  strikeGems(p, t, h) {
    const G = p.G?.[h.src]; if (!G || !(G.chain || G.charge || G.blast || G.fuse)) return; const el = ACTIVE[h.src]?.el || null;
    if (G.fuse && t.hp > 0) { const F = (t.fx ||= {}).fuse ||= { n: 0, dmg: 0, by: p.id, src: h.src }; if (F.n < FUSE.max) { F.n++; F.dmg += h.dmg * G.fuse; } F.t = FUSE.delay; F.by = p.id; F.src = h.src; this.events.push({ e: 'fx', id: t.id, k: 'fuse', n: F.n, el: ACTIVE[h.src]?.el || null }); }   // a Fuse gem (shared/gems.js): a fuse planted, the clock restarted (tickStatus bursts them: fuseBurst)
    if (G.chain && p.chainCast !== h.cast) { p.chainCast = h.cast; const hit = new Set([t.id]); let from = t, k = G.chainShare;
      for (let i = 0; i < G.chain; i++) {
        let best = null, bd = CHAIN.reach;
        for (const o of this.ents.values()) if (!hit.has(o.id) && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, from); if (d < bd) { bd = d; best = o; } }
        if (!best) break; hit.add(best.id);
        p.hitQ.push({ t: 0.08 * (i + 1), tid: best.id, ...this.rollHit(p, h.mult * k), any: true, src: h.src, arc: from.id, bolt: el === 'lightning' ? 1 : 0, el: el || 'plain' });   // el: the client's streak colour ('plain': no element)
        from = best; k *= G.chainShare; } }
    if (G.charge && p.chargeCast !== h.cast && Math.random() * 100 < G.charge) { p.chargeCast = h.cast;   // (src: the skill's, so its own statuses come with the burst too)
      (p.delayed ||= []).push({ t: CHARGE.delay, x: t.x, z: t.z, r: CHARGE.r, mult: h.mult * CHARGE.share, src: h.src, frz: el === 'frost' ? CHARGE.frz : 0, imb: CHARGE_IMB[el] || null });
      this.events.push({ e: 'charge', id: p.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: CHARGE.r, d: CHARGE.delay, el }); }
    if (G.blast) { for (const o of this.hitTargets(p, t.x, t.z, G.blastR)) if (o !== t && o.zone === t.zone) this.damage(o, h.dmg * G.blast, p, false, h.src);
      this.events.push({ e: 'blast', id: p.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), el, r: G.blastR }); }
  }
  // an Echo gem's queued recasts (fire pushed them): the same skill at the same target or spot, for free
  tickEcho(p, dt) {
    for (let i = p.echoQ.length - 1; i >= 0; i--) { const q = p.echoQ[i]; q.t -= dt; if (q.t > 0) continue; p.echoQ.splice(i, 1);
      if (p.hp <= 0 || !p.skills?.[q.s]) continue; const aim = aimOf(q.s), t = q.tid ? this.ents.get(q.tid) : null;
      if (aim === 'self') this.fire(p, q.s, null, null, { free: true });
      else if (aim === 'ground') { if (q.x != null) this.fire(p, q.s, null, { x: q.x, z: q.z }, { free: true }); }
      else if (t && this.canHurt(p, t)) this.fire(p, q.s, t, null, { free: true }); }
  }
  startRoll(p, x, z) {
    if (p.rollCd > 0 || p.roll || p.leap || p.fx?.stun > 0 || p.fx?.frz > 0 || p.S.noRoll) return;   // (stunned or frozen by a creature: no rolling out; Immovable: no rolling at all)
    const rc = p.S.rollCost ?? STAMINA.roll;   // (Tumbler: cheaper)
    if (p.st < rc) { this.events.push({ e: 'nostam', id: p.id }); return; }   // winded
    p.st -= rc; p.stWait = STAMINA.delay; p.rolledAt = this.time;
    if (p.S.leg?.runebound_boots) p.st += Math.min(rc, RUNES.rollRefund);
    let dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = Math.sin(p.rot); dz = Math.cos(p.rot); d = 1; }
    p.roll = { dx: dx / d, dz: dz / d, t: 0.42 }; p.rollCd = 1.1; p.path = []; p.target = null; p.skill = null; p.rot = Math.atan2(dx, dz);
    this.events.push({ e: 'roll', id: p.id });
    if (p.S.leg?.pilgrim) p.pilgrimT = 2.9;   // the Grey Pilgrim: the next hit within 2.5 s of the roll's end
  }


  snareHit(archer, target, hit) {
    const effect = ACTIVE[hit.src].snare;
    const stacks = Math.min(effect.cap, target.fx?.psn?.length || 0);
    const damage = hit.dmg * (1 + stacks * effect.perStack);
    const before = target.hp;
    this.damage(target, damage, archer, hit.crit, hit.src);
    if (target.hp >= before || target.hp <= 0) return;
    const duration = this.stun(target, effect.duration, archer, true);
    if (!duration) return;
    this.events.push({ e: 'snare', id: target.id, t: duration, rank: archer.skills[hit.src] });
  }

  // `src` is what dealt the hit: a skill id, 'atk' for a basic attack, 'chain' for a lightning
  // chain, or 'dot:<element>' for burning and poison (which can't be dodged and ignore armour)
  damage(t, amount, by, crit, src) {
    if (t.hp <= 0) return;
    const dot = src?.startsWith('dot:') ? src.slice(4) : null, raw = amount; let frostPart = 0, firePart = 0;
    if (dot) amount = Math.max(1, amount);
    else {
      if (t.kind === 'player') {
        if (t.roll) { this.events.push({ e: 'dodge', id: t.id }); return; }
        if (t.S.evadeCh && by && by.kind !== 'player' && Math.random() * 100 < t.S.evadeCh) { this.events.push({ e: 'dodge', id: t.id, ev: 1 }); return; }   // Evasion (passive tree)
        if (t.tpCast > 0 && by) this.cancelTownPortal(t, 'hit');   // a blow breaks the portal spell
        if (t.S.block && by && by.kind !== 'player' && Math.random() * 100 < t.S.block) {
          this.events.push({ e: 'block', id: t.id });
          if (t.S.leg?.saintsruin && !(t.saintAt > this.time)) {   // Saint's Ruin: a holy shock around you, at most once a second
            t.saintAt = this.time + 1; this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'holy' });
            for (const o of this.hitTargets(t, t.x, t.z, 3)) if (o.zone === t.zone) { const h = this.rollHit(t, 1); this.damage(o, h.dmg, t, h.crit, 'holy'); }
          }
          return;
        }
        // a creature's blow can be part frost or fire (its `frost` / `fire` share): armour takes the rest, each resistance its part
        // (scaled by ELEM_K, so that with typical armour and no resistance a blow lands as hard as before)
        const mob = by && by.kind !== 'player', fr = mob ? by.def?.frost || 0 : 0, fi = mob ? by.def?.fire || 0 : 0, f = fr + fi, k = f ? ELEM_K(f) : 1;
        const phys = amount * k * (1 - f) * (1 - armourDR(t.S.armor, by?.level || 1)), cold = amount * k * fr * (1 - (t.S.res?.frost || 0) / 100), heat = amount * k * fi * (1 - (t.S.res?.fire || 0) / 100);
        amount = phys + cold + heat; frostPart = cold; firePart = heat;
        if (t.S.dr) amount *= 1 - t.S.dr / 100;   // Unbreakable (the warrior): less of everything
        if (t.S.thorns && mob && by.hp > 0 && !by.def?.still) {   // Riposte (the warrior): the attacker takes a share of his weapon damage (a Counter gem: and a stun)
          const h = this.rollHit(t, t.S.thorns / 100); this.damage(by, h.dmg, t, h.crit, 'riposte'); if (by.hp > 0 && t.G?.riposte?.counter) this.stun(by, t.G.riposte.counter, t); this.events.push({ e: 'riposte', id: t.id, to: by.id }); }
      } else amount *= 1 - armourDR(t.armor * (1 - (t.fx?.sunder?.k || 0)), by?.level || 1);   // (sunder: armour cracked by a Sunder gem)
      amount = Math.max(1, amount);
    }
    if (t.fx?.mark > 0) amount *= t.kind === 'player' ? 1.12 : 1.25; // Conductive Mark
    if (t.fx?.hunt) amount *= this.huntBonus(t, by);   // the party's quarry (Power Shot in a party: party.js)
    if (t.fx?.shock) amount *= 1 + t.fx.shock.n * (t.kind === 'player' ? TALENT.shock.pvp : TALENT.shock.per) / 100;   // Shock's stacks
    if (t.fx?.shock?.next && !dot && by?.kind === 'player') { amount *= 1 + TALENT.shock.next / 100; t.fx.shock.next = false; this.events.push({ e: 'fx', id: t.id, k: 'discharge' }); }   // a charged Shock: the next hit lands harder and spends it (9 Dec 2026)
    if (t.fx?.frz > 0 && !dot) amount *= 1 + TALENT.chill.frozenDmg / 100; // frozen solid: every hit lands harder
    if ((t.fx?.chill || t.fx?.frz > 0) && by?.mastery?.includes('frost')) amount *= 1 + MASTERY.frost.chilledDmg / 100;   // Frost Arrows (mastery): hits on chilled or frozen enemies
    const GM = !dot && by?.kind === 'player' && by.G?.[src] || null; let rotN = 0;   // the skill's gems (shared/gems.js): Executioner, Ambush; Siphon below
    if (GM) { if (GM.low && t.hp < t.maxHp * LOW_LIFE) amount *= 1 + GM.low; if (GM.cull && t.kind !== 'player' && !t.def?.boss && !t.def?.mini && t.hp - amount < t.maxHp * GM.cull) amount = Math.max(amount, t.hp);   /* a Cull gem (17 Dec 2026): a hit that leaves an enemy under GM.cull of its life finishes it */ if (GM.full && t.hp >= t.maxHp) amount *= 1 + GM.full;
      if (GM.shatter && (t.fx?.chill || t.fx?.frz > 0)) amount *= 1 + GM.shatter; if (GM.rot && t.fx?.psn) { rotN = t.fx.psn.length; amount *= 1 + GM.rot * rotN; } }   // the reaction gems (shared/gems.js): Shatter on a chilled or frozen enemy, Rot by its stacks of poison (rotN: the hit event says, for its spores)
    const el0 = dot || ACTIVE[src]?.el || SRC_EL[src] || null, el = WAYS[el0] ? null : el0; let res = t.def?.resist?.[el] || 0; // creatures that resist an element (the warrior's paths are no element)
    if (by?.kind === 'player' && by.S) {
      if (el) { res = Math.max(0, res - (by.S.elPen?.[el] || 0)); amount *= 1 + (by.S.elDmg?.[el] || 0) / 100; }   // gear: +% element damage, resistance ignored
      else if (el0 && by.S.wayDmg?.[el0]) amount *= 1 + by.S.wayDmg[el0] / 100;   // the warrior's: +% damage with one path's skills
      const L = by.S.leg;
      if (!dot && !NO_PROC.has(src) && (L?.runebound_gloves || L?.runebound_bow)) {
        amount *= runeHitMultiplier(by, t, src);
      }
      if (L?.wolfsbane && /wolf|bear|hollow_king/.test(t.kind)) amount *= 1.4;
      if (L?.pilgrim && by.pilgrimT > 0 && !dot && !NO_PROC.has(src)) { amount *= 1.5; by.pilgrimT = 0; }   // the first hit after a roll
    }
    if (res) amount *= 1 - res / 100;
    if (t.shield && t.pillars) t.shield = t.pillars.some(id => this.ents.get(id)?.hp > 0);   // (tickMatron keeps it, but not while she's frozen or stunned: her last pillar gone, it's down at once)
    if (t.shield) amount *= 1 - MATRON_SHIELD;   // the Crystal Matron behind her pillars' shield
    if (t.armour) amount *= 1 - COLOSSUS.ARMOUR;   // the Colossus in his ice armour
    if (el === 'fire' && by?.kind === 'player' && t.dg) this.fireAt(by, t.x, t.z, 1.2);   // something burning beside a brazier lights it
    if (t.fx?.widow > 0) amount *= 1.15;                       // poisoned by someone wearing Widow's Kiss
    if (t.kind === 'player' && t.shroudT > 0) amount *= 0.5;   // Nightfall
    if (t.def?.stone && !t.waves && t.hp === t.maxHp) this.scaleTo(t, by);   // a wild stone takes the level of whoever starts on it
    if (!dot && t.S?.leg?.runebound_aegis && t.hp > t.maxHp * RUNES.guardLife / 100) {
      amount *= 1 - RUNES.guardPercent / 100;
    }
    t.hp = Math.max(0, t.hp - amount); t.lastHurt = this.time;
    if (!dot && t.S?.leg?.runebound_legguards) recoverRuneStamina(t, this.time);
    if (t.def?.stone && t.hp > 0) this.stoneWaves(t, by);
    if (t.kind === 'player' && t.S.lastStand && t.hp > 0 && t.hp < t.maxHp * 0.3 && !(t.lastStandAt > this.time)) {   // Last Stand (passive tree): a quarter of your life back, once every 45 s
      t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.25); t.lastStandAt = this.time + 45; this.events.push({ e: 'laststand', id: t.id }); }
    if (!dot && t.kind === 'player' && t.S.thorns && by && by.kind !== 'player' && by.hp > 0 && src !== 'thorns') this.damage(by, amount * t.S.thorns / 100, t, false, 'thorns');   // Thorns (passive tree)
    if (t.kind === 'player' && t.S.leg?.nightfall && t.hp > 0 && t.hp < t.maxHp * 0.3 && !(t.nightAt > this.time)) {   // Nightfall: half damage for 3 s
      t.shroudT = 3; t.nightAt = this.time + 20; this.events.push({ e: 'fx', id: t.id, k: 'shroud' }); }
    if (by?.S?.leg?.hangman && t.kind !== 'player' && t.kind !== 'escort' && !t.def?.elite && t.hp > 0 && t.hp < t.maxHp * 0.15) t.hp = 0;   // Hangman's Mercy
    if (dot === 'poison' && by?.kind === 'player') { const b = by.buffs.find(b2 => b2.leech); if (b && by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + amount * b.leech); }
    // life from hits (17 Dec 2026): Battle Fury's leechPct and Berserker Rage's leech (its "hits heal you for 15%" had never been
    // wired: only Leeching Venom's poison healed); half from bosses and guardians
    if (!dot && by?.kind === 'player' && by.hp > 0 && t.kind !== 'player' && t.kind !== 'escort') { const b = by.buffs.find(b2 => b2.leech && ACTIVE[b2.s]?.el !== 'poison'), L = (by.S.leechPct || 0) / 100 + (b ? b.leech : 0);
      if (L > 0) by.hp = Math.min(by.maxHp, by.hp + amount * L * (t.def?.boss || t.def?.mini ? 0.5 : 1)); }
    if (GM?.leech && by.hp > 0 && t.kind !== 'player') by.hp = Math.min(by.maxHp, by.hp + by.maxHp * GM.leech / 100 * (t.def?.boss || t.def?.mini ? 1 / 3 : 1));   // Siphon (gem)
    if (!dot && by?.kind === 'player' && (by.S.lifeOnHit || by.S.manaOnHit)) { const k = this.serpent(by) ? OURO.perHit : 1;   // The Ouroboros awake: twice as much
      if (by.S.lifeOnHit) by.hp = Math.min(by.maxHp, by.hp + by.S.lifeOnHit * k);
      if (by.S.manaOnHit) by.mp = Math.min(by.maxMp, by.mp + by.S.manaOnHit * k); }   // Mana per Hit (19 Nov 2026)
    this.events.push(dot ? { e: 'hit', id: t.id, by: by?.id, dmg: Math.round(amount), dot } : { e: 'hit', id: t.id, by: by?.id, dmg: Math.round(amount), crit: !!crit, ...(frostPart >= 0.5 && { fp: Math.round(frostPart) }), ...(firePart >= 0.5 && { bp: Math.round(firePart) }), ...(rotN && { rot: rotN }) });   // fp / bp: how much of it was frost / fire; rot: a Rot gem's hit, by its stacks
    if (!dot && !NO_PROC.has(src) && by?.kind === 'player') this.procs(by, t, raw, amount, src, crit);
    if (!dot && t.kind === 'player' && by && by.kind !== 'player' && t.buffs.some(b => b.ward)) this.chill(by, 0.3, 2); // Frost Ward
    if (!dot && t.kind === 'player' && by && by.kind !== 'player' && by.hp > 0 && t.S.leg?.heraldveil) this.chill(by, 0.3, 2); // The Herald's Veil
    if (t.kind !== 'player' && t.kind !== 'escort' && by && !t.aggro) this.engage(t, by.id);
    if (t.hp <= 0) {
      const wasChilled = !!t.fx?.chill, f0 = t.fx;   // (f0: its statuses as it died, for the reaction gems)
      this.events.push({ e: 'die', id: t.id, by: by?.id }); t.path = []; t.state = 'dead';
      if (f0?.frz > 0 && t.kind !== 'player' && !(by?.G?.[src]?.shatter)) this.events.push({ e: 'icebreak', id: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2) });   // killed frozen: the body breaks like ice (9 Dec 2026)
      if (t.fx) this.onDeathFx(t); t.fx = null;
      if (t.kind === 'escort') return this.escortDied(t);
      if (t.kind === 'player') {
        addToRecord(t, 'deaths');
        t.deadT = 4; t.hotHp = t.hotMp = null; t.target = null; t.skill = null; t.roll = null; t.leap = null;
        for (const e of this.ents.values()) if (e.aggro === t.id) e.aggro = null;
      }
      else {
        t.respawnT = t.def.respawn || RESPAWN; t.aggro = null; if (t.dg) this.dgKill(t);
        if (by?.kind === 'escort') by = this.ents.get(by.owner); // whoever you escort fights for you
        if (by?.kind === 'player') {
          if (wasChilled && by.S.leg?.blacktide) this.shatter(by, t);   // The Black Tide
          this.killPerks(by, t, src);   // the passive tree's Bloodthirst, Shrapnel and Ricochet
          if (src === 'execute' && by.cds) { by.cds.execute = 0; const H = by.G?.execute?.headsmanMp; if (H) by.mp = Math.min(by.maxMp, by.mp + H); this.events.push({ e: 'fx', id: by.id, k: 'reset', s: 'execute' }); }   // Execute (the warrior): a kill with it ends its cooldown (a Headsman gem: and gives mana back)
          this.miasma(by, t);   // a Miasma gem's Gas Arrow: a death in the cloud makes another cloud
          this.reactKill(by, t, src, f0);   // the reaction gems: a frozen kill shatters (Shatter), a burning one passes its burn on (Wildfire)
          recordKill(by, t);
          this.partyKill(by, t);   // the experience (shared with party members near: shared/sim/party.js)
          this.questKill(by, t);
          this.bountyKill(by, t);
          if (t.def.stone) this.stoneBroken(by, t);
          // personal loot (15 Dec 2026, the user): what drops is for one player only (`own`, shared/sim/items.js dropLoot): only
          // they see it and can take it. In a party, each member near (the experience's rule, PARTY.share) has their own roll:
          // a boss or guardian (whose life grows with the party) gives every one of them its full loot; anything else gives
          // each a roll with the chance a share of its experience is worth, (1 + 0.2 (n - 1)) / n, so a party finds about as
          // much more as it earns more (the killer always rolls when alone)
          const near = this.partyNear(by), n = near.length, share = n > 1 && !t.def.boss && !t.def.mini ? (1 + PARTY.bonus * (n - 1)) / n : 1;
          for (const q of near) { if (share < 1 && Math.random() >= share) continue;
            const drops = t.def.noLoot ? [] : t.def.stone ? this.stoneLoot(q, t) : t.def.boss ? this.bossLoot(q, t) : t.def.mini ? this.miniLoot(q, t) : rollLoot(t.level, { elite: !!t.def.elite, mf: q.S.mf, gf: q.S.gf, cls: q.cls, plvl: q.kind === 'player' ? q.level : 0, dry: q.dry || 0 });
            if (q.kind === 'player' && !t.def.noLoot) drops.push(...bookDrops(t.def.stone ? 'stone' : t.def.boss ? 'boss' : t.def.mini ? 'mini' : t.def.elite ? 'elite' : 'creature', q));   // skill books (shared/books.js)
            if (q.kind === 'player') { for (const d of drops) this.retier(q, d.item); if (!t.def.noLoot && greyMul(q.level, t.level) >= 1) q.dry = drops.some(d => isGear(d.item)) ? 0 : (q.dry || 0) + 1; }   // (grey kills don't count: GREY)   // potions in their size; kills since their last piece of gear (items.js DRY)
            drops.push(...this.armouryLoot(q, t));
            drops.forEach((d, i) => { const a = i * 2.1 + Math.random() + (q === by ? 0 : 1); this.dropLoot(t.zone, t.x + Math.cos(a) * 0.9, t.z + Math.sin(a) * 0.9, { ...d, own: q.id }); }); }
          if (t.def.stone && !t.dg) this.stoneDue.push(this.time + rnd(RIFT.respawn[0], RIFT.respawn[1]));   // another Rift Stone turns up somewhere else (once, however many rolled)
        }
      }
    }
  }

  // ------------------------------------------------------------ archer skill tree: element effects and statuses
  // Every hit an archer lands can carry element effects ("imbues"): from the skill that fired it,
  // from buffs (Kindle, Storm Focus, Envenom, Stormcaller), and from mastered elements. `raw` is the
  // hit before armour (a chain meets the next enemy's armour afresh); `dealt` is after it (burns and
  // poison work from that).
  procs(p, t, raw, dealt, src, crit) {
    const S = ACTIVE[src], L = p.S.leg;
    if (crit && L?.runebound_helmet && p.hp > 0 && p.mp < p.maxMp && !(p.runeManaAt > this.time)) {
      p.mp = Math.min(p.maxMp, p.mp + RUNES.mana);
      p.runeManaAt = this.time + RUNES.manaCooldown;
    }
    if (L?.emberheart && p.S.ranged && (src === 'atk' || ARROW_KINDS.has(S?.kind)) && ++p.emberN % 4 === 0) this.fireburst(p, t, raw);   // every 4th arrow
    if (L?.sorrowmaker && crit) {   // a critical hit calls lightning down
      this.events.push({ e: 'strike', x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
      for (const o of this.hitTargets(p, t.x, t.z, 2.5)) if (o.zone === t.zone) this.damage(o, raw * 0.6, p, false, 'thunder');
    }
    if (L?.prism && crit && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02);   // The Matron's Prism
    if (L?.glacierbreaker && t.hp > 0 && t.fx?.chill && !(t.fx.frz > 0) && Math.random() < 0.2) this.freeze(t, 1, p);   // Glacierbreaker
    const GM = p.G?.[src]; if (S?.imbue) this.imbue(p, t, raw, dealt, S.imbue, GM?.status || 1, src);   // (a Lingering gem: its statuses last longer; src: a burn remembers the skill that lit it)
    if (GM?.potency && S?.el && POTENCY[S.el]) this.imbue(p, t, raw, dealt, POTENCY[S.el](GM.potency), GM?.status || 1, src);   // a Potency gem: the skill's own status, stronger (shared/gems.js)
    for (const b of p.buffs) if (b.imb) this.imbue(p, t, raw, dealt, b.imb, 1, src);
    for (const el of p.mastery) if (MASTERY[el]?.imbue) this.imbue(p, t, raw, dealt, MASTERY[el].imbue, 1, src);   // (the warrior's masteries are stats, not imbues)
    if (GM?.overload) {   // an Overload gem (shared/gems.js): the hit Shocks; at OVERLOAD.at stacks the enemy discharges on everything round it, the stacks spent
      this.imbue(p, t, raw, dealt, OVERLOAD.imb, GM.status || 1, src);
      if ((t.fx?.shock?.n || 0) >= OVERLOAD.at) { t.fx.shock = null; const to = []; for (const o of this.hitTargets(p, t.x, t.z, OVERLOAD.r)) if (o.zone === t.zone) { this.damage(o, raw * GM.overload, p, false, 'overload'); if (o !== t) to.push(o.id); }
        this.events.push({ e: 'react', k: 'overload', id: p.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: OVERLOAD.r, to: to.slice(0, 8) }); } }   // (to: the client's bolts leap to them)
    if (t.fx?.mark > 0 && src !== 'mark') this.imbue(p, t, raw, dealt, MARK_ARC); // anyone's hits on a marked enemy may arc
    const PS = p.S; if (t.hp > 0 && (PS.frzOnHit || PS.ignOnHit || PS.psnOnHit || PS.shockOnHit || PS.stunOnHit)) this.gearProcs(p, t, dealt, src);
  }
  // gear's status chances (9 Dec 2026; the affixes frzOnHit, ignOnHit, psnOnHit, shockOnHit in shared/items.js): on any hit, whatever its
  // element, the same statuses the skills give (a freeze GEAR_FREEZE s long, stun()'s and freeze()'s caps and immunities as ever)
  gearProcs(p, t, dealt, src) {
    const S = p.S, roll = c => c > 0 && Math.random() * 100 < c;
    if (roll(S.ignOnHit)) this.ignite(t, p, dealt * TALENT.ignite.share, TALENT.ignite.dur, src);
    if (roll(S.psnOnHit) && t.hp > 0) this.poison(t, p, dealt * TALENT.poison.share, TALENT.poison.dur);
    if (roll(S.frzOnHit) && t.hp > 0) this.freeze(t, GEAR_FREEZE, p);
    if (roll(S.shockOnHit) && t.hp > 0) this.shock(t, p, 1);
    if (roll(S.stunOnHit) && t.hp > 0) this.stun(t, 0.5, p, false, 1.5);   // Concussive Blows (passive tree): a short stun, a short immunity after
  }
  // a Shock (stacks as Forked Volley's always did; since 9 Dec 2026 a fresh one also stuns and charges the enemy for its next hit)
  shock(t, by, n = 1, k = 1) {
    if (t.hp <= 0) return; const f = (t.fx ||= {}), sh = f.shock ||= { n: 0, t: 0 };
    sh.n = Math.min(TALENT.shock.max, sh.n + n); sh.t = TALENT.shock.dur * k * (1 + (by?.S?.statusEff || 0) / 100);   // (Elemental Conduit: longer)
    if (t.kind === 'player' || t.def?.still) return;   // (no stun or charge on players, nor on things that don't move)
    if (f.stunImm > 0 || sh.next) return;   // the stun and charge come once per stun immunity (so Forked Volley's every arrow doesn't keep it charged)
    sh.next = true; this.events.push({ e: 'fx', id: t.id, k: 'shock' });
    this.stun(t, TALENT.shock.stun, by, true);
  }
  imbue(p, t, raw, dealt, im, k = 1, src = null) {   // k: how much longer the statuses last (a Lingering gem); src: the skill behind the hit (a burn remembers it, for a Wildfire gem)
    const roll = c => Math.random() * 100 < c, alive = t.hp > 0;
    if (im.ign && alive && roll(im.ign)) { this.ignite(t, p, dealt * TALENT.ignite.share, TALENT.ignite.dur * k, src); this.gasBurst(p, t); }
    if (im.psn && alive && roll(im.psnChance ?? 100)) for (let i = 0; i < im.psn; i++) this.poison(t, p, dealt * TALENT.poison.share, TALENT.poison.dur * k);
    if (im.chill && alive) { if (t.fx?.chill && roll(im.frz || 0)) this.freeze(t, TALENT.chill.freeze * k, p); if (roll(im.chill)) this.chill(t, im.slow || TALENT.chill.slow, TALENT.chill.dur * k, p); }
    if (im.freeze && alive) this.freeze(t, im.freeze * k, p);
    if (im.frzChilled && alive && t.fx?.chill && roll(im.frzChilled)) this.freeze(t, TALENT.chill.freeze * k, p);   // (a Potency gem on a frost skill)
    if (im.hotter && alive && t.fx?.ign) t.fx.ign.dps *= 1 + im.hotter;   // (a Potency gem on a fire skill: the burn just lit, hotter)
    if (im.infect && alive) { if (!t.fx?.infect) this.events.push({ e: 'fx', id: t.id, k: 'infect' }); (t.fx ||= {}).infect = { t: im.infect * k, by: p.id, acc: 0 }; }   // (Contagion Shot; the infection spreads while it lives: tickStatus, infectSpread)
    if (im.pyre && alive) (t.fx ||= {}).pyre = { t: im.pyre * k, by: p.id };
    if (im.shock && alive && roll(im.shockChance ?? 100)) this.shock(t, p, im.shock, k);   // (shockChance: Lightning Arrow, Storm Rod, Ball Lightning, Stormcaller, 9 Dec 2026)
    if (im.stun && alive && roll(im.stunChance ?? 100)) this.stun(t, im.stun * k, p, false, TALENT.stun.chanceImm);   // a chance to stun (the warrior's Bulwark skills, 9 Dec 2026)
    if (im.mark && alive) {
      if (!(t.fx?.mark > 0)) this.events.push({ e: 'fx', id: t.id, k: 'mark', rank: p.skills?.mark || 1 });
      (t.fx ||= {}).mark = im.mark * k;
    }
    if (im.chain && roll(im.chain)) {
      let best = null, bd = TALENT.chain.range;
      for (const o of this.ents.values()) if (o !== t && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, t); if (d < bd) { bd = d; best = o; } }
      if (best) {
        this.events.push({ e: 'arc', id: t.id, to: best.id }); this.damage(best, raw * TALENT.chain.share, p, false, 'chain');
        const hit = new Set([t.id, best.id]); let from = best;
        for (let i = 0; i < (p.S.chains || 0); i++) {   // gear: the arc jumps on to more enemies
          let next = null, nd = TALENT.chain.range;
          for (const o of this.ents.values()) if (!hit.has(o.id) && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, from); if (d < nd) { nd = d; next = o; } }
          if (!next) break; hit.add(next.id); this.events.push({ e: 'arc', id: from.id, to: next.id }); this.damage(next, raw * TALENT.chain.share, p, false, 'chain'); from = next;
        }
      }
    }
    if (im.strike) { // Stormcaller: lightning from the sky on the target
      const radius = 2.5;
      this.events.push({
        e: 'strike', x: +t.x.toFixed(2), z: +t.z.toFixed(2), rank: p.skills?.storm || 1, r: radius,
      });
      for (const enemy of this.hitTargets(p, t.x, t.z, radius)) {
        if (enemy.zone === t.zone) this.damage(enemy, raw * im.strike, p, false, 'chain');
      }
    }
  }
  // the passive tree's playstyle nodes when you kill something (18 Nov 2026)
  killPerks(p, t, src) {
    const S = p.S, roll = c => c > 0 && Math.random() * 100 < c;
    if (S.killHeal && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * S.killHeal / 100);   // Bloodthirst
    if (roll(S.burstCh) && !t.def.stone && !t.def.boss && src !== 'shrapnel') {   // Shrapnel: the body bursts (never a chain of bursts)
      this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'burst' });
      for (const o of this.hitTargets(p, t.x, t.z, 3)) if (o !== t && o.zone === t.zone) this.damage(o, t.maxHp * 0.25, p, false, 'shrapnel');
    }
    if (roll(S.ricoCh) && S.ranged && (src === 'atk' || src === 'rico' || src === 'pierce' || ARROW_KINDS.has(ACTIVE[src]?.kind))) {   // Ricochet: the arrow flies on
      let o = null, bd = 7; for (const e of this.ents.values()) if (e !== t && e.hp > 0 && e.zone === t.zone && this.canHurt(p, e)) { const d = dist(e, t); if (d < bd) { bd = d; o = e; } }
      if (o) p.hitQ.push({ t: 0.08 + bd / 32, tid: o.id, ...this.rollHit(p, 1), any: true, src: 'rico' });
    }
  }
  // ---- Legendary effects (items.js LEGENDARIES)
  fireburst(p, t, raw) {   // Emberheart
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'fire' });
    for (const o of this.hitTargets(p, t.x, t.z, 2.5)) if (o.zone === t.zone) { this.damage(o, raw * 0.6, p, false, 'fireburst'); if (o.hp > 0) this.ignite(o, p, raw * 0.6 * TALENT.ignite.share, TALENT.ignite.dur); }
  }
  shatter(p, t) {          // The Black Tide: a chilled enemy dies and freezes those around it
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'frost' });
    const avg = (p.S.dmgMin + p.S.dmgMax) / 2;
    for (const o of this.hitTargets(p, t.x, t.z, 3.5)) if (o !== t && o.zone === t.zone) { this.damage(o, avg * 0.5, p, false, 'shatter'); if (o.hp > 0) this.freeze(o, 1.2, p); }
  }
  // fire touching a Gas Arrow cloud makes it explode
  gasBurst(p, t) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; if (z.k !== 'gas' || !z.on || z.zone !== t.zone || Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue;
      const owner = this.ents.get(z.owner) || p; this.zones.splice(i, 1);
      this.events.push({ e: 'zoneend', zid: z.id }, { e: 'boom', x: +z.x.toFixed(2), z: +z.z.toFixed(2), el: 'gas' });
      for (const o of this.hitTargets(owner, z.x, z.z, z.r)) if (o.zone === z.zone) { const h = this.rollHit(owner, 2); this.damage(o, h.dmg, owner, h.crit, 'chain'); }
    }
  }
  // Phoenix Arrow's marked enemies explode; a Contagion Shot target spreads its poison
  onDeathFx(t) {
    const f = t.fx, near = (p, r) => this.hitTargets(p, t.x, t.z, r).filter(o => o !== t && o.zone === t.zone);
    if (f.pyre) { const p = this.ents.get(f.pyre.by); if (p) { this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'fire' }); for (const o of near(p, 3)) { const h = this.rollHit(p, 1); this.damage(o, h.dmg, p, h.crit, 'chain'); } } }
    if (f.fuse) { const F = f.fuse; f.fuse = null; this.fuseBurst(t, F); }   // a Fuse gem's fuses go off at once on a death
    if (f.infect && f.psn) { const p = this.ents.get(f.infect.by); if (p) { this.events.push({ e: 'spread', id: t.id }); for (const o of near(p, TALENT.infect.r)) for (const st of f.psn) this.poison(o, p, st.dps * st.t, st.t); } }
  }
  // the reaction gems on a kill (shared/gems.js; f: the dead one's statuses): Shatter, a frozen enemy killed by the skill bursts
  // into shards that chill everything within SHATTER.r m; Wildfire, an enemy that dies while burning from the skill (whatever
  // killed it, the burn itself too: a burn remembers the skill that lit it) passes its burn on, as hot and for a full burn, to
  // everything within G.wildfire m. The 'react' event draws them (src/game/events.js). Not from things (Rift Stones, pillars).
  reactKill(p, t, src, f) {
    if (!f || t.def?.still) return;
    const near = r => this.hitTargets(p, t.x, t.z, r).filter(o => o !== t && o.zone === t.zone && o.hp > 0), at = { x: +t.x.toFixed(2), z: +t.z.toFixed(2) };
    if (f.frz > 0 && p.G?.[src]?.shatter) { for (const o of near(SHATTER.r)) this.chill(o, TALENT.chill.slow, TALENT.chill.dur, p); this.events.push({ e: 'react', k: 'shatter', id: p.id, ...at, r: SHATTER.r }); }
    const GW = f.ign?.src && p.G?.[f.ign.src]; if (GW?.wildfire) { const to = []; for (const o of near(GW.wildfire)) { this.ignite(o, p, f.ign.dps * WILDFIRE.dur, WILDFIRE.dur, f.ign.src); to.push(o.id); }
      this.events.push({ e: 'react', k: 'wildfire', id: p.id, ...at, r: GW.wildfire, to: to.slice(0, 8) }); }
  }
  // a Return gem's flight back (shared/gems.js): from where the arrow ends (its target, or a piercing line's end) to where it
  // was loosed (the archer, or a Ballista gem's turret), striking everything within PIERCE_W m of the way for mult of the hit,
  // the nearer first (t0: when the arrow gets to the end). Its hits are not prime: no Strike gems, no fuses, from the way back.
  returnFlight(p, from, end, mult, s, t0) {
    const dx = from.x - end.x, dz = from.z - end.z, len = Math.hypot(dx, dz); if (len < 0.5) return; const sa = dx / len, ca = dz / len;
    for (const o of this.ents.values()) { if (!this.canHurt(p, o)) continue; const ox = o.x - end.x, oz = o.z - end.z, along = ox * sa + oz * ca, off = Math.abs(ox * ca - oz * sa);
      if (along >= -0.6 && along < len && off < PIERCE_W) p.hitQ.push({ t: t0 + 0.05 + Math.max(0, along) / 36, tid: o.id, ...this.rollHit(p, mult), any: true, src: s, ret: 1 }); }
  }
  // a Fuse gem's fuses going off (F: the enemy's fuses: n, their damage, the archer, the skill): the damage on everything within
  // FUSE.r m, as the skill's hits (its element, its statuses), drawn as a Blast in the element (the 'blast' event)
  fuseBurst(t, F) {
    const p = this.ents.get(F.by); if (!p || p.hp <= 0 || !F.n) return;
    this.events.push({ e: 'blast', id: p.id, tid: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: ACTIVE[F.src]?.el || null, r: FUSE.r, n: F.n });   // (tid: the client's embers on it rush in)
    for (const o of this.hitTargets(p, t.x, t.z, FUSE.r)) if (o.zone === t.zone) this.damage(o, F.dmg, p, false, F.src);
  }
  // Contagion Shot's infection while the enemy lives (24 Nov 2026, the user: too weak): every TALENT.infect.every s its strongest stack of
  // poison jumps, as a fresh stack, to the nearest enemy within TALENT.infect.r m that isn't infected itself (tickStatus); the 'spread'
  // event with `to` draws it (the spread on its death, onDeathFx, has no `to`)
  infectSpread(t, f) {
    const p = this.ents.get(f.infect.by); if (!p || p.hp <= 0) return;
    let best = null, bd = TALENT.infect.r; for (const o of this.ents.values()) if (o !== t && o.hp > 0 && o.zone === t.zone && !o.fx?.infect && this.canHurt(p, o)) { const d = dist(o, t); if (d < bd) { bd = d; best = o; } }
    if (!best) return; let st = f.psn[0]; for (const s of f.psn) if (s.dps * s.t > st.dps * st.t) st = s;
    this.poison(best, p, st.dps * TALENT.poison.dur, TALENT.poison.dur); this.events.push({ e: 'spread', id: t.id, to: best.id });
  }
  // Snare on Frost Trap (shared/gems.js, 24 Nov 2026): the sprung trap first drags every enemy within reach m of it to SNARE.at m from it over
  // SNARE.t s (sim.js tickEnemy slides them, the Vortex pull; not bosses, nor things that stand still, nor players, nor onto rock), then blasts (zonePulse)
  snare(p, z, reach) {
    const g = this.grids[z.zone];
    for (const e of this.hitTargets(p, z.x, z.z, reach)) { const d = Math.hypot(e.x - z.x, e.z - z.z); if (e.kind === 'player' || e.def?.boss || e.def?.still || e.zone !== z.zone || d <= SNARE.at) continue;
      const k = SNARE.at / d, x = z.x + (e.x - z.x) * k, zz = z.z + (e.z - z.z) * k; if (walkable(g, x, zz)) { e.pull = { x, z: zz, t: SNARE.t }; e.path = []; } }
    this.events.push({ e: 'snare', zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2), r: +reach.toFixed(1) });
  }
  // Plague Swarm (24 Nov 2026): the swarm hunts. z.hunt is the enemy it feeds on: it flies to it at Z.speed m/s (through anything: flies) and
  // bites it from zonePulse once within z.r; after Z.hold s on one it moves to another within SWARM.seek m if there is one, and when its prey
  // dies, to the nearest. The 'zmove' event tells the client where it is, every SWARM.tell s while it moves
  swarmMove(p, z, Z, dt) {
    const ok = e => e && e.hp > 0 && e.zone === z.zone && this.canHurt(p, e);
    let t = this.ents.get(z.hunt); if (!ok(t)) t = null;
    if (!t || (z.held += dt) >= Z.hold) { let best = null, bd = SWARM.seek; for (const o of this.ents.values()) if (o !== t && ok(o)) { const d = Math.hypot(o.x - z.x, o.z - z.z); if (d < bd) { bd = d; best = o; } }
      if (best) { t = best; z.hunt = t.id; z.held = 0; } else if (t) z.held = 0; else z.hunt = null; }
    if (!t) return;
    const dx = t.x - z.x, dz = t.z - z.z, d = Math.hypot(dx, dz); if (d <= z.r * 0.5) return;
    const step = Math.min(d - z.r * 0.5, Z.speed * dt); z.x += dx / d * step; z.z += dz / d * step;
    if ((z.tell = (z.tell || 0) + dt) >= SWARM.tell) { z.tell = 0; this.events.push({ e: 'zmove', zid: z.id, zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2) }); }
  }
  // ---- lasting ground skills
  spawnZone(p, s, x, z, mult, delay = 0, Z = ACTIVE[s].zone, move = null) {
    const G = p.G?.[s] || NO_GEMS, keep = { rod: G.tether ? 2 : 1, trap: G.minefield || 2, ballista: 1 }[Z.k], mine = this.zones.filter(q => q.owner === p.id && q.k === Z.k); // one storm rod (a Tether gem's pair) and two traps each (a Minefield gem's three)
    if (keep) for (const q of mine.slice(0, Math.max(0, mine.length - keep + 1))) { this.events.push({ e: 'zoneend', zid: q.id }); this.zones.splice(this.zones.indexOf(q), 1); }
    const r = (Z === ACTIVE[s]?.zone ? skillRadius(s, rankOf(p, s) || 1) : Z.r) * G.area; // a skill's own ground area grows with its rank (rPer), and with a Reach gem
    // follow, freezeAfter: a Mantle gem's Blizzard moves with its archer (tickZones) and freezes sooner (zonePulse); move: a drifting orb's speed, a Miasma cloud's radius and depth
    this.zones.push({ id: 'z' + this.nextId++, owner: p.id, s, Z, k: Z.k, zone: p.zone, x, z, r, t: Z.dur * G.zoneDur, tick: Z.tick, zaps: Z.zaps || 0, acc: 0, age: 0, mult, delay, on: false, inside: {}, follow: G.mantle ? p.id : undefined, freezeAfter: G.mantle && Z.freezeAfter ? G.mantle : Z.freezeAfter, ...move });
  }
  tickZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i], p = this.ents.get(z.owner), Z = z.Z;
      if (!p) { this.zones.splice(i, 1); this.events.push({ e: 'zoneend', zid: z.id }); continue; }
      if (z.delay > 0) { z.delay -= dt; continue; }
      if (z.follow) { const o = this.ents.get(z.follow); if (o && o.zone === z.zone && o.hp > 0) { z.x = o.x; z.z = o.z; } }   // a Mantle gem's Blizzard keeps over its archer
      if (!z.on) {
        z.on = true;
        z.acc = z.tick;
        this.events.push({
          e: 'zone', zid: z.id, k: z.k, zn: z.zone,
          x: +z.x.toFixed(2), z: +z.z.toFixed(2), r: z.r, dur: z.t, vx: z.vx, vz: z.vz,
          ...(z.follow && { fo: z.follow }),
          ...(z.sg && { sg: +z.sg.toFixed(1) }),
          ...(z.k === 'ballista' && { s: z.s }),
          ...(z.depth && { kid: z.depth }),
          ...(z.rank && { rank: z.rank }),
        });
      }
      z.t -= dt; z.acc += dt; z.age += dt;
      if (z.k === 'swarm') this.swarmMove(p, z, Z, dt);   // Plague Swarm: flies to its prey
      if (z.vx || z.vz) { z.x += z.vx * dt; z.z += z.vz * dt; }   // (both: a ball cast dead along one axis has the other at 0; it stood still until 23 Nov 2026)
      if (z.sg) { const g = this.grids[z.zone];   // a Singularity gem's Ball Lightning (shared/gems.js): every enemy within z.sg m is dragged along, held SINGULARITY.at m round it (sim.js tickEnemy slides the pulled, each slide SINGULARITY.t s; not bosses, nor things that stand still, nor players, nor onto rock)
        for (const e of this.hitTargets(p, z.x, z.z, z.sg)) { if (e.kind === 'player' || e.def?.boss || e.def?.still || e.zone !== z.zone) continue; const d = Math.hypot(e.x - z.x, e.z - z.z), k = d > SINGULARITY.at ? SINGULARITY.at / d : 1, x = z.x + (e.x - z.x) * k, zz = z.z + (e.z - z.z) * k; if (walkable(g, x, zz)) { e.pull = { x, z: zz, t: SINGULARITY.t }; e.path = []; } } }
      while (z.acc >= z.tick && this.zones[i] === z && z.t > 0) { z.acc -= z.tick; this.zonePulse(p, z, Z); if (z.k === 'fire') this.fireAt(p, z.x, z.z, z.r); }
      if (this.zones[i] !== z) continue; // a gas cloud can explode during its own pulse
      if (z.t <= 0) {
        if (Z.endFreeze) for (const o of this.hitTargets(p, z.x, z.z, z.r)) if (o.zone === z.zone) this.freeze(o, Z.endFreeze);
        this.zones.splice(i, 1); this.events.push({ e: 'zoneend', zid: z.id });
      }
    }
  }
  zonePulse(p, z, Z) {
    const inside = this.hitTargets(p, z.x, z.z, z.r).filter(o => o.zone === z.zone);
    if (z.k === 'rod') { // strikes the nearest enemy
      let best = null, bd = 1e9; for (const o of inside) { const d = Math.hypot(o.x - z.x, o.z - z.z); if (d < bd) { bd = d; best = o; } }
      if (best) { this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: best.id }); const h = this.rollHit(p, z.mult); this.damage(best, h.dmg, p, h.crit, z.s); }
      this.tether(p, z); return;
    }
    if (z.k === 'gas') {
      const average = (p.S.dmgMin + p.S.dmgMax) / 2;
      for (const enemy of inside) {
        if (!z.opened) {
          const hit = this.rollHit(p, z.mult);
          this.damage(enemy, hit.dmg, p, hit.crit, 'gas');
        }
        if (enemy.hp > 0) this.poison(enemy, p, average * z.mult, TALENT.poison.dur);
      }
      z.opened = true;
      return;
    }
    if (z.k === 'swarm') { const t = this.ents.get(z.hunt); if (t && t.hp > 0 && t.zone === z.zone && Math.hypot(t.x - z.x, t.z - z.z) <= z.r + 0.5) { const h = this.rollHit(p, z.mult); this.damage(t, h.dmg, p, h.crit, z.s); this.events.push({ e: 'bite', zid: z.id, id: t.id }); } return; }   // Plague Swarm bites its prey (the skill's poison comes with the hit)
    if (z.k === 'ballista') {   // a Ballista gem's turret (shared/gems.js): fires the skill it was planted with at the nearest enemy, from its own spot, for its share of the hit (fire: o.from, o.mult)
      let best = null, bd = 1e9; for (const o of inside) { const d = Math.hypot(o.x - z.x, o.z - z.z); if (d < bd) { bd = d; best = o; } }
      if (best && p.hp > 0 && p.zone === z.zone) this.fire(p, z.s, best, null, { free: true, from: { x: z.x, z: z.z }, mult: z.mult, zid: z.id }); return; }
    if (z.k === 'orb') { // zaps the nearest few
      for (const o of inside.sort((a, b) => Math.hypot(a.x - z.x, a.z - z.z) - Math.hypot(b.x - z.x, b.z - z.z)).slice(0, z.zaps ?? Z.zaps)) {   // (a Multiply gem: one more)
        this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: o.id }); const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s);
      }
      return;
    }
    if (z.k === 'trap') { // armed after a moment; the first enemy near it springs it (a Snare gem first drags the pack onto it: snare, SNARE.t s before the blast)
      if (z.age < Z.arm) return;
      if (z.springAt == null) { if (!inside.some(o => Math.hypot(o.x - z.x, o.z - z.z) < Z.trigger)) return; const G = p.G?.[z.s]; z.springAt = z.age; if (G?.snare) { this.snare(p, z, G.snare * G.area); z.springAt += SNARE.t; return; } }
      if (z.age < z.springAt) return;
      const again = !!Z.rearm && !z.rearmed;   // a Minefield gem's mine springs twice: it re-arms once, Z.rearm s on (the client keeps it, dimmed, from the burst's rearm)
      this.events.push({ e: 'boom', x: +z.x.toFixed(2), z: +z.z.toFixed(2), el: 'frost', r: +z.r.toFixed(1), ...(again && { zid: z.id, rearm: Z.rearm }) });   // (r: the client scales the burst; a Minefield's traps are smaller)
      for (const o of inside) { const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s); if (o.hp > 0) this.freeze(o, Z.freeze); }
      if (Z.after) this.spawnZone(p, z.s, z.x, z.z, z.mult * Z.after.mult, 0, { ...Z.after, r: z.r / (p.G?.[z.s]?.area || 1) });   // the ground left frozen (24 Nov 2026): a glacial zone the trap's size, chilling and cutting whoever stands on it (the trap's own chill comes with each tick's hit)
      if (again) { z.rearmed = 1; z.age = Z.arm - Z.rearm; z.springAt = null; } else z.t = 0;
      return;
    }
    for (const o of inside) {
      const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s);
      if (z.freezeAfter && o.hp > 0 && (z.inside[o.id] = (z.inside[o.id] || 0) + z.tick) >= z.freezeAfter) { this.freeze(o, Z.freeze || 1); z.inside[o.id] = 0; }
    }
  }
  // ---- the signature gems (shared/gems.js: one skill each)
  // Tether on Storm Rod: a cast plants two rods (fire; spawnZone keeps two), and on the newer one's pulse a line of lightning between them,
  // G.tether of a strike to every enemy within TETHER.w m of it (rods up to TETHER.reach m apart; the 'tether' event)
  tether(p, z) {
    const G = p.G?.[z.s]; if (!G?.tether) return;
    const o = this.zones.find(q => q !== z && q.owner === p.id && q.k === 'rod' && q.on && q.zone === z.zone && this.zones.indexOf(q) < this.zones.indexOf(z) && Math.hypot(q.x - z.x, q.z - z.z) <= TETHER.reach); if (!o) return;
    const dx = o.x - z.x, dz = o.z - z.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    for (const t of this.hitTargets(p, (z.x + o.x) / 2, (z.z + o.z) / 2, L / 2 + TETHER.w)) {
      const ex = t.x - z.x, ez = t.z - z.z, along = ex * ux + ez * uz; if (t.zone !== z.zone || along < -0.2 || along > L + 0.2 || Math.abs(ex * uz - ez * ux) > TETHER.w) continue;
      const h = this.rollHit(p, Math.max(z.mult, o.mult) * G.tether); this.damage(t, h.dmg, p, h.crit, z.s);   /* (the line as strong as the full rod: the second is weaker since 17 Dec 2026) */
    }
    this.events.push({ e: 'tether', zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2), x2: +o.x.toFixed(2), z2: +o.z.toFixed(2) });
  }
  // Vortex on Frost Nova: every enemy within reach m is dragged to VORTEX.at m from the archer over VORTEX.t s (sim.js
  // tickEnemy slides them; not bosses, nor things that stand still, nor players, nor onto rock); returns who the nova hits:
  // the dragged, and whoever was within its radius r anyway
  vortex(p, r, reach) {
    const who = this.hitTargets(p, p.x, p.z, reach), g = this.grids[p.zone];
    for (const e of who) {
      const d = Math.hypot(e.x - p.x, e.z - p.z); if (e.kind === 'player' || e.def?.boss || e.def?.still || d <= VORTEX.at) continue;
      const k = VORTEX.at / d, x = p.x + (e.x - p.x) * k, z = p.z + (e.z - p.z) * k; if (walkable(g, x, z)) { e.pull = { x, z, t: VORTEX.t }; e.path = []; }
    }
    this.events.push({ e: 'vortex', id: p.id, r: +reach.toFixed(1) });
    return who.filter(e => e.pull || Math.hypot(e.x - p.x, e.z - p.z) <= r);
  }
  // Miasma on Gas Arrow: an enemy that dies in the cloud bursts into a new, smaller cloud where it stood (G.miasma of the
  // poison, MIASMA.dur s), up to MIASMA.kids from each cloud and MIASMA.depth clouds deep (damage, on a kill)
  miasma(p, t) {
    const z = this.zones.find(q => q.k === 'gas' && q.owner === p.id && q.on && q.zone === t.zone && (q.depth || 0) < MIASMA.depth && (q.kids || 0) < MIASMA.kids && Math.hypot(t.x - q.x, t.z - q.z) <= q.r), G = z && p.G?.[z.s];
    if (!G?.miasma) return; z.kids = (z.kids || 0) + 1;
    this.spawnZone(p, z.s, t.x, t.z, z.mult * G.miasma, MIASMA.delay, { ...z.Z, dur: MIASMA.dur }, { r: z.r * MIASMA.r, depth: (z.depth || 0) + 1 });
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'gas' });
  }
  // Statuses live on the target, capped per target (not per archer), so several players can't stack
  // them past the caps. Players hit in PvP take half damage from burns and poison, half the slow,
  // and are never frozen; elite enemies take half the slow and freeze for at most 0.6 s.
  ignite(t, by, total, dur, src = null) {   // src: the skill that lit it (a Wildfire gem there passes the burn on when it dies)
    const f = t.fx ||= {}; if (t.kind === 'player') total /= 2;
    const k = 1 + ((by?.S?.ignDur || 0) + (by?.S?.statusDur || 0)) / 100; total *= k * (1 + (by?.S?.statusEff || 0) / 100); dur *= k;   // gear: longer burns, as hot (Elemental Conduit: hotter)
    if (!f.ign) this.events.push({ e: 'fx', id: t.id, k: 'ign' });
    // one burn per target: a new one restarts it, keeping whichever burns hotter
    f.ign = { dps: Math.max(total / dur, f.ign?.dps || 0), t: dur, by: by.id, src: src || f.ign?.src || null };
  }
  poison(t, by, total, dur) {
    const f = t.fx ||= {}, st = f.psn ||= []; if (t.kind === 'player') total /= 2;
    const k = 1 + (by?.S?.statusDur || 0) / 100; total *= k * (1 + (by?.S?.statusEff || 0) / 100); dur *= k;   // (Elemental Conduit: stronger)
    if (by?.S?.leg?.widow) f.widow = Math.max(f.widow || 0, dur);   // Widow's Kiss: it takes more damage while poisoned
    const s = { dps: total / dur, t: dur, by: by.id };
    if (st.length < TALENT.poison.cap + (by?.S?.psnCap || 0)) st.push(s);
    else { let i = 0; for (let j = 1; j < st.length; j++) if (st[j].t < st[i].t) i = j; st[i] = s; } // full: the stack nearest its end makes way
  }
  chill(t, k, dur, by) {
    if (t.chillProof > this.time) return;   // The Bitter Remedy, just drunk
    const f = t.fx ||= {}; if (t.kind === 'player' || t.def?.elite) k /= 2;
    if (t.S?.leg?.wardenstride) k /= 2;   // Wardenstride: Chill slows you half as much
    if (t.kind === 'player' && t.S?.res?.frost) dur *= 1 - t.S.res.frost / 100;   // Frost Resistance: Chill wears off sooner
    if (by?.S) { k = Math.min(0.6, k * (1 + ((by.S.chillEff || 0) + (by.S.statusEff || 0)) / 100)); dur *= 1 + (by.S.statusDur || 0) / 100; }   // (Elemental Conduit: stronger)   // gear: stronger, longer chill
    if (!f.chill) this.events.push({ e: 'fx', id: t.id, k: 'chill' });
    if (!f.chill || k >= f.chill.k) f.chill = { k, t: dur }; else f.chill.t = Math.max(f.chill.t, dur);
  }
  // a stun (26 Nov 2026, the warrior's Shield Bash, Ground Slam, Shield Charge and gems): no moving, no swinging, like frozen
  // but without the ice (sim.js tickEnemy); a boss takes TALENT.stun.boss of it, an elite at most TALENT.stun.elite s; TALENT.stun.immune s of immunity after one
  stun(t, dur, by, quiet = false, imm = TALENT.stun.immune) {   // (imm: the immunity after it; a chance-stun leaves less, so it doesn't spoil Shield Bash's)
    if (!(dur > 0) || t.hp <= 0) return; const f = t.fx ||= {}; if (by?.S?.statusDur) dur *= 1 + by.S.statusDur / 100;
    if (t.kind === 'player') {   // (10 Dec 2026, the user: enemies that stun) a creature's stun is real but short, with PLAYER_CC.immune s of immunity after; a player's (PvP) only chills
      if (!by || by.kind === 'player') return this.chill(t, 0.5, 1);
      if (f.stunImm > 0 || f.frzImm > 0 || t.S?.ccImmune) return; dur = Math.min(dur, PLAYER_CC.stun) * (1 - (t.S?.ccReduce || 0) / 100);   // (Immovable: never; Steadfast: shorter)   // (one immunity for both: no freeze straight after a stun)
      f.stun = Math.max(f.stun || 0, dur); f.stunImm = dur + PLAYER_CC.immune; t.path = []; this.events.push({ e: 'fx', id: t.id, k: 'stun' }); return; }
    if (t.def?.boss) dur *= TALENT.stun.boss; else if (t.def?.elite) dur = Math.min(dur, TALENT.stun.elite);
    if (f.stunImm > 0 || t.def?.still) return;
    f.stun = Math.max(f.stun || 0, dur); f.stunImm = dur + imm; t.path = []; t.atkCd = Math.max(t.atkCd || 0, dur);
    if (!quiet) this.events.push({ e: 'fx', id: t.id, k: 'stun' });
    return dur;
  }
  sunder(t, k) { if (t.hp <= 0 || t.kind === 'player') return; const f = t.fx ||= {}; f.sunder = { t: SUNDER.dur, k: Math.max(k, f.sunder?.k || 0) }; }   // a Sunder gem: armour cracked by a share k for SUNDER.dur s
  // Shield Charge's arrival (sim.js, the leap's end): the target takes the hit and the stun; everything within CHARGE_W m of the run takes L.share of it (a Trample gem: stunned L.stunAll s too)
  chargeLand(p, L) {
    const t = this.ents.get(L.tid), hit = new Set();
    if (t && t.hp > 0 && t.zone === p.zone && this.canHurt(p, t) && dist(p, t) < 3) { const h = this.rollHit(p, L.mult); this.damage(t, h.dmg, p, h.crit, L.src); if (t.hp > 0) this.stun(t, L.stun, p); hit.add(t.id); }
    const dx = L.tx - L.fx, dz = L.tz - L.fz, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
    for (const o of this.ents.values()) { if (hit.has(o.id) || o.hp <= 0 || o.zone !== p.zone || !this.canHurt(p, o)) continue; const ox = o.x - L.fx, oz = o.z - L.fz, along = ox * ux + oz * uz; if (along < -0.5 || along > len + 0.8 || Math.abs(ox * uz - oz * ux) > CHARGE_W) continue;
      const h = this.rollHit(p, L.mult * L.share); this.damage(o, h.dmg, p, h.crit, L.src); if (L.stunAll && o.hp > 0) this.stun(o, L.stunAll, p); }
  }
  freeze(t, dur, by) {
    const f = t.fx ||= {}; if (by?.S?.statusDur) dur *= 1 + by.S.statusDur / 100;
    if (t.kind === 'player') {   // a creature's freeze (10 Dec 2026): real, short, shortened by Frost Resistance, PLAYER_CC.immune s of immunity after; a player's (PvP) only chills
      if (!by || by.kind === 'player') return this.chill(t, 0.5, 1.5);
      if (f.frzImm > 0 || f.stunImm > 0 || t.S?.ccImmune) return; dur = Math.min(dur, PLAYER_CC.frz) * (1 - (t.S?.res?.frost || 0) / 100) * (1 - (t.S?.ccReduce || 0) / 100);   // (Immovable: never; Steadfast: shorter)
      f.frz = dur; f.frzImm = dur + PLAYER_CC.immune; t.path = []; this.events.push({ e: 'fx', id: t.id, k: 'frz' }); return; }
    if (f.frzImm > 0) return;
    if (t.def?.elite) dur = Math.min(dur, 0.6);
    f.frz = dur; f.frzImm = dur + TALENT.chill.immune; t.path = [];
    this.events.push({ e: 'fx', id: t.id, k: 'frz' });
  }
  // runs every tick for anyone with a status: timers, and burn and poison damage dealt twice a second
  tickStatus(e, dt) {
    const f = e.fx;
    if (f.frz > 0) f.frz -= dt;
    if (f.frzImm > 0) f.frzImm -= dt;
    if (f.stun > 0) f.stun -= dt; if (f.stunImm > 0) f.stunImm -= dt; if (f.sunder && (f.sunder.t -= dt) <= 0) f.sunder = null;   // the warrior's stuns and a Sunder gem's cracked armour
    if (f.chill && (f.chill.t -= dt) <= 0) f.chill = null;
    if (f.widow > 0) f.widow -= dt;
    if (f.mark > 0) f.mark -= dt;
    if (f.hunt && (f.hunt.t -= dt) <= 0) f.hunt = null;
    if (f.shock && (f.shock.t -= dt) <= 0) f.shock = null;
    if (f.infect) { if ((f.infect.t -= dt) <= 0) f.infect = null; else if (f.psn && (f.infect.acc = (f.infect.acc || 0) + dt) >= TALENT.infect.every) { f.infect.acc = 0; this.infectSpread(e, f); } }   // Contagion Shot's infection (24 Nov 2026): every so often a stack of its poison jumps to the nearest enemy
    if (f.pyre && (f.pyre.t -= dt) <= 0) f.pyre = null;
    if (f.fuse && (f.fuse.t -= dt) <= 0) { const F = f.fuse; f.fuse = null; this.fuseBurst(e, F); }   // a Fuse gem's fuses go off
    if (f.ign) { f.fireAcc = (f.fireAcc || 0) + f.ign.dps * Math.min(dt, f.ign.t); f.fireBy = f.ign.by; if ((f.ign.t -= dt) <= 0) f.ign = null; }
    if (f.psn) { for (const s of f.psn) { f.psnAcc = (f.psnAcc || 0) + s.dps * Math.min(dt, s.t); f.psnBy = s.by; s.t -= dt; } f.psn = f.psn.filter(s => s.t > 0); if (!f.psn.length) f.psn = null; }
    if ((f.acc = (f.acc || 0) + dt) < 0.5) return;
    f.acc = 0;
    // small amounts carry over to the next half second rather than showing as a string of 1s
    const deal = (key, by, el, on) => { const v = f[key]; if (!v || (v < 1 && on)) return; f[key] = 0; if (v >= 0.5 && e.hp > 0) this.damage(e, v, this.ents.get(by), false, 'dot:' + el); };
    deal('fireAcc', f.fireBy, 'fire', !!f.ign);
    deal('psnAcc', f.psnBy, 'poison', !!f.psn);
  }
  slowOf(e) { return e.fx?.chill ? e.fx.chill.k : 0; }
}
