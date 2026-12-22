// Combat: learning and using skills, attacks and rolls; what a blow does, and the other parts of combat, are in combat/.
// Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { DUNGEONS } from '../dungeon.js';
import { OURO, RUNES } from '../items.js';
import { walkable } from '../path.js';
import { ACTIVE, POINT_RANKS, STAMINA, aimOf, rankReq, rankTier, skillMult, skillRadius } from '../skills.js';
import { canBePulled, pullTowards } from './combat/pull.js';
import { CONCUSSION, AFTERSHOCK, CHARGE_W } from '../gems.js'; // the warrior's gems
import {
  ECHO_DELAY,
  FRENZY,
  NO_GEMS,
  PIERCE_W,
  RAIN,
  SALVO,
  TEMPO,
  TETHER,
  SHOWER,
  COMET,
  VORTEX,
  CLUSTER,
  MINEFIELD,
  BALLISTA,
  DOWNPOUR,
} from '../gems.js';
import { BAR_KEYS, dist, rankOf, rnd } from './common.js';

export class CombatPart {
  // ------------------------------------------------------------ skills
  learn(player, s) {
    const skill = ACTIVE[s];
    if (!skill || skill.cls !== player.cls || player.skillPts <= 0 || (skill.path && !player.skills[s])) {
      return;
    }
    // (points go up to M1; from there it takes skill books: readBook, items.js)
    const next = (player.skills[s] || 0) + 1;
    if (next > POINT_RANKS || player.level < rankReq(s, next)) return;
    player.skills[s] = next;
    player.skillPts--;
    player.dirty = true;
    // mastered (after a tree reset: back to the M it had reached)
    if (next === POINT_RANKS) {
      if (player.mem?.[s] > next) player.skills[s] = player.mem[s];
      this.events.push({ e: 'skillup', id: player.id, s, r: player.skills[s] });
    }
    if (next === 1) {
      const free = BAR_KEYS.find(barKey => !player.bar[barKey]);
      if (free) player.bar[free] = s;
    }
    this.qEvent(player, 'learn');
  }

