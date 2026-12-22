// Creatures' own skills. Two or three per kind, in ENEMY_SKILL (shared/bestiary.js): a red shape on the
// ground first (the 'eskill' event, w seconds to get out or roll), then the blow and what it does to whoever it
// catches. A player is never the target of two skills within eskT, so a pack can't chain them. Part of the Sim
// (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
import { walkable } from '../path.js';
import { ENEMY_SKILL } from '../bestiary.js';
import { dist, rnd } from './maths.js';
import { chooseSkill } from './enemy-tactics.js';
import { shootMissile } from './missiles.js';

const r2 = v => +v.toFixed(2);
const GAP = 2.5; // seconds between one creature's casts, whichever skills they are (two or three skills each)

export class EnemySkillsPart {
  // Keep a committed cast locked to the shape the player saw.
  tickSkill(creature, dt, t) {
    const L = ENEMY_SKILL[creature.kind];
    const B = (creature.sk ||= { cd: L.map(K => (K.cd ? rnd(2, K.cd[0]) : 0)), cast: null, gap: 0, raged: false });
    // (tests and the dev `pack` command hold them off with one number)
    if (!Array.isArray(B.cd)) {
      B.cd = L.map(() => B.cd);
      B.gap ||= 0;
    }
    for (let index = 0; index < B.cd.length; index++) {
      B.cd[index] -= dt;
    }
    B.gap -= dt;
    if (B.cast) return this.skillCast(creature, B.cast.K, B.cast, dt);
    if (B.gap > 0 || !t || t.hp <= 0 || t.zone !== creature.zone || this.time - (creature.swungAt ?? -9) < 0.6) {
      return false;
    }
    const distance = dist(creature, t);
    const busy = (t.eskT || 0) > this.time;
    const pick = chooseSkill(creature, L, distance, busy);
    if (pick < 0) return false;
    B.lastSkill = pick;
    const K = L[pick];
    const a =
      K.sh === 'back' ? Math.atan2(creature.x - t.x, creature.z - t.z) : Math.atan2(t.x - creature.x, t.z - creature.z);
    creature.rot = K.sh === 'back' ? a + Math.PI : a;
    creature.path = [];
    if (K.sh === 'rage') B.raged = true;
    else B.cd[pick] = rnd(K.cd[0], K.cd[1]) * (creature.def.elite ? 0.8 : 1);
    B.gap = K.sh === 'back' ? 0.8 : GAP;
    const C = (B.cast = { K, t: K.w, a, x: creature.x, z: creature.z, tid: t.id });
    if (K.sh === 'circle' || K.sh === 'pool' || K.sh === 'bolt') {
      C.x = t.x;
      C.z = t.z;
    }
    if (K.sh === 'lunge' || K.sh === 'back') {
      const grid = this.grids[creature.zone];
      const L2 = K.sh === 'back' ? K.len : Math.min(K.len, distance + 1.5);
      const sine = Math.sin(a);
      const cosine = Math.cos(a);
      C.len = 0;
      for (let s = 0.25; s <= L2; s += 0.25) {
        if (!walkable(grid, creature.x + sine * s, creature.z + cosine * s)) break;
        C.len = s;
      }
    }
    // the first on you, the rest round you
    if (K.sh === 'barrage') {
      const grid = this.grids[creature.zone];
      C.at = [[r2(t.x), r2(t.z)]];
      for (let k = 1, tries = 0; k < K.k && tries < 30; tries++) {
        const q = rnd(0, 6.283);
        const r = rnd(K.r * 1.1, K.spread);
        const x = t.x + Math.sin(q) * r;
        const z = t.z + Math.cos(q) * r;
        if (walkable(grid, x, z) && C.at.every(([ax, az]) => Math.hypot(ax - x, az - z) > K.r * 1.2)) {
          C.at.push([r2(x), r2(z)]);
          k++;
        }
      }
    }
    if (K.sh === 'back' || K.sh === 'rage') {
      this.events.push({
        e: 'eskill',
        id: creature.id,
        sh: K.sh,
        x: r2(creature.x),
        z: r2(creature.z),
        a: r2(a),
        t: K.w,
        ...(C.len != null && { len: r2(C.len) }),
      });
      return true;
    }
    if (K.sh !== 'howl') t.eskT = this.time + K.w + 0.8;
    const event = { e: 'eskill', id: creature.id, sh: K.sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(a), t: K.w };
    if (K.r) event.r = K.r;
    if (K.arc) event.arc = K.arc;
    if (K.sh === 'line') event.len = K.len;
    if (C.len != null) event.len = r2(C.len);
    if (K.wd) event.wd = K.wd;
    if (K.leap) event.leap = 1;
    if (C.at) event.at = C.at;
    this.events.push(event);
    return true;
  }

