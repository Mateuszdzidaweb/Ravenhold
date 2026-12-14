// Creatures' own skills (10 Dec 2026, the user: "the enemies should have some skills that they use during the fight. They
// should be able to stun the player, freeze, flame, knock etc depending on the enemy"). Two or three per kind (one until 13 Dec 2026), in ENEMY_SKILL
// (shared/sim/common.js): a red shape on the ground first (the 'eskill' event, w seconds to get out or roll), then the blow
// and what it does to whoever it catches. A player is never the target of two skills within eskT, so a pack can't chain them.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
import { walkable } from '../path.js';
import { ENEMY_SKILL, dist, rnd } from './common.js';

const r2 = v => +v.toFixed(2);
const GAP = 2.5;   // seconds between one creature's casts, whichever skills they are (13 Dec 2026: two or three skills each)
export class EnemySkillsPart {
  // called from tickEnemy while it fights t; true = it is casting (nothing else this tick). Each skill keeps its own cooldown;
  // of those ready and in range, one is picked at random (a rage first, the moment it's due)
  tickSkill(e, dt, t) {
    const L = ENEMY_SKILL[e.kind], B = e.sk ||= { cd: L.map(K => K.cd ? rnd(2, K.cd[0]) : 0), cast: null, gap: 0, raged: false };
    if (!Array.isArray(B.cd)) { B.cd = L.map(() => B.cd); B.gap ||= 0; }   // (tests and the dev `pack` command hold them off with one number)
    for (let i = 0; i < B.cd.length; i++) B.cd[i] -= dt; B.gap -= dt;
    if (B.cast) return this.skillCast(e, B.cast.K, B.cast, dt);
    if (B.gap > 0 || !t || t.hp <= 0 || t.zone !== e.zone || this.time - (e.swungAt ?? -9) < 0.6) return false;
    const d = dist(e, t), busy = (t.eskT || 0) > this.time; let pick = -1, n = 0;
    for (let i = 0; i < L.length; i++) { const K = L[i]; if (K.sh === 'passive') continue;
      if (K.sh === 'rage') { if (!B.raged && e.hp <= e.maxHp * K.below) { pick = i; break; } continue; }
      if (B.cd[i] > 0 || d > K.range || d < (K.min || 0)) continue;
      if (busy && K.sh !== 'howl' && K.sh !== 'back') continue;   // someone else is already casting at them
      if (Math.random() * ++n < 1) pick = i; }
    if (pick < 0) return false;
    const K = L[pick], a = K.sh === 'back' ? Math.atan2(e.x - t.x, e.z - t.z) : Math.atan2(t.x - e.x, t.z - e.z); e.rot = K.sh === 'back' ? a + Math.PI : a; e.path = [];
    if (K.sh === 'rage') B.raged = true; else B.cd[pick] = rnd(K.cd[0], K.cd[1]) * (e.def.elite ? 0.8 : 1);
    B.gap = K.sh === 'back' ? 0.8 : GAP;
    const C = B.cast = { K, t: K.w, a, x: e.x, z: e.z, tid: t.id };
    if (K.sh === 'circle' || K.sh === 'pool' || K.sh === 'bolt') { C.x = t.x; C.z = t.z; }
    if (K.sh === 'lunge' || K.sh === 'back') { const g = this.grids[e.zone], L2 = K.sh === 'back' ? K.len : Math.min(K.len, d + 1.5), ux = Math.sin(a), uz = Math.cos(a); C.len = 0;
      for (let s = 0.25; s <= L2; s += 0.25) { if (!walkable(g, e.x + ux * s, e.z + uz * s)) break; C.len = s; } }
    if (K.sh === 'barrage') { const g = this.grids[e.zone]; C.at = [[r2(t.x), r2(t.z)]];   // the first on you, the rest round you
      for (let k = 1, tries = 0; k < K.k && tries < 30; tries++) { const q = rnd(0, 6.283), r = rnd(K.r * 1.1, K.spread), x = t.x + Math.sin(q) * r, z = t.z + Math.cos(q) * r;
        if (walkable(g, x, z) && C.at.every(([ax, az]) => Math.hypot(ax - x, az - z) > K.r * 1.2)) { C.at.push([r2(x), r2(z)]); k++; } } }
    if (K.sh === 'back' || K.sh === 'rage') { this.events.push({ e: 'eskill', id: e.id, sh: K.sh, x: r2(e.x), z: r2(e.z), a: r2(a), t: K.w, ...(C.len != null && { len: r2(C.len) }) }); return true; }
    if (K.sh !== 'howl') t.eskT = this.time + K.w + 0.8;
    const ev = { e: 'eskill', id: e.id, sh: K.sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(a), t: K.w };
    if (K.r) ev.r = K.r; if (K.arc) ev.arc = K.arc; if (K.sh === 'line') ev.len = K.len; if (C.len != null) ev.len = r2(C.len); if (K.wd) ev.wd = K.wd; if (K.leap) ev.leap = 1; if (C.at) ev.at = C.at;
    this.events.push(ev); return true;
  }
  skillCast(e, K, C, dt) {
    e.path = []; e.state = 'fight'; C.t -= dt;
    if (C.go) {   // the dash after a lunge, a leap or a step back
      e.state = 'run'; const k = 1 - Math.max(0, C.t) / C.T; e.x = C.fx + (C.tx - C.fx) * k; e.z = C.fz + (C.tz - C.fz) * k;
      if (C.t > 0) return true;
      e.sk.cast = null; if (K.leap) this.skillLand(e, K, C); return true; }
    if (C.t > 0) return true;
    if (K.leap || K.sh === 'lunge' || K.sh === 'back') {   // off it goes: a leap lands on the circle, a lunge bites along its line on the way, a step back just goes
      const tx = K.leap ? C.x : C.x + Math.sin(C.a) * C.len, tz = K.leap ? C.z : C.z + Math.cos(C.a) * C.len, T = K.leap ? 0.35 : K.sh === 'back' ? 0.3 : 0.25;
      Object.assign(C, { go: true, T, t: T, fx: e.x, fz: e.z, tx, tz });
      if (K.leap && !walkable(this.grids[e.zone], tx, tz)) { C.tx = e.x; C.tz = e.z; }
      if (K.sh === 'lunge') this.skillLand(e, K, C); return true; }
    e.sk.cast = null; this.skillLand(e, K, C); return true;
  }
  // the skill goes off: who it catches, and the 'eboom' event for the client
  skillLand(e, K, C) {
    const sh = K.sh, out = { e: 'eboom', id: e.id, sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(C.a) };
    if (sh === 'howl') { for (const o of this.ents.values()) if (o.kind !== 'player' && o.hp > 0 && o.zone === e.zone && (o === e || o.spawn?.pack && o.spawn.pack === e.spawn?.pack) && dist(o, e) <= K.r) { o.atkMul = K.atk; o.howlT = K.dur; }
      this.events.push({ e: 'howl', id: e.id }); return; }
    if (sh === 'rage') { e.atkMul = K.atk; e.howlT = K.dur; e.rageT = K.dur; e.rageSpd = K.spd; this.events.push({ e: 'rage', id: e.id }); return; }
    if (sh === 'bolt') { this.throwShard(e, C.x, C.z, { speed: K.speed, range: K.range + 2, on: K.on, mult: K.mult, el: K.el }); return; }
    if (sh === 'pool') { (this.hazards ||= []).push({ zone: e.zone, x: C.x, z: C.z, r: K.r, t: K.dur, acc: 0.5, by: e.id, on: K.on, base: rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * K.mult });
      this.events.push({ ...out, r: K.r, t: K.dur }); return; }
    const ux = Math.sin(C.a), uz = Math.cos(C.a);
    for (const p of this.targets) { if (p.zone !== e.zone || p.hp <= 0) continue;
      const ox = p.x - C.x, oz = p.z - C.z, d = Math.hypot(ox, oz); let hit = false;
      if (sh === 'ring' || sh === 'circle') hit = d <= K.r;
      else if (sh === 'barrage') hit = C.at.some(([x, z]) => Math.hypot(p.x - x, p.z - z) <= K.r);
      else if (sh === 'cone') { let da = Math.atan2(ox, oz) - C.a; da = Math.atan2(Math.sin(da), Math.cos(da)); hit = d <= K.r + 0.3 && (Math.abs(da) <= K.arc || d < 0.8); }
      else { const len = C.len ?? K.len, along = ox * ux + oz * uz; hit = along >= -0.3 && along <= len + 0.5 && Math.abs(ox * uz - oz * ux) <= K.wd / 2 + 0.3; }
      if (p.id === C.tid && p.S?.secondWind && (!hit || p.roll) && this.time - (p.rolledAt ?? -9) <= K.w + 0.6) { p.st = Math.min(p.maxSt, p.st + p.S.secondWind); this.events.push({ e: 'fx', id: p.id, k: 'wind' }); }   // Second Wind (passive tree): rolled out of it
      if (!hit) continue;
      const rolled = !!p.roll, h = rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * K.mult; this.damage(p, h, e);
      if (!rolled && p.hp > 0) this.skillOn(p, K.on, e, h, sh === 'circle' ? C.x : e.x, sh === 'circle' ? C.z : e.z); }
    if (C.at) out.at = C.at;
    if (K.r) out.r = K.r; if (K.arc) out.arc = K.arc; if (C.len != null || K.len) out.len = r2(C.len ?? K.len); if (K.wd) out.wd = K.wd;
    this.events.push(out);
  }
  // what a creature's skill does to whoever it caught (h: the hit's damage; burns and poison are shares of it)
  skillOn(p, on, e, h, x0 = e?.x, z0 = e?.z) {
    const was = !!p.fx?.chill;
    if (on.knock && x0 != null) this.knockBack(p, x0, z0, on.knock);
    if (on.pull && e?.x != null) this.pullTo(p, e);
    if (on.chill) this.chill(p, on.chill[0], on.chill[1], e);
    if (on.frzChilled && was) this.freeze(p, 1, e);
    if (on.frz) this.freeze(p, on.frz, e);
    if (on.stun) this.stun(p, on.stun, e);
    if (on.ign && e) this.ignite(p, e, h * on.ign, 3);
    if (on.psn && e) this.poison(p, e, h * on.psn, 4);
  }
  // a hook or a chain (Rotten Grasp, Grave Chain): drags you along the ground to stand in front of it
  pullTo(p, e) {
    if (p.S?.leg?.wardenstride || p.S?.ccImmune) return;   // as with knockbacks
    const dx = e.x - p.x, dz = e.z - p.z, L = Math.hypot(dx, dz), far = L - 1.3; if (far <= 0.2) return;
    const ux = dx / L, uz = dz / L, g = this.grids[p.zone]; let x = p.x, z = p.z;
    for (let s = 0.25; s <= far; s += 0.25) { const nx = p.x + ux * s, nz = p.z + uz * s; if (!walkable(g, nx, nz)) break; x = nx; z = nz; }
    Object.assign(p, { x, z, path: [] }); this.events.push({ e: 'knock', id: p.id, x: r2(x), z: r2(z), pull: 1 });
  }
  // lasting ground (a Rotting Dead's bile): its `on` once a second on whoever stands in it
  tickHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) { const H = this.hazards[i]; H.t -= dt;
      if ((H.acc += dt) >= 1) { H.acc = 0; const by = this.ents.get(H.by) || { id: H.by };
        for (const p of this.targets) if (p.zone === H.zone && p.hp > 0 && !p.roll && Math.hypot(p.x - H.x, p.z - H.z) <= H.r) this.skillOn(p, H.on, by, H.base); }
      if (H.t <= 0) this.hazards.splice(i, 1); }
  }
}
