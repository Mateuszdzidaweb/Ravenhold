// Creatures' own skills (10 Dec 2026, the user: "the enemies should have some skills that they use during the fight. They
// should be able to stun the player, freeze, flame, knock etc depending on the enemy"). One per kind, in ENEMY_SKILL
// (shared/sim/common.js): a red shape on the ground first (the 'eskill' event, w seconds to get out or roll), then the blow
// and what it does to whoever it catches. A player is never the target of two skills within eskT, so a pack can't chain them.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
import { walkable } from '../path.js';
import { ENEMY_SKILL, dist, rnd } from './common.js';

const r2 = v => +v.toFixed(2);
export class EnemySkillsPart {
  // called from tickEnemy while it fights t; true = it is casting (nothing else this tick)
  tickSkill(e, dt, t) {
    const K = ENEMY_SKILL[e.kind]; if (K.sh === 'passive') return false;
    const B = e.sk ||= { cd: rnd(2, K.cd[0]), cast: null }; B.cd -= dt;
    if (B.cast) return this.skillCast(e, K, B.cast, dt);
    if (B.cd > 0 || !t || t.hp <= 0 || t.zone !== e.zone || this.time - (e.swungAt ?? -9) < 0.6) return false;
    const d = dist(e, t); if (d > K.range || d < (K.min || 0)) return false;
    if (K.sh !== 'howl' && (t.eskT || 0) > this.time) return false;   // someone else is already casting at them
    const a = Math.atan2(t.x - e.x, t.z - e.z); e.rot = a; e.path = [];
    B.cd = rnd(K.cd[0], K.cd[1]) * (e.def.elite ? 0.8 : 1);
    const C = B.cast = { t: K.w, a, x: e.x, z: e.z, tid: t.id };
    if (K.sh === 'circle' || K.sh === 'pool' || K.sh === 'bolt') { C.x = t.x; C.z = t.z; }
    if (K.sh === 'lunge') { const g = this.grids[e.zone], L = Math.min(K.len, d + 1.5), ux = Math.sin(a), uz = Math.cos(a); C.len = 0;
      for (let s = 0.25; s <= L; s += 0.25) { if (!walkable(g, e.x + ux * s, e.z + uz * s)) break; C.len = s; } }
    if (K.sh !== 'howl') t.eskT = this.time + K.w + 0.8;
    const ev = { e: 'eskill', id: e.id, sh: K.sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(a), t: K.w };
    if (K.r) ev.r = K.r; if (K.arc) ev.arc = K.arc; if (K.sh === 'line') ev.len = K.len; if (C.len != null) ev.len = r2(C.len); if (K.wd) ev.wd = K.wd; if (K.leap) ev.leap = 1;
    this.events.push(ev); return true;
  }
  skillCast(e, K, C, dt) {
    e.path = []; e.state = 'fight'; C.t -= dt;
    if (C.go) {   // the dash after a lunge or a leap
      e.state = 'run'; const k = 1 - Math.max(0, C.t) / C.T; e.x = C.fx + (C.tx - C.fx) * k; e.z = C.fz + (C.tz - C.fz) * k;
      if (C.t > 0) return true;
      e.sk.cast = null; if (K.leap) this.skillLand(e, K, C); return true; }
    if (C.t > 0) return true;
    if (K.leap || K.sh === 'lunge') {   // off it goes: a leap lands on the circle, a lunge bites along its line on the way
      const tx = K.leap ? C.x : C.x + Math.sin(C.a) * C.len, tz = K.leap ? C.z : C.z + Math.cos(C.a) * C.len;
      Object.assign(C, { go: true, T: K.leap ? 0.35 : 0.25, t: K.leap ? 0.35 : 0.25, fx: e.x, fz: e.z, tx, tz });
      if (K.leap && !walkable(this.grids[e.zone], tx, tz)) { C.tx = e.x; C.tz = e.z; }
      if (!K.leap) this.skillLand(e, K, C); return true; }
    e.sk.cast = null; this.skillLand(e, K, C); return true;
  }
  // the skill goes off: who it catches, and the 'eboom' event for the client
  skillLand(e, K, C) {
    const sh = K.sh, out = { e: 'eboom', id: e.id, sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(C.a) };
    if (sh === 'howl') { for (const o of this.ents.values()) if (o.kind !== 'player' && o.hp > 0 && o.zone === e.zone && (o === e || o.spawn?.pack && o.spawn.pack === e.spawn?.pack) && dist(o, e) <= K.r) { o.atkMul = K.atk; o.howlT = K.dur; }
      this.events.push({ e: 'howl', id: e.id }); return; }
    if (sh === 'bolt') { this.throwShard(e, C.x, C.z, { speed: K.speed, range: K.range + 2, on: K.on, mult: K.mult, el: K.el }); return; }
    if (sh === 'pool') { (this.hazards ||= []).push({ zone: e.zone, x: C.x, z: C.z, r: K.r, t: K.dur, acc: 0.5, by: e.id, on: K.on, base: rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * K.mult });
      this.events.push({ ...out, r: K.r, t: K.dur }); return; }
    const ux = Math.sin(C.a), uz = Math.cos(C.a);
    for (const p of this.targets) { if (p.zone !== e.zone || p.hp <= 0) continue;
      const ox = p.x - C.x, oz = p.z - C.z, d = Math.hypot(ox, oz); let hit = false;
      if (sh === 'ring' || sh === 'circle') hit = d <= K.r;
      else if (sh === 'cone') { let da = Math.atan2(ox, oz) - C.a; da = Math.atan2(Math.sin(da), Math.cos(da)); hit = d <= K.r + 0.3 && (Math.abs(da) <= K.arc || d < 0.8); }
      else { const len = C.len ?? K.len, along = ox * ux + oz * uz; hit = along >= -0.3 && along <= len + 0.5 && Math.abs(ox * uz - oz * ux) <= K.wd / 2 + 0.3; }
      if (p.id === C.tid && p.S?.secondWind && (!hit || p.roll) && this.time - (p.rolledAt ?? -9) <= K.w + 0.6) { p.st = Math.min(p.maxSt, p.st + p.S.secondWind); this.events.push({ e: 'fx', id: p.id, k: 'wind' }); }   // Second Wind (passive tree): rolled out of it
      if (!hit) continue;
      const rolled = !!p.roll, h = rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * K.mult; this.damage(p, h, e);
      if (!rolled && p.hp > 0) this.skillOn(p, K.on, e, h, sh === 'circle' ? C.x : e.x, sh === 'circle' ? C.z : e.z); }
    if (K.r) out.r = K.r; if (K.arc) out.arc = K.arc; if (C.len != null || K.len) out.len = r2(C.len ?? K.len); if (K.wd) out.wd = K.wd;
    this.events.push(out);
  }
  // what a creature's skill does to whoever it caught (h: the hit's damage; burns and poison are shares of it)
  skillOn(p, on, e, h, x0 = e?.x, z0 = e?.z) {
    const was = !!p.fx?.chill;
    if (on.knock && x0 != null) this.knockBack(p, x0, z0, on.knock);
    if (on.chill) this.chill(p, on.chill[0], on.chill[1], e);
    if (on.frzChilled && was) this.freeze(p, 1, e);
    if (on.frz) this.freeze(p, on.frz, e);
    if (on.stun) this.stun(p, on.stun, e);
    if (on.ign && e) this.ignite(p, e, h * on.ign, 3);
    if (on.psn && e) this.poison(p, e, h * on.psn, 4);
  }
  // lasting ground (a Rotting Dead's bile): its `on` once a second on whoever stands in it
  tickHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) { const H = this.hazards[i]; H.t -= dt;
      if ((H.acc += dt) >= 1) { H.acc = 0; const by = this.ents.get(H.by) || { id: H.by };
        for (const p of this.targets) if (p.zone === H.zone && p.hp > 0 && !p.roll && Math.hypot(p.x - H.x, p.z - H.z) <= H.r) this.skillOn(p, H.on, by, H.base); }
      if (H.t <= 0) this.hazards.splice(i, 1); }
  }
}