  skillCast(e, K, C, dt) {
    e.path = [];
    e.state = 'fight';
    C.t -= dt;
    if (C.go) {
      // the dash after a lunge, a leap or a step back
      e.state = 'run';
      const k = 1 - Math.max(0, C.t) / C.T;
      e.x = C.fx + (C.tx - C.fx) * k;
      e.z = C.fz + (C.tz - C.fz) * k;
      if (C.t > 0) return true;
      e.sk.cast = null;
      if (K.leap) this.skillLand(e, K, C);
      return true;
    }
    if (C.t > 0) return true;
    if (K.leap || K.sh === 'lunge' || K.sh === 'back') {
      // off it goes: a leap lands on the circle, a lunge bites along its line on the way, a step back just goes
      const tx = K.leap ? C.x : C.x + Math.sin(C.a) * C.len;
      const tz = K.leap ? C.z : C.z + Math.cos(C.a) * C.len;
      let T;
      if (K.leap) {
        T = 0.35;
      } else if (K.sh === 'back') {
        T = 0.3;
      } else {
        T = 0.25;
      }
      Object.assign(C, { go: true, T, t: T, fx: e.x, fz: e.z, tx, tz });
      if (K.leap && !walkable(this.grids[e.zone], tx, tz)) {
        C.tx = e.x;
        C.tz = e.z;
      }
      if (K.sh === 'lunge') this.skillLand(e, K, C);
      return true;
    }
    e.sk.cast = null;
    this.skillLand(e, K, C);
    return true;
  }

  // the skill goes off: who it catches, and the 'eboom' event for the client
  skillLand(creature, K, C) {
    const sh = K.sh;
    const out = { e: 'eboom', id: creature.id, sh, el: K.el, x: r2(C.x), z: r2(C.z), a: r2(C.a) };
    if (sh === 'howl') {
      for (const entity of this.ents.values()) {
        if (
          entity.kind !== 'player' &&
          entity.hp > 0 &&
          entity.zone === creature.zone &&
          (entity === creature || (entity.spawn?.pack && entity.spawn.pack === creature.spawn?.pack)) &&
          dist(entity, creature) <= K.r
        ) {
          entity.atkMul = K.atk;
          entity.howlT = K.dur;
        }
      }
      this.events.push({ e: 'howl', id: creature.id });
      return;
    }
    if (sh === 'rage') {
      creature.atkMul = K.atk;
      creature.howlT = K.dur;
      creature.rageT = K.dur;
      creature.rageSpd = K.spd;
      this.events.push({ e: 'rage', id: creature.id });
      return;
    }
    if (sh === 'bolt') {
      shootMissile(this, creature, C, {
        speed: K.speed,
        range: K.range + 2,
        power: K.mult,
        on: K.on,
        element: K.el,
      });
      return;
    }
    if (sh === 'pool') {
      (this.hazards ||= []).push({
        zone: creature.zone,
        x: C.x,
        z: C.z,
        r: K.r,
        t: K.dur,
        acc: 0.5,
        by: creature.id,
        on: K.on,
        base: rnd(creature.def.dmg[0], creature.def.dmg[1]) * creature.dmgMul * K.mult,
      });
      this.events.push({ ...out, r: K.r, t: K.dur });
      return;
    }
    const sine = Math.sin(C.a);
    const cosine = Math.cos(C.a);
    for (const target of this.targets) {
      if (target.zone !== creature.zone || target.hp <= 0) continue;
      const ox = target.x - C.x;
      const oz = target.z - C.z;
      const distance = Math.hypot(ox, oz);
      let hit = false;
      if (sh === 'ring' || sh === 'circle') {
        hit = distance <= K.r;
      } else if (sh === 'barrage') {
        hit = C.at.some(([x, z]) => Math.hypot(target.x - x, target.z - z) <= K.r);
      } else if (sh === 'cone') {
        let da = Math.atan2(ox, oz) - C.a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        hit = distance <= K.r + 0.3 && (Math.abs(da) <= K.arc || distance < 0.8);
      } else {
        const len = C.len ?? K.len;
        const along = ox * sine + oz * cosine;
        hit = along >= -0.3 && along <= len + 0.5 && Math.abs(ox * cosine - oz * sine) <= K.wd / 2 + 0.3;
      }
      // Second Wind (passive tree): rolled out of it
      if (
        target.id === C.tid &&
        target.S?.secondWind &&
        (!hit || target.roll) &&
        this.time - (target.rolledAt ?? -9) <= K.w + 0.6
      ) {
        target.st = Math.min(target.maxSt, target.st + target.S.secondWind);
        this.events.push({ e: 'fx', id: target.id, k: 'wind' });
      }
      if (!hit) continue;
      const rolled = !!target.roll;
      const h = rnd(creature.def.dmg[0], creature.def.dmg[1]) * creature.dmgMul * K.mult;
      this.damage(target, h, creature);
      if (!rolled && target.hp > 0) {
        this.skillOn(target, K.on, creature, h, sh === 'circle' ? C.x : creature.x, sh === 'circle' ? C.z : creature.z);
      }
    }
    if (C.at) out.at = C.at;
    if (K.r) out.r = K.r;
    if (K.arc) out.arc = K.arc;
    if (C.len != null || K.len) out.len = r2(C.len ?? K.len);
    if (K.wd) out.wd = K.wd;
    this.events.push(out);
  }