  cast(player, m) {
    const s = m.s;
    const skill = ACTIVE[s];
    const rank = player.skills[s];
    if (!skill || !rank) return;
    if ((player.cds[s] || 0) > 0) return;
    // (Spellweaver: cheaper; The Ouroboros: free; Blood Magic: paid in life, never the last of it)
    if (
      !this.serpent(player) &&
      (player.S.bloodMagic
        ? player.hp <= skill.mana * (player.S.manaCost ?? 1)
        : player.mp < skill.mana * (player.S.manaCost ?? 1))
    ) {
      this.events.push({ e: 'nomana', id: player.id });
      return;
    }
    player.target = null;
    player.skill = null;
    player.skillPos = null;
    player.portal = null;
    player.pickup = null;
    const aim = aimOf(s);
    if (aim === 'self') return this.fire(player, s, null, null);
    if (aim === 'ground') {
      // a Mantle gem's Blizzard: round the archer, wherever they aimed
      if (skill.kind === 'zone' && player.G?.[s]?.mantle) {
        return this.fire(player, s, null, { x: player.x, z: player.z });
      }
      // a spot on the ground; sent an enemy instead (or nothing), aim where that enemy (or your target) stands
      let x = +m.x;
      let z = +m.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        let entity = this.ents.get(m.id || player.lastTarget);
        if (!this.canHurt(player, entity)) entity = this.nearestFoe(player, skill.range + 2);
        if (!entity) return this.events.push({ e: 'deny', id: player.id, msg: 'No target' });
        x = entity.x;
        z = entity.z;
      }
      if (skill.kind === 'vault') {
        const dx = x - player.x;
        const dz = z - player.z;
        const k = Math.min(1, skill.range / (Math.hypot(dx, dz) || 1));
        return this.fire(player, s, null, { x: player.x + dx * k, z: player.z + dz * k });
      }
      player.skill = s;
      player.skillPos = { x, z };
      return;
    }
    // no target given, or it's gone: the nearest creature in reach that is fighting
    let entity = this.ents.get(m.id || player.lastTarget);
    if (!this.canHurt(player, entity)) {
      entity = this.nearestFoe(player, this.skillRange(player, s) + 2);
    }
    if (!entity) return this.events.push({ e: 'deny', id: player.id, msg: 'No target' });
    player.skill = s;
    player.target = entity.id;
    player.repathT = 0;
  }

  // the nearest foe in reach for a skill cast at nothing: only creatures already fighting, or a player in PvP
  // The Ouroboros (the Legendary ring) awake on a player: its window of free skills
  serpent(player) {
    return !!(player.S?.leg?.ouroboros && player.buffs?.some(buff => buff.s === 'ouro'));
  }

  skillRange(player, s) {
    const skill = ACTIVE[s];
    if (aimOf(s) === 'ground' || skill.kind === 'charge') return skill.range;
    if (skill.kind === 'fissure') return skill.len * 0.7;
    /* (Fault Line: cast from up to 7 m) */ /* (charge: Shield Charge runs from that far) */ return player.S.ranged ||
      skill.kind === 'multishot' ||
      skill.kind === 'barrage'
      ? player.S.range
      : player.S.range;
  }

  // attacks a second, now (Deadly Momentum, the passive tree: 15% faster if you moved in the last second, 10% slower if
  // not)
  apsNow(player) {
    return player.S.momentum
      ? player.S.aps * (this.time - (player.movedAt ?? -9) <= 1 ? 1.25 : 0.9) /* Deadly Momentum */
      : player.S.aps;
  }

  // Lucky Strike (passive tree): double damage
  rollHit(player, mult) {
    const crit = Math.random() * 100 < player.S.crit;
    const lucky = player.S.luckyHit > 0 && Math.random() * 100 < player.S.luckyHit;
    return {
      dmg: rnd(player.S.dmgMin, player.S.dmgMax) * mult * (crit ? player.S.critMulti / 100 : 1) * (lucky ? 2 : 1),
      crit,
    };
  }

  // the passive tree's playstyle nodes on an attack or a single arrow: Twin Shot (a second arrow at another enemy
  // nearby, or a second blow in melee) and Piercing Shots (on through the target to the next enemy behind it; in melee,
  // one beside it)
  attackExtras(player, t, h, t0, src, mult = 1) {
    const stats = player.S;
    const roll = c => c > 0 && Math.random() * 100 < c;
    if (roll(stats.twinCh)) {
      if (stats.ranged) {
        let o = null;
        let nearestDistance = 6;
        for (const entity of this.ents.values()) {
          if (entity !== t && entity.zone === t.zone && this.canHurt(player, entity)) {
            const distance = dist(entity, t);
            if (distance < nearestDistance && dist(player, entity) <= stats.range) {
              nearestDistance = distance;
              o = entity;
            }
          }
        }
        const tt = o || t;
        this.events.push({ e: 'shoot', id: player.id, tid: tt.id, w: stats.weapon, el: player.mastery?.[0], twin: 1 });
        player.hitQ.push({ t: t0 + 0.12, tid: tt.id, ...this.rollHit(player, mult), any: true, src });
      } else {
        player.hitQ.push({ t: t0 + 0.2, tid: t.id, ...this.rollHit(player, mult), src });
      }
    }
    if (roll(stats.pierceCh)) {
      let o = null;
      let nearestDistance = stats.ranged ? 8 : 2.6;
      if (stats.ranged) {
        const angle = Math.atan2(t.x - player.x, t.z - player.z);
        const sine = Math.sin(angle);
        const cosine = Math.cos(angle);
        for (const entity of this.ents.values()) {
          if (entity === t || entity.zone !== t.zone || !this.canHurt(player, entity)) continue;
          const dx = entity.x - t.x;
          const dz = entity.z - t.z;
          const along = dx * sine + dz * cosine;
          if (along > 0 && along < nearestDistance && Math.abs(dx * cosine - dz * sine) < 1.0) {
            nearestDistance = along;
            o = entity;
          }
        }
      } else {
        for (const entity of this.ents.values()) {
          if (entity === t || entity.zone !== player.zone || !this.canHurt(player, entity)) continue;
          const distance = dist(entity, player);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            o = entity;
          }
        }
      }
      if (o) {
        player.hitQ.push({
          t: t0 + (stats.ranged ? nearestDistance / 32 : 0.05),
          tid: o.id,
          dmg: h.dmg * (stats.ranged ? 0.7 : 0.5),
          crit: h.crit,
          any: true,
          src: 'pierce',
        });
      }
    }
  }

  // o.free: an Echo gem's recast (no mana, no cooldown, not counted, no echo of its own)
  fire(player, s, target, pos, o = {}) {
    // (Pounce: leaps and charges, passive tree) // (o.from, o.mult: a Ballista gem's turret firing the skill from its
    // own spot, for its share: zonePulse)
    const skill = ACTIVE[s];
    const rank = rankOf(player, s);
    const G = player.G?.[s] || NO_GEMS;
    let mult =
      (o.mult ?? skillMult(s, rank) * G.dmg) *
      (player.S?.leapDmg && (skill.kind === 'leap' || skill.kind === 'vault' || skill.kind === 'charge')
        ? 1 + player.S.leapDmg / 100
        : 1);
    let ov = false;
    const from = o.from || player;
    // the transform gems (shared/gems.js): a Shape gem changes how a shot is loosed (shaped, shapedShot); cast numbers
    // this cast for its Strike gems (once a cast); q0: where its hits start in the queue
    // (lined: a Pierce gem on Forked Volley or Hail Barrage, each arrow a line)
    const shaped = G.shape && (skill.kind === 'single' || skill.kind === 'cone') ? G.shape : null;
    const lined = G.shape === 'pierce' && (skill.kind === 'multishot' || skill.kind === 'barrage');
    const cast = (player.castN = (player.castN || 0) + 1);
    const q0 = player.hitQ.length;
    // the skill's gems (shared/gems.js): Overcharge doubles every nth cast; Echo queues a free recast; Frenzy stacks
    // attack speed
    if (!o.free && G !== NO_GEMS) {
      if (G.nth) {
        const N = (player.gemN ||= {});
        N[s] = (N[s] || 0) + 1;
        if (N[s] % G.nth === 0) {
          ov = true;
          mult *= 2;
        }
      }
      if (G.echo && skill.kind !== 'leap' && skill.kind !== 'vault' && Math.random() < G.echo) {
        (player.echoQ ||= []).push({ t: ECHO_DELAY, s, tid: target?.id, x: pos?.x, z: pos?.z });
      }
      if (G.frenzy) {
        const buff = player.buffs.find(buff => buff.s === 'frenzy');
        if (buff) {
          buff.n = Math.min(FRENZY.max, buff.n + 1);
          buff.t = FRENZY.dur;
          buff.stats.asPct = G.frenzy * buff.n;
        } else {
          player.buffs.push({ s: 'frenzy', t: FRENZY.dur, n: 1, stats: { asPct: G.frenzy } });
        }
        this.recalc(player);
      }
      // Tempo on a skill without a cooldown: cast in a row (within TEMPO.window s), it ramps up, TEMPO.max times
      if (G.tempoRamp && !skill.cd) {
        const T = (player.tempo ||= {});
        const r = T[s];
        const n = r && this.time - r.at <= TEMPO.window ? Math.min(TEMPO.max, r.n + 1) : 1;
        T[s] = { n, at: this.time };
        mult *= 1 + G.tempoRamp * (n - 1);
      }
    }
    // Tempo on another skill with a cooldown: this cast shortens it
    if (!o.free) {
      for (const key in player.G || {}) {
        if (key !== s && player.G[key].tempoCd && ACTIVE[key]?.cd && player.cds[key] > 0) {
          player.cds[key] = Math.max(0, player.cds[key] - player.G[key].tempoCd);
        }
      }
    }
    // The Ouroboros awake: skills are free
    const cost = o.free || this.serpent(player) ? 0 : skill.mana * (player.S.manaCost ?? 1) * G.mana;
    if (player.S.bloodMagic) {
      player.hp = Math.max(1, player.hp - cost);
      player.lastHurt = this.time;
    } else {
      player.mp -= cost;
    }
    if (cost && player.S.leg?.ouroboros && (player.ouroMp = (player.ouroMp || 0) + cost) >= OURO.mana) {
      // ...and every OURO.mana spent wakes it
      player.ouroMp = 0;
      player.buffs.push({ s: 'ouro', t: OURO.dur, stats: {} });
      this.events.push({ e: 'fx', id: player.id, k: 'ouro' });
    }
    // Spellweaver, Quickened Mind (passive tree); Haste (gem)
    if (!o.free) {
      player.cds[s] = (skill.cd || 0.25) * (1 - (player.S.cdr || 0) / 100) * (skill.cd ? G.cd : 1);
      player.atkCd = (1 / this.apsNow(player)) * (skill.cd ? 1 : G.cast);
    }
    player.dirty = true;
    if (player.kind === 'player') this.qEvent(player, 'cast');
    const event = { e: 'skill', id: player.id, s };
    const learnedRank = player.skills[s] || 0;
    const look = rankTier(learnedRank);
    if (look) {
      event.mt = look;
      const archerPath =
        skill.cls === 'archer' && (skill.el === 'fire' || skill.el === 'poison' || skill.el === 'lightning');
      if (skill.el === 'frost' || archerPath) {
        event.rank = learnedRank;
      }
    }
    if (target) event.tid = target.id;
    if (pos) {
      event.x = +pos.x.toFixed(2);
      event.z = +pos.z.toFixed(2);
    }
    if (ov) event.ov = 1;
    if (o.free) event.echo = 1;
    // for the client's effects (len: how far past its target a piercing arrow flies)
    if (shaped || lined) {
      event.shape = shaped || 'pierce';
      if (event.shape === 'pierce') event.len = G.len;
    }
    // a Multiply gem's second arrow (the client's phantom)
    if (G.twin && target && (skill.kind === 'single' || skill.kind === 'cone' || skill.kind === 'pierce')) {
      event.twin = 1;
    }
    // a Comet gem's Flame Vault: the client trails flame through the leap
    if (G.comet) event.comet = 1;
    // a Return gem (shared/gems.js): the arrow flies back (returnFlight below; the client draws it)
    const returning = G.ret && target && (skill.kind === 'single' || skill.kind === 'cone' || skill.kind === 'pierce');
    if (returning) event.ret = 1;
    if (G.ballista && !o.from) {
      // a Ballista gem (shared/gems.js): the cast plants a ballista a step ahead of the archer instead, which fires the
      // skill from there at the nearest enemy every BALLISTA.gap s (zonePulse: fire with o.from and o.mult); one at a
      // time (spawnZone)
      event.ballista = 1;
      this.events.push(event);
      const a = target ? Math.atan2(target.x - player.x, target.z - player.z) : player.rot;
      const bx = player.x + Math.sin(a) * 0.9;
      const bz = player.z + Math.cos(a) * 0.9;
      const ok = walkable(this.grids[player.zone], bx, bz);
      this.spawnZone(player, s, ok ? bx : player.x, ok ? bz : player.z, mult * G.ballista, 0.35, {
        k: 'ballista',
        r: BALLISTA.range,
        dur: Math.max(BALLISTA.dur, skill.cd || 0),
        tick: Math.max(BALLISTA.gap, (skill.cd || 0) / BALLISTA.cdShots),
      });
      return;
    } /* a skill with a cooldown: BALLISTA.cdShots shots a cooldown (the turret stays the cooldown), not one every 0.6 s */
    // (a ballista's shot: drawn from the turret, not the archer)
    if (o.from) {
      this.events.push({
        e: 'bshot',
        id: player.id,
        s,
        tid: target?.id,
        zid: o.zid,
        x: +o.from.x.toFixed(2),
        z: +o.from.z.toFixed(2),
        ...(event.twin && { twin: 1 }),
        ...(event.ret && { ret: 1 }),
      });
    } else {
      this.events.push(event);
    }
    // (windup: a warrior's heavy blow lands after the draw-back)
    const travel = t => (player.S.ranged ? dist(from, t) / 32 : skill.windup ?? 0.25);
    if (skill.kind === 'single') {
      if (shaped) {
        this.shapedShot(player, s, target, mult, G, shaped, travel(target), cast, from);
      } else {
        if (skill.execute && target.hp < target.maxHp * (skill.execute.below + G.headsman)) {
          mult *= 1 + skill.execute.bonus;
        } /* Execute: double against an enemy that low (a Headsman gem raises the line); stun, conc, sunder: Shield Bash and its Concussion gem, a Sunder gem, applied as the hit lands (sim.js) */
        // (Power Shot marks the party's quarry: party.js)
        if (player.kind === 'player') this.huntMark(player, s, target);
        const h = this.rollHit(player, mult);
        player.hitQ.push({
          t: travel(target),
          tid: target.id,
          ...h,
          any: player.S.ranged || true,
          src: s,
          ...(skill.stun && { stun: skill.stun * (1 + G.concussion), conc: G.concussion ? CONCUSSION.r : 0 }),
          ...(G.sunder && { sunder: G.sunder }),
        });
        if (player.kind === 'player') this.attackExtras(player, target, h, travel(target), s, mult);
        if (returning) this.returnFlight(player, from, target, mult * G.ret, s, travel(target));
      }
    } else if (skill.kind === 'buff') {
      player.buffs = player.buffs.filter(buff => buff.s !== s);
      const k = 1 + skill.per * (rank - 1);
      const buff = {
        s,
        t: skill.dur * G.zoneDur,
        d: skill.dur * G.zoneDur,
        stats: Object.fromEntries(Object.entries(skill.buff).map(([a, v]) => [a, Math.round(v * k)])),
        imb: skill.imbue,
        ward: skill.ward,
        leech: skill.leech,
      };
      const hp0 = player.maxHp;
      player.buffs.push(buff);
      this.recalc(player);
      // (a Shield Wall: its extra life comes with it)
      if (player.maxHp > hp0) player.hp = Math.min(player.maxHp, player.hp + player.maxHp - hp0);
      // a Beacon gem (shared/gems.js): the buff also covers every ally within G.beacon m (the other players in the
      // zone it can't hurt), as long and as strong (the 'beacon' event draws it)
      if (G.beacon) {
        const to = [];
        for (const entity of this.ents.values()) {
          if (
            entity !== player &&
            entity.kind === 'player' &&
            entity.hp > 0 &&
            entity.zone === player.zone &&
            !this.canHurt(player, entity) &&
            dist(player, entity) <= G.beacon
          ) {
            entity.buffs = entity.buffs.filter(buff => buff.s !== s);
            entity.buffs.push({ ...buff, stats: { ...buff.stats }, from: player.id });
            this.recalc(entity);
            to.push(entity.id);
          }
        }
        // (War Cry rallies the party: party.js)
        this.events.push({ e: 'beacon', id: player.id, s, r: G.beacon, to });
      } else if (player.kind === 'player') this.rally(player, s, buff);
    } else if (skill.kind === 'fork') {
      // the arrow hits its target, then forks to the nearest others (Lightning Arrow) or jumps on from enemy to enemy
      // (Chain Lightning)
      const t0 = travel(target);
      const hit = new Set([target.id]);
      let from = target;
      let share = skill.share;
      player.hitQ.push({ t: t0, tid: target.id, ...this.rollHit(player, mult), any: true, src: s });
      for (let index = 0; index < skill.forks + (player.S.chains || 0); index++) {
        let best = null;
        let reach = skill.reach;
        for (const entity of this.ents.values()) {
          if (!hit.has(entity.id) && entity.zone === target.zone && this.canHurt(player, entity)) {
            const distance = dist(entity, from);
            if (distance < reach) {
              reach = distance;
              best = entity;
            }
          }
        }
        if (!best) break;
        hit.add(best.id);
        player.hitQ.push({
          t: t0 + 0.08 * (skill.chain ? index + 1 : 1),
          tid: best.id,
          ...this.rollHit(player, mult * share),
          any: true,
          src: 'chain',
          arc: from.id,
          bolt: skill.bolt,
        });
        if (skill.chain) {
          from = best;
          share *= skill.share;
        }
      }
    } else if (skill.kind === 'cone') {
      const t0 = travel(target);
      const angle = Math.atan2(target.x - player.x, target.z - player.z);
      const cone = skill.cone;
      const reach = skill.reach * G.area;
      const burst = skill.burst * G.area;
      event.aim = angle;
      if (G.area !== 1) event.area = G.area;
      // (Ice Shot's crystal: the Charge gem's, strikeGems; a Return gem: the arrow back, the shards stay)
      if (shaped) {
        this.shapedShot(player, s, target, mult, G, shaped, t0, cast, from);
      } else {
        player.hitQ.push({ t: t0, tid: target.id, ...this.rollHit(player, mult), any: true, src: s });
        if (returning) this.returnFlight(player, from, target, mult * G.ret, s, t0);
      }
      for (const entity of this.ents.values()) {
        if (entity === target || !this.canHurt(player, entity)) continue;
        const dx = entity.x - target.x;
        const dz = entity.z - target.z;
        const distance = Math.hypot(dx, dz);
        if (distance > Math.max(reach, burst) || distance < 0.01) continue;
        const da = Math.abs(((Math.atan2(dx, dz) - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (distance <= burst || (distance <= reach && da < cone)) {
          player.hitQ.push({
            t: t0 + distance / 40,
            tid: entity.id,
            ...this.rollHit(player, mult * skill.share),
            any: true,
            src: s,
            mult: mult * skill.share,
          });
        }
      }
    } else if (skill.kind === 'fissure') {
      // Fault Line (Earthbreaker): the slam lands after the windup and a crack runs out along the aim, hitting each
      // enemy in its way as it gets there (36 m/s, pierceLine); a Long Fault gem runs it further
      event.len = +(skill.len * (1 + G.faultLen) * this.quakeK(player)).toFixed(1);
      this.pierceLine(player, target, event.len, skill.width, mult, s, (skill.windup ?? 0.3) - 0.15);
    } else if (skill.kind === 'pierce') {
      event.len = skill.len * G.area;
      // passes through every enemy in a line towards the target
      this.pierceLine(player, target, skill.len * G.area, skill.width, mult, s, 0, from);
      // a Return gem: back from the end of the line
      if (returning) {
        const L = skill.len * G.area;
        const angle = Math.atan2(target.x - from.x, target.z - from.z);
        this.returnFlight(
          player,
          from,
          { x: from.x + Math.sin(angle) * L, z: from.z + Math.cos(angle) * L },
          mult * G.ret,
          s,
          0.15 + L / 36,
        );
      }
      // a burning arrow through a brazier lights it
      if (skill.el === 'fire') {
        const D = player.dg && this.dungeons.get(player.dg);
        const angle = Math.atan2(target.x - from.x, target.z - from.z);
        const sine = Math.sin(angle);
        const cosine = Math.cos(angle);
        if (D?.ob) {
          for (const brazier of DUNGEONS[D.key].braziers) {
            const dx = brazier.x - player.x;
            const dz = brazier.z - player.z;
            const along = dx * sine + dz * cosine;
            if (along > 0 && along < skill.len && Math.abs(dx * cosine - dz * sine) < skill.width + 0.6) {
              this.fireAt(player, brazier.x, brazier.z, 0);
            }
          }
        }
      }
    } else if (skill.kind === 'zone') {
      const dly = G.mantle ? 0.2 : Math.hypot(pos.x - player.x, pos.z - player.z) / 30 + 0.2;
      // a Minefield gem (shared/gems.js): G.minefield smaller traps on a ring round the spot, each springing on its
      // own (a smaller trigger), G.mineShare of the hit; spawnZone keeps that many
      if (G.minefield && skill.zone.k === 'trap') {
        const a0 = Math.random() * Math.PI * 2;
        const r = skillRadius(s, rank) * MINEFIELD.r;
        const near = this.hitTargets(player, pos.x, pos.z, MINEFIELD.seek)
          .filter(o => !o.def?.boss)
          .sort(
            (u, v) => Math.hypot(u.x - pos.x, u.z - pos.z) - Math.hypot(v.x - pos.x, v.z - pos.z),
          ); /* the mines go down by the enemies nearest the spot, the rest on the ring */
        // (rearm: each mine springs twice, zonePulse)
        for (let index = 0; index < G.minefield; index++) {
          const a = a0 + (index / G.minefield) * Math.PI * 2;
          const o = near[index];
          this.spawnZone(
            player,
            s,
            o ? o.x : pos.x + Math.sin(a) * MINEFIELD.ring,
            o ? o.z : pos.z + Math.cos(a) * MINEFIELD.ring,
            mult * G.mineShare,
            dly + index * 0.05,
            { ...skill.zone, r, trigger: MINEFIELD.trigger, rearm: MINEFIELD.rearm },
          );
        }
      } else if (s === 'blizzard' || s === 'gas' || s === 'rod') {
        this.spawnZone(player, s, pos.x, pos.z, mult, dly, skill.zone, { rank: learnedRank });
      } else {
        this.spawnZone(player, s, pos.x, pos.z, mult, dly);
      }
      if (G.tether && skill.zone.k === 'rod') {
        const dx = player.x - pos.x;
        const dz = player.z - pos.z;
        const fraction = Math.min(1, TETHER.gap / (Math.hypot(dx, dz) || 1));
        const x = pos.x + dx * fraction;
        const z = pos.z + dz * fraction;
        this.spawnZone(player, s, x, z, mult * TETHER.rod2, dly + 0.15, skill.zone, { rank: learnedRank });
      }
    } else if (skill.kind === 'orb') {
      // Ball Lightning drifts from the archer towards the target
      const angle = Math.atan2(target.x - player.x, target.z - player.z);
      const speed = skill.zone.speed;
      this.spawnZone(player, s, player.x + Math.sin(angle), player.z + Math.cos(angle), mult, 0.15, skill.zone, {
        rank: learnedRank,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        ...(G.singularity && { sg: G.singularity * G.area }),
      });
    } else if (skill.kind === 'selfAoe') {
      // (cyclone, widearc: the warrior's Whirlwind and Cleave gems)
      const hits = (skill.hits || 1) + (G.cyclone || 0);
      const r = skill.radius * G.area * (skill.el === 'quake' ? this.quakeK(player) : 1);
      let who = this.hitTargets(player, player.x, player.z, r, skill.arc && !G.widearc ? player.rot : null);
      let windup = skill.windup ?? 0.22;
      // a Vortex gem (Frost Nova): the enemies around are dragged in first, and the nova bursts on all of them
      if (G.vortex) {
        who = this.vortex(player, r, G.vortex * G.area);
        windup += VORTEX.t;
      }
      // (stun: Ground Slam's stagger, Spire Wave's (an Impale gem: longer); wave: Spire Wave's spikes reach each enemy
      // at S.wave m/s)
      for (let index = 0; index < hits; index++) {
        for (const e of who) {
          player.hitQ.push({
            t: windup + index * 0.25 + (skill.wave ? dist(player, e) / skill.wave : 0),
            tid: e.id,
            ...this.rollHit(player, mult),
            any: true,
            src: s,
            ...(skill.stun && index === 0 && { stun: skill.stun + G.impale }),
          });
        }
      }
      // (the client's ring of spikes, as far as it reaches)
      if (skill.wave) event.r = +r.toFixed(1);
      // Tremor: the ground erupts again where it fell (a Deep Tremor gem: harder)
      if (skill.erupt) {
        const erupt = skill.erupt;
        (player.delayed ||= []).push({
          t: windup + erupt.delay,
          x: player.x,
          z: player.z,
          r: erupt.r * G.area * this.quakeK(player),
          mult: mult * erupt.mult * (1 + G.deepTremor),
          src: s,
          prime: 0,
          cast,
          fx: 'erupt',
        });
      }
      // an Aftershock gem: a second tremor over the same ground
      if (G.aftershock) {
        player.delayed = (player.delayed || []).concat([
          {
            t: windup + AFTERSHOCK.delay,
            x: player.x,
            z: player.z,
            r,
            mult: mult * G.aftershock,
            src: s,
            prime: 0,
            cast,
          },
        ]);
      }
    } else if (skill.kind === 'groundAoe') {
      // (melee: the warrior's slams at a spot, no arrow's flight)
      const hits = skill.hits || 1;
      const d0 = skill.melee ? 0 : Math.hypot(pos.x - player.x, pos.z - player.z) / 30;
      if (skill.pulses) {
        event.r = skill.radius * G.area;
        event.flight = d0;
        player.delayed ||= [];
        skill.pulses.forEach((pulse, index) => {
          player.delayed.push({
            t: d0 + skill.delay + index * skill.gap,
            x: pos.x,
            z: pos.z,
            r: event.r * pulse.scale,
            mult: mult * pulse.share,
            src: s,
            prime: index === 0,
            cast,
          });
        });
      } else if (s === 'explode' || s === 'meteor') {
        event.r = skill.radius * G.area;
        event.flight = d0;
      }
      if (skill.el === 'quake') {
        // Earthbreaker's slams at a spot: Molten Rift (molten ground after it: a Magma gem's longer) and Titan's Fall
        // (the maul's stun, then S.shocks aftershocks: a Cataclysm gem's more)
        // (spawnZone adds the Reach gem's area itself)
        const r = skill.radius * G.area * this.quakeK(player);
        const delay = skill.delay ?? 0.2;
        const after = skill.after && {
          ...skill.after,
          r: skill.after.r * this.quakeK(player),
          dur: skill.after.dur + G.magma,
        };
        (player.delayed ||= []).push({
          t: delay,
          x: pos.x,
          z: pos.z,
          r,
          mult,
          src: s,
          after,
          prime: 1,
          cast,
          fx: skill.big ? 'maul' : 'rift',
          ...(skill.stun && { stun: skill.stun }),
        });
        if (skill.shocks) {
          for (let index = 0; index < skill.shocks.n + G.cataclysm; index++) {
            player.delayed.push({
              t: delay + (index + 1) * skill.shocks.gap,
              x: pos.x,
              z: pos.z,
              r: r * 0.9,
              mult: mult * skill.shocks.mult,
              src: s,
              prime: 0,
              cast,
              fx: 'erupt',
            });
          }
        }
        event.r = +r.toFixed(1);
      } else if (!skill.pulses) {
        if (G.shower && skill.big) {
          // a Shower gem (Meteor Arrow): G.shower smaller meteors, the first on the spot, the rest on a ring round it,
          // SHOWER.gap s apart; the ground burns under the first; ev.pts for the client
          const a0 = Math.random() * Math.PI * 2;
          const pts = [];
          for (let index = 0; index < G.shower; index++) {
            const a = a0 + ((index - 1) / (G.shower - 1)) * Math.PI * 2;
            const x = index ? pos.x + Math.sin(a) * SHOWER.ring : pos.x;
            const z = index ? pos.z + Math.cos(a) * SHOWER.ring : pos.z;
            pts.push([+x.toFixed(2), +z.toFixed(2)]);
            player.delayed = (player.delayed || []).concat([
              {
                t: d0 + (skill.delay ?? 0.2) + index * SHOWER.gap,
                x,
                z,
                r: skill.radius * SHOWER.r * G.area,
                mult: mult * G.showerShare,
                src: s,
                after: index ? undefined : skill.after,
                prime: index ? 0 : 1,
                cast,
              },
            ]);
          }
          event.pts = pts;
        } else if (G.cluster && hits === 1 && !skill.big) {
          // a Cluster gem (Explosive Arrow): G.cluster bomblets, the first on the spot, the rest on a ring round it,
          // CLUSTER.gap s apart, each CLUSTER.r of the radius for G.clusterShare of the hit; ev.pts for the client
          const a0 = Math.random() * Math.PI * 2;
          const pts = [];
          for (let index = 0; index < G.cluster; index++) {
            const a = a0 + ((index - 1) / (G.cluster - 1)) * Math.PI * 2;
            const x = index ? pos.x + Math.sin(a) * CLUSTER.ring : pos.x;
            const z = index ? pos.z + Math.cos(a) * CLUSTER.ring : pos.z;
            pts.push([+x.toFixed(2), +z.toFixed(2)]);
            player.delayed = (player.delayed || []).concat([
              {
                t: d0 + (skill.delay ?? 0.2) + index * CLUSTER.gap,
                x,
                z,
                r: skill.radius * CLUSTER.r * G.area,
                mult: mult * G.clusterShare,
                src: s,
                after: index ? undefined : skill.after,
                prime: index ? 0 : 1,
                cast,
              },
            ]);
          }
          event.pts = pts;
        } else {
          const n = G.downpour ? hits * DOWNPOUR.x : hits;
          const m = G.downpour ? mult * G.downpour : mult;
          // a Downpour gem (shared/gems.js): twice the waves for a share each, following the enemy nearest the spot
          // (tid: sim.js recentres each wave on it)
          let tid;
          if (G.downpour) {
            let nearestDistance = skill.radius * G.area + 1;
            for (const o of this.hitTargets(player, pos.x, pos.z, nearestDistance)) {
              const distance = Math.hypot(o.x - pos.x, o.z - pos.z);
              if (distance < nearestDistance) {
                nearestDistance = distance;
                tid = o.id;
              }
            }
          }
          for (let index = 0; index < n; index++) {
            player.delayed = (player.delayed || []).concat([
              {
                t: d0 + (skill.delay ?? 0.2) + index * 0.35,
                x: pos.x,
                z: pos.z,
                r: skill.radius * G.area,
                mult: m,
                src: s,
                after: index === n - 1 ? skill.after : undefined,
                prime: 1,
                cast,
                ...(hits > 1 && { wave: index, tid, rank: learnedRank }),
              },
            ]);
          }
        }
      }
      // prime, cast: a wave's first hit works the Strike gems (sim.js); wave: each wave of Toxic Rain is announced to
      // the client as it falls ('wave', sim.js)
    } else if (skill.kind === 'leap' || skill.kind === 'vault') {
      const grid = this.grids[player.zone];
      let tx = pos.x;
      let tz = pos.z;
      if (!walkable(grid, tx, tz)) {
        tx = player.x;
        tz = player.z;
      }
      // fire where you stood
      if (skill.kind === 'vault') this.spawnZone(player, s, player.x, player.z, mult);
      // a Comet gem (shared/gems.js): you land in a burst of fire, G.comet of weapon damage within COMET.r m, the
      // skill's ignite (sim.js, the landing)
      const comet = skill.kind === 'vault' && G.comet;
      player.leap = {
        fx: player.x,
        fz: player.z,
        tx,
        tz,
        t: 0,
        dur: 0.55,
        mult: comet ? (mult / skill.mult) * G.comet : mult,
        r: comet ? COMET.r * G.area : skill.radius || 0,
        stun: G.shockwave || 0,
        ...(comet && { src: s, imb: skill.imbue, el: skill.el }),
      };
      player.path = [];
      player.target = null;
      player.rot = Math.atan2(tx - player.x, tz - player.z);
    } else if (skill.kind === 'charge') {
      // Shield Charge (the warrior): a dash at the enemy; the hit and a stun on arrival, enemies run through take
      // S.share (a Trample gem: the full hit, stunned too). The run is the leap's (sim.js), its arrival chargeLand
      const grid = this.grids[player.zone];
      const distance = dist(player, target);
      const angle = Math.atan2(target.x - player.x, target.z - player.z);
      const run = Math.max(0, Math.min(distance - 1.1, skill.range));
      let tx = player.x + Math.sin(angle) * run;
      let tz = player.z + Math.cos(angle) * run;
      for (let k = run; k > 0 && !walkable(grid, tx, tz); k -= 0.5) {
        tx = player.x + Math.sin(angle) * k;
        tz = player.z + Math.cos(angle) * k;
      }
      if (!walkable(grid, tx, tz)) {
        tx = player.x;
        tz = player.z;
      }
      player.leap = {
        fx: player.x,
        fz: player.z,
        tx,
        tz,
        t: 0,
        dur: Math.max(0.12, Math.min(0.5, run / 18)),
        mult,
        r: 0,
        src: s,
        charge: 1,
        tid: target.id,
        stun: skill.stun,
        share: G.trample ? 1 : skill.share,
        stunAll: G.trampleStun || 0,
      };
      player.path = [];
      player.target = null;
      player.rot = angle;
    } else if (skill.kind === 'multishot') {
      // Forked Volley: the first arrow at the target; each other at the nearest enemy within S.reach m of the target
      // and within S.cone (radians) of his aim that no arrow is aimed at yet; with none, at the target too
      // the Huntsman's set adds an arrow
      const n = skill.arrows + (player.S.extraArrows || 0) + G.proj;
      const base = Math.atan2(target.x - player.x, target.z - player.z);
      const aimed = [target];
      event.to = [];
      for (let index = 1; index < n; index++) {
        let best = null;
        let reach = skill.reach;
        for (const entity of this.ents.values()) {
          if (aimed.includes(entity) || !this.canHurt(player, entity)) continue;
          const distance = dist(entity, target);
          if (
            distance < reach &&
            dist(player, entity) < player.S.range &&
            Math.cos(Math.atan2(entity.x - player.x, entity.z - player.z) - base) > Math.cos(skill.cone)
          ) {
            reach = distance;
            best = entity;
          }
        }
        aimed.push(best || target);
        event.to.push((best || target).id);
      }
      // (loosed together; a Multiply gem's extra arrow for its share; a Pierce gem: each a line on through its enemy)
      aimed.forEach((e, index) => {
        const m = index >= n - G.proj ? mult * G.twin : mult;
        if (lined) {
          this.pierceLine(player, e, dist(player, e) + G.len, PIERCE_W, m, s, 0, player, G.pierceRest || 1);
        } else {
          player.hitQ.push({ t: dist(player, e) / 32, tid: e.id, ...this.rollHit(player, m), any: true, src: s });
        }
      });
    } else if (skill.kind === 'barrage') {
      // Hail Barrage: the arrows go round the target and the (up to three) nearest enemies within S.spread m of it, the
      // target first (all on the target when it's alone); ev.to: each arrow's enemy, for the client
      const pool = [target];
      if (skill.spread) {
        const near = [];
        for (const entity of this.ents.values()) {
          if (entity !== target && this.canHurt(player, entity) && dist(entity, target) <= skill.spread) {
            near.push(entity);
          }
        }
        near.sort((x, y) => dist(x, target) - dist(y, target));
        pool.push(...near.slice(0, 3));
      }
      event.to = [];
      // splash: on those next to it (sim.js); a Multiply gem's extra hailstone for its share; a Pierce gem: each a
      // line on through its enemy (no splash)
      for (let index = 0; index < skill.arrows + G.proj; index++) {
        const e = pool[index % pool.length];
        const m = index >= skill.arrows ? mult * G.twin : mult;
        event.to.push(e.id);
        if (lined) {
          this.pierceLine(player, e, dist(player, e) + G.len, PIERCE_W, m, s, index * 0.09, player, G.pierceRest || 1);
        } else {
          player.hitQ.push({
            t: dist(player, e) / 32 + index * 0.09,
            tid: e.id,
            ...this.rollHit(player, m),
            any: true,
            src: s,
            splash: skill.splash,
          });
        }
      }
    }
    if (skill.snare) {
      for (let index = q0; index < player.hitQ.length; index++) {
        const hit = player.hitQ[index];
        if (hit.src !== s || hit.tid !== target.id || hit.ret) continue;
        hit.snare = true;
        break;
      }
    }
    // (not a Return gem's second strikes)
    for (let index = q0; index < player.hitQ.length; index++) {
      const h = player.hitQ[index];
      if (h.src === s && !h.arc && !h.ret) {
        h.prime = 1;
        h.cast = cast;
        h.mult ??= mult;
      }
    }
    // a Multiply gem's extra arrow on a single shot, a cone or a line: 0.12 s behind the first, for its share of the
    // hit (a Pierce gem's or a piercing skill's second arrow flies the same line); on Forked Volley and Hail Barrage it
    // is one more of theirs (above)
    if (G.twin && target && (skill.kind === 'single' || skill.kind === 'cone' || skill.kind === 'pierce')) {
      if (shaped === 'pierce') {
        this.pierceLine(
          player,
          target,
          dist(player, target) + G.len,
          PIERCE_W,
          mult * G.twin,
          s,
          0.12,
          player,
          G.pierceRest || 1,
        );
      } else if (skill.kind === 'pierce') {
        this.pierceLine(player, target, skill.len * G.area, skill.width, mult * G.twin, s, 0.12);
      } else {
        player.hitQ.push({
          t: travel(target) + 0.12,
          tid: target.id,
          ...this.rollHit(player, mult * G.twin),
          any: true,
          src: s,
        });
      }
    }
  }

  // a Shape gem's shot (shared/gems.js): the skill's main hit loosed as a line through everything in its way (Pierce),
  // as a rain of arrows on the target's spot (Rain: ground waves, sim.js) or as three quick arrows (Salvo); the skill's
  // extras (a cone's shards, its statuses, a bloom) stay as they are
  shapedShot(player, s, t, mult, G, shape, t0, cast, from = player) {
    // from: where the arrow is loosed (a Ballista gem's turret)
    const skill = ACTIVE[s];
    // (on through the target and G.len m past it)
    if (shape === 'pierce') {
      const L = dist(from, t) + G.len;
      const h = this.pierceLine(player, t, L, PIERCE_W, mult, s, 0, from, G.pierceRest || 1);
      if (h && player.kind === 'player') this.attackExtras(player, t, h, t0, s, mult);
      // a Return gem: back from the end of the line
      if (G.ret) {
        const angle = Math.atan2(t.x - from.x, t.z - from.z);
        this.returnFlight(
          player,
          from,
          { x: from.x + Math.sin(angle) * L, z: from.z + Math.cos(angle) * L },
          mult * G.ret,
          s,
          0.15 + L / 36,
        );
      }
    } else if (shape === 'rain') {
      for (let index = 0; index < G.waves; index++) {
        (player.delayed ||= []).push({
          t: t0 + RAIN.delay + index * RAIN.gap,
          x: t.x,
          z: t.z,
          r: RAIN.r,
          mult: mult * G.share,
          src: s,
          prime: 1,
          cast,
        });
      }
    } else if (shape === 'salvo') {
      for (let index = 0; index < G.salvo; index++) {
        const h = this.rollHit(player, mult * G.share);
        player.hitQ.push({ t: t0 + index * SALVO.gap, tid: t.id, ...h, any: true, src: s, mult: mult * G.share });
        if (!index && player.kind === 'player') this.attackExtras(player, t, h, t0, s, mult * G.share);
      }
    }
  }

  // Earthbreaker: the Stoneblood mastery's larger slams.
  quakeK(player) {
    return 1 + (player.S?.quakeArea || 0) / 100;
  }

  pierceLine(player, t, len, width, mult, s, t0 = 0, from = player, rest = 1) {
    // hits every enemy in a line from `from` (the archer, or a Ballista gem's turret) towards t, len m long and width
    // m wide, in the order the arrow (loosed t0 s on) reaches them; returns the target's hit
    /* rest: a Pierce gem's share for everything but the target */
    const angle = Math.atan2(t.x - from.x, t.z - from.z);
    const sine = Math.sin(angle);
    const cosine = Math.cos(angle);
    let ht = null;
    for (const entity of this.ents.values()) {
      if (!this.canHurt(player, entity)) continue;
      const dx = entity.x - from.x;
      const dz = entity.z - from.z;
      const along = dx * sine + dz * cosine;
      const off = Math.abs(dx * cosine - dz * sine);
      if (along > 0 && along < len && off < width) {
        const h = {
          t: t0 + 0.15 + along / 36,
          tid: entity.id,
          ...this.rollHit(player, entity === t ? mult : mult * rest),
          any: true,
          src: s,
        };
        player.hitQ.push(h);
        if (entity === t) ht = h;
      }
    }
    return ht;
  }

  // an Echo gem's queued recasts (fire pushed them): the same skill at the same target or spot, for free
  tickEcho(player, dt) {
    for (let index = player.echoQ.length - 1; index >= 0; index--) {
      const q = player.echoQ[index];
      q.t -= dt;
      if (q.t > 0) continue;
      player.echoQ.splice(index, 1);
      if (player.hp <= 0 || !player.skills?.[q.s]) continue;
      const aim = aimOf(q.s);
      const t = q.tid ? this.ents.get(q.tid) : null;
      if (aim === 'self') {
        this.fire(player, q.s, null, null, { free: true });
      } else if (aim === 'ground') {
        if (q.x != null) this.fire(player, q.s, null, { x: q.x, z: q.z }, { free: true });
      } else if (t && this.canHurt(player, t)) this.fire(player, q.s, t, null, { free: true });
    }
  }

  startRoll(player, x, z) {
    // (stunned or frozen by a creature: no rolling out; Immovable: no rolling at all)
    if (
      player.rollCd > 0 ||
      player.roll ||
      player.leap ||
      player.fx?.stun > 0 ||
      player.fx?.frz > 0 ||
      player.S.noRoll
    ) {
      return;
    }
    const rollCost = player.S.rollCost ?? STAMINA.roll; // (Tumbler: cheaper)
    // winded
    if (player.st < rollCost) {
      this.events.push({ e: 'nostam', id: player.id });
      return;
    }
    player.st -= rollCost;
    player.stWait = STAMINA.delay;
    player.rolledAt = this.time;
    if (player.S.leg?.runebound_boots || player.S.leg?.thorn_greaves) player.st += Math.min(rollCost, RUNES.rollRefund);
    let dx = x - player.x;
    let dz = z - player.z;
    let distance = Math.hypot(dx, dz);
    if (distance < 0.1) {
      dx = Math.sin(player.rot);
      dz = Math.cos(player.rot);
      distance = 1;
    }
    player.roll = { dx: dx / distance, dz: dz / distance, t: 0.42 };
    player.rollCd = 1.1;
    player.path = [];
    player.target = null;
    player.skill = null;
    player.rot = Math.atan2(dx, dz);
    this.events.push({ e: 'roll', id: player.id });
    // the Grey Pilgrim: the next hit within 2.5 s of the roll's end
    if (player.S.leg?.pilgrim) player.pilgrimT = 2.9;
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

  // a Return gem's flight back (shared/gems.js): from where the arrow ends (its target, or a piercing line's end) to
  // where it was loosed (the archer, or a Ballista gem's turret), striking everything within PIERCE_W m of the way for
  // mult of the hit, the nearer first (t0: when the arrow gets to the end). Its hits are not prime: no Strike gems, no
  // fuses, from the way back.
  returnFlight(player, from, end, mult, s, t0) {
    const dx = from.x - end.x;
    const dz = from.z - end.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const sa = dx / len;
    const ca = dz / len;
    for (const entity of this.ents.values()) {
      if (!this.canHurt(player, entity)) continue;
      const ox = entity.x - end.x;
      const oz = entity.z - end.z;
      const along = ox * sa + oz * ca;
      const off = Math.abs(ox * ca - oz * sa);
      if (along >= -0.6 && along < len && off < PIERCE_W) {
        player.hitQ.push({
          t: t0 + 0.05 + Math.max(0, along) / 36,
          tid: entity.id,
          ...this.rollHit(player, mult),
          any: true,
          src: s,
          ret: 1,
        });
      }
    }
  }

  // A Vortex gem's Frost Nova first drags everyone within `reach` metres to the archer. Returns who the nova then hits:
  // the dragged, and whoever was within its own radius anyway.
  vortex(player, radius, reach) {
    const caught = this.hitTargets(player, player.x, player.z, reach);
    const grid = this.grids[player.zone];
    for (const creature of caught) {
      if (!canBePulled(creature) || dist(player, creature) <= VORTEX.at) continue;
      pullTowards(grid, creature, player, VORTEX.at, VORTEX.t);
    }
    this.events.push({ e: 'vortex', id: player.id, r: +reach.toFixed(1) });
    return caught.filter(creature => creature.pull || dist(player, creature) <= radius);
  }

  // Shield Charge's arrival (sim.js, the leap's end): the target takes the hit and the stun; everything within CHARGE_W
  // m of the run takes L.share of it (a Trample gem: stunned L.stunAll s too)
  chargeLand(player, L) {
    const entity = this.ents.get(L.tid);
    const hit = new Set();
    if (
      entity &&
      entity.hp > 0 &&
      entity.zone === player.zone &&
      this.canHurt(player, entity) &&
      dist(player, entity) < 3
    ) {
      const h = this.rollHit(player, L.mult);
      this.damage(entity, h.dmg, player, h.crit, L.src);
      if (entity.hp > 0) this.stun(entity, L.stun, player);
      hit.add(entity.id);
    }
    const dx = L.tx - L.fx;
    const dz = L.tz - L.fz;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    for (const entity of this.ents.values()) {
      if (hit.has(entity.id) || entity.hp <= 0 || entity.zone !== player.zone || !this.canHurt(player, entity)) {
        continue;
      }
      const ox = entity.x - L.fx;
      const oz = entity.z - L.fz;
      const along = ox * ux + oz * uz;
      if (along < -0.5 || along > len + 0.8 || Math.abs(ox * uz - oz * ux) > CHARGE_W) continue;
      const h = this.rollHit(player, L.mult * L.share);
      this.damage(entity, h.dmg, player, h.crit, L.src);
      if (L.stunAll && entity.hp > 0) this.stun(entity, L.stunAll, player);
    }
  }
}