  // what a creature's skill does to whoever it caught (h: the hit's damage; burns and poison are shares of it)
  skillOn(player, on, e, h, x0 = e?.x, z0 = e?.z) {
    const was = !!player.fx?.chill;
    if (on.knock && x0 != null) this.knockBack(player, x0, z0, on.knock);
    if (on.pull && e?.x != null) this.pullTo(player, e);
    if (on.chill) this.chill(player, on.chill[0], on.chill[1], e);
    if (on.frzChilled && was) this.freeze(player, 1, e);
    if (on.frz) this.freeze(player, on.frz, e);
    if (on.stun) this.stun(player, on.stun, e);
    if (on.ign && e) this.ignite(player, e, h * on.ign, 3);
    if (on.psn && e) this.poison(player, e, h * on.psn, 4);
  }

  // a hook or a chain (Rotten Grasp, Grave Chain): drags you along the ground to stand in front of it
  pullTo(player, e) {
    // as with knockbacks
    if (player.S?.leg?.wardenstride || player.S?.ccImmune) return;
    const dx = e.x - player.x;
    const dz = e.z - player.z;
    const distance = Math.hypot(dx, dz);
    const far = distance - 1.3;
    if (far <= 0.2) return;
    const ux = dx / distance;
    const uz = dz / distance;
    const grid = this.grids[player.zone];
    let x = player.x;
    let z = player.z;
    for (let s = 0.25; s <= far; s += 0.25) {
      const nx = player.x + ux * s;
      const nz = player.z + uz * s;
      if (!walkable(grid, nx, nz)) break;
      x = nx;
      z = nz;
    }
    Object.assign(player, { x, z, path: [] });
    this.events.push({ e: 'knock', id: player.id, x: r2(x), z: r2(z), pull: 1 });
  }

  // lasting ground (a Rotting Dead's bile): its `on` once a second on whoever stands in it
  tickHazards(dt) {
    for (let index = this.hazards.length - 1; index >= 0; index--) {
      const hazard = this.hazards[index];
      hazard.t -= dt;
      if ((hazard.acc += dt) >= 1) {
        hazard.acc = 0;
        const by = this.ents.get(hazard.by) || { id: hazard.by };
        for (const target of this.targets) {
          if (
            target.zone === hazard.zone &&
            target.hp > 0 &&
            !target.roll &&
            Math.hypot(target.x - hazard.x, target.z - hazard.z) <= hazard.r
          ) {
            this.skillOn(target, hazard.on, by, hazard.base);
          }
        }
      }
      if (hazard.t <= 0) this.hazards.splice(index, 1);
    }
  }
}
