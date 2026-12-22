// Combat: skills, attacks, damage (armour, resistances, elemental blows), the archer tree's effects, Legendary effects,
// statuses. Part of the Sim (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { DUNGEONS } from '../dungeon.js';
import { LEGENDARIES, OURO, RUNES, THORN, greyMul, isGear, rollLoot } from '../items.js';
import { walkable } from '../path.js';
import {
  ACTIVE,
  MASTERY,
  POINT_RANKS,
  STAMINA,
  SWARM,
  TALENT,
  WAYS,
  aimOf,
  armourDR,
  rankReq,
  rankTier,
  skillMult,
  skillRadius,
} from '../skills.js';
import { bookDrops } from '../books.js';
import { addToRecord, recordKill } from '../records.js';
import { RIFT } from '../rift.js';
import { PARTY } from './party.js';
import { SUNDER, CONCUSSION, AFTERSHOCK, CHARGE_W } from '../gems.js'; // the warrior's gems
import {
  CHAIN,
  CHARGE,
  CHARGE_IMB,
  ECHO_DELAY,
  FRENZY,
  LOW_LIFE,
  NO_GEMS,
  PIERCE_W,
  POTENCY,
  RAIN,
  SALVO,
  TEMPO,
  TETHER,
  SHOWER,
  COMET,
  VORTEX,
  MIASMA,
  SHATTER,
  WILDFIRE,
  OVERLOAD,
  CLUSTER,
  SINGULARITY,
  MINEFIELD,
  FUSE,
  BALLISTA,
  SNARE,
  DOWNPOUR,
} from '../gems.js';
import { QUAKE_ECHO } from '../skills.js';

// seconds frozen by gear's chance to Freeze on Hit (a frost skill's freeze is TALENT.chill.freeze, 2.5)
const GEAR_FREEZE = 1.5;

import {
  ARROW_KINDS,
  PLAYER_CC,
  BAR_KEYS,
  COLOSSUS,
  ELEM_K,
  MARK_ARC,
  MATRON_SHIELD,
  NO_PROC,
  RESPAWN,
  SRC_EL,
  dist,
  rankOf,
  rnd,
} from './common.js';

function runeHitMultiplier(player, target, source) {
  const gear = player.S.leg;
  if (source === 'atk' && (gear.runebound_gloves || gear.thorn_gauntlets)) {
    player.runeHits = ((player.runeHits || 0) + 1) % RUNES.basicHits;
    if (!player.runeHits) return 1 + RUNES.basicPercent / 100;
  }
  if (gear.runebound_bow && ACTIVE[source] && dist(player, target) >= RUNES.distance) {
    return 1 + RUNES.skillPercent / 100;
  }
  return 1;
}

function recoverRuneStamina(player, time) {
  if (player.hp <= 0 || player.hp >= (player.maxHp * RUNES.lowLife) / 100) return;
  if (player.runeStaminaAt > time || player.st >= player.maxSt) return;
  player.st = Math.min(player.maxSt, player.st + RUNES.stamina);
  player.runeStaminaAt = time + RUNES.staminaCooldown;
}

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

  nearestFoe(player, r) {
    let best = null;
    let nearestDistance = r;
    for (const entity of this.ents.values()) {
      if (!this.canHurt(player, entity) || (entity.kind !== 'player' && !entity.aggro)) continue;
      const distance = dist(player, entity);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        best = entity;
      }
    }
    return best;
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

  hitTargets(player, cx, cz, radius, arcDir = null) {
    const out = [];
    for (const entity of this.ents.values()) {
      if (!this.canHurt(player, entity)) continue;
      const distance = Math.hypot(entity.x - cx, entity.z - cz);
      if (distance > radius) continue;
      if (arcDir != null) {
        const angle = Math.atan2(entity.x - player.x, entity.z - player.z);
        let da = Math.abs(((angle - arcDir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da > 1.2 && distance > 1.0) continue;
      }
      out.push(entity);
    }
    return out;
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
    } else if (skill.kind === 'swarm') {
      this.spawnZone(player, s, target.x, target.z, mult, travel(target), skill.zone, {
        hunt: target.id,
        held: 0,
        rank: learnedRank,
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

  // Earthbreaker: the Stoneblood mastery's larger slams; Bedrock Roar's aftershock, once for each cast of an
  // Earthbreaker skill, where its first hit landed (sim.js calls this with each prime hit), p.S.quakeEcho % of the hit,
  // QUAKE_ECHO.delay s later
  quakeK(player) {
    return 1 + (player.S?.quakeArea || 0) / 100;
  }

  quakeEcho(player, t, h) {
    if (!player.S?.quakeEcho || ACTIVE[h.src]?.el !== 'quake' || player.echoCast === h.cast) return;
    player.echoCast = h.cast;
    (player.delayed ||= []).push({
      t: QUAKE_ECHO.delay,
      x: t.x,
      z: t.z,
      r: QUAKE_ECHO.r,
      mult: ((h.mult || 1) * player.S.quakeEcho) / 100,
      src: h.src,
      prime: 0,
      fx: 'echo',
    });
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

  // a skill's direct hit landed (sim.js: the hits fire marked prime, and a ground wave's first): its Strike gems
  // (shared/gems.js). Chain: the cast's first hit leaps on to the nearest enemies, each leap weaker, drawn as a bolt
  // (lightning) or a streak in the element's colour (the 'arc' event); Charge: once a cast, a charge planted on the
  // enemy bursts a moment later in the skill's element (a delayed ground hit: it freezes for frost, else a status,
  // CHARGE_IMB); Blast: every hit bursts on the enemies round it. None trigger from another gem's hits.
  strikeGems(player, target, h) {
    const G = player.G?.[h.src];
    if (!G || !(G.chain || G.charge || G.blast || G.fuse)) return;
    const el = ACTIVE[h.src]?.el || null;
    // a Fuse gem (shared/gems.js): a fuse planted, the clock restarted (tickStatus bursts them: fuseBurst)
    if (G.fuse && target.hp > 0) {
      const F = ((target.fx ||= {}).fuse ||= { n: 0, dmg: 0, by: player.id, src: h.src });
      if (F.n < FUSE.max) {
        F.n++;
        F.dmg += h.dmg * G.fuse;
      }
      F.t = FUSE.delay;
      F.by = player.id;
      F.src = h.src;
      this.events.push({ e: 'fx', id: target.id, k: 'fuse', n: F.n, el: ACTIVE[h.src]?.el || null });
    }
    if (G.chain && player.chainCast !== h.cast) {
      player.chainCast = h.cast;
      const hit = new Set([target.id]);
      let from = target;
      let chainShare = G.chainShare;
      for (let index = 0; index < G.chain; index++) {
        let best = null;
        let reach = CHAIN.reach;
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
          t: 0.08 * (index + 1),
          tid: best.id,
          ...this.rollHit(player, h.mult * chainShare),
          any: true,
          src: h.src,
          arc: from.id,
          bolt: el === 'lightning' ? 1 : 0,
          el: el || 'plain',
        }); // el: the client's streak colour ('plain': no element)
        from = best;
        chainShare *= G.chainShare;
      }
    }
    // (src: the skill's, so its own statuses come with the burst too)
    if (G.charge && player.chargeCast !== h.cast && Math.random() * 100 < G.charge) {
      player.chargeCast = h.cast;
      (player.delayed ||= []).push({
        t: CHARGE.delay,
        x: target.x,
        z: target.z,
        r: CHARGE.r,
        mult: h.mult * CHARGE.share,
        src: h.src,
        frz: el === 'frost' ? CHARGE.frz : 0,
        imb: CHARGE_IMB[el] || null,
      });
      this.events.push({
        e: 'charge',
        id: player.id,
        x: +target.x.toFixed(2),
        z: +target.z.toFixed(2),
        r: CHARGE.r,
        d: CHARGE.delay,
        el,
      });
    }
    if (G.blast) {
      for (const o of this.hitTargets(player, target.x, target.z, G.blastR)) {
        if (o !== target && o.zone === target.zone) {
          this.damage(o, h.dmg * G.blast, player, false, h.src);
        }
      }
      this.events.push({
        e: 'blast',
        id: player.id,
        x: +target.x.toFixed(2),
        z: +target.z.toFixed(2),
        el,
        r: G.blastR,
      });
    }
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

  // `src` is what dealt the hit: a skill id, 'atk' for a basic attack, 'chain' for a lightning
  // chain, or 'dot:<element>' for burning and poison (which can't be dodged and ignore armour)
  damage(target, amount, by, crit, src) {
    if (target.hp <= 0) return;
    const dot = src?.startsWith('dot:') ? src.slice(4) : null;
    const raw = amount;
    let frostPart = 0;
    let firePart = 0;
    if (dot) {
      amount = Math.max(1, amount);
    } else {
      if (target.kind === 'player') {
        if (target.roll) {
          this.events.push({ e: 'dodge', id: target.id });
          return;
        }
        // Evasion (passive tree)
        if (target.S.evadeCh && by && by.kind !== 'player' && Math.random() * 100 < target.S.evadeCh) {
          this.events.push({ e: 'dodge', id: target.id, ev: 1 });
          return;
        }
        // a blow breaks the portal spell
        if (target.tpCast > 0 && by) this.cancelTownPortal(target, 'hit');
        if (target.S.block && by && by.kind !== 'player' && Math.random() * 100 < target.S.block) {
          this.events.push({ e: 'block', id: target.id });
          if (target.S.leg?.thorn_shield) target.st = Math.min(target.maxSt, target.st + THORN.blockStamina);
          if (target.S.leg?.saintsruin && !(target.saintAt > this.time)) {
            // Saint's Ruin: a holy shock around you, at most once a second
            target.saintAt = this.time + 1;
            this.events.push({ e: 'boom', x: +target.x.toFixed(2), z: +target.z.toFixed(2), el: 'holy' });
            for (const o of this.hitTargets(target, target.x, target.z, 3)) {
              if (o.zone === target.zone) {
                const h = this.rollHit(target, 1);
                this.damage(o, h.dmg, target, h.crit, 'holy');
              }
            }
          }
          return;
        }
        // a creature's blow can be part frost or fire (its `frost` / `fire` share): armour takes the rest, each
        // resistance its part (scaled by ELEM_K, so that with typical armour and no resistance a blow lands as hard as
        // before)
        const mob = by && by.kind !== 'player';
        const fr = mob ? by.def?.frost || 0 : 0;
        const fi = mob ? by.def?.fire || 0 : 0;
        const f = fr + fi;
        const k = f ? ELEM_K(f) : 1;
        const phys = amount * k * (1 - f) * (1 - armourDR(target.S.armor, by?.level || 1));
        const cold = amount * k * fr * (1 - (target.S.res?.frost || 0) / 100);
        const heat = amount * k * fi * (1 - (target.S.res?.fire || 0) / 100);
        amount = phys + cold + heat;
        frostPart = cold;
        firePart = heat;
        // Unbreakable (the warrior): less of everything
        if (target.S.dr) amount *= 1 - target.S.dr / 100;
        if (target.S.thorns && mob && by.hp > 0 && !by.def?.still) {
          // Riposte (the warrior): the attacker takes a share of his weapon damage (a Counter gem: and a stun)
          const h = this.rollHit(target, target.S.thorns / 100);
          this.damage(by, h.dmg, target, h.crit, 'riposte');
          if (by.hp > 0 && target.G?.riposte?.counter) this.stun(by, target.G.riposte.counter, target);
          this.events.push({ e: 'riposte', id: target.id, to: by.id });
        }
      } else {
        // (sunder: armour cracked by a Sunder gem)
        amount *= 1 - armourDR(target.armor * (1 - (target.fx?.sunder?.k || 0)), by?.level || 1);
      }
      amount = Math.max(1, amount);
    }
    // Conductive Mark
    if (target.fx?.mark > 0) amount *= target.kind === 'player' ? 1.12 : 1.25;
    // the party's quarry (Power Shot in a party: party.js)
    if (target.fx?.hunt) amount *= this.huntBonus(target, by);
    // Shock's stacks
    if (target.fx?.shock) {
      amount *= 1 + (target.fx.shock.n * (target.kind === 'player' ? TALENT.shock.pvp : TALENT.shock.per)) / 100;
    }
    // a charged Shock: the next hit lands harder and spends it
    if (target.fx?.shock?.next && !dot && by?.kind === 'player') {
      amount *= 1 + TALENT.shock.next / 100;
      target.fx.shock.next = false;
      this.events.push({ e: 'fx', id: target.id, k: 'discharge' });
    }
    // frozen solid: every hit lands harder
    if (target.fx?.frz > 0 && !dot) amount *= 1 + TALENT.chill.frozenDmg / 100;
    // Frost Arrows (mastery): hits on chilled or frozen enemies
    if ((target.fx?.chill || target.fx?.frz > 0) && by?.mastery?.includes('frost')) {
      amount *= 1 + MASTERY.frost.chilledDmg / 100;
    }
    // the skill's gems (shared/gems.js): Executioner, Ambush; Siphon below
    const GM = (!dot && by?.kind === 'player' && by.G?.[src]) || null;
    let rotN = 0;
    if (GM) {
      if (GM.low && target.hp < target.maxHp * LOW_LIFE) amount *= 1 + GM.low;
      if (
        GM.cull &&
        target.kind !== 'player' &&
        !target.def?.boss &&
        !target.def?.mini &&
        target.hp - amount < target.maxHp * GM.cull
      ) {
        amount = Math.max(amount, target.hp);
      }
      /* a Cull gem: a hit that leaves an enemy under GM.cull of its life finishes it */ if (
        GM.full &&
        target.hp >= target.maxHp
      )
        amount *= 1 + GM.full;
      // the reaction gems (shared/gems.js): Shatter on a chilled or frozen enemy, Rot by its stacks of poison (rotN:
      // the hit event says, for its spores)
      if (GM.shatter && (target.fx?.chill || target.fx?.frz > 0)) amount *= 1 + GM.shatter;
      if (GM.rot && target.fx?.psn) {
        rotN = target.fx.psn.length;
        amount *= 1 + GM.rot * rotN;
      }
    }
    // creatures that resist an element (the warrior's paths are no element)
    const el0 = dot || ACTIVE[src]?.el || SRC_EL[src] || null;
    const el = WAYS[el0] ? null : el0;
    let res = target.def?.resist?.[el] || 0;
    if (by?.kind === 'player' && by.S) {
      // gear: +% element damage, resistance ignored
      if (el) {
        res = Math.max(0, res - (by.S.elPen?.[el] || 0));
        amount *= 1 + (by.S.elDmg?.[el] || 0) / 100;
        // the warrior's: +% damage with one path's skills
      } else if (el0 && by.S.wayDmg?.[el0]) amount *= 1 + by.S.wayDmg[el0] / 100;
      const L = by.S.leg;
      if (!dot && !NO_PROC.has(src) && (L?.runebound_gloves || L?.runebound_bow || L?.thorn_gauntlets)) {
        amount *= runeHitMultiplier(by, target, src);
      }
      if (!dot && !NO_PROC.has(src) && L?.thorn_sword && target.hp < (target.maxHp * THORN.woundedLife) / 100) {
        amount *= 1 + THORN.woundedPercent / 100;
      }
      if (L?.wolfsbane && /wolf|bear|hollow_king/.test(target.kind)) amount *= 1.4;
      // the first hit after a roll
      if (L?.pilgrim && by.pilgrimT > 0 && !dot && !NO_PROC.has(src)) {
        amount *= 1.5;
        by.pilgrimT = 0;
      }
    }
    if (res) amount *= 1 - res / 100;
    // (tickMatron keeps it, but not while she's frozen or stunned: her last pillar gone, it's down at once)
    if (target.shield && target.pillars) {
      target.shield = target.pillars.some(id => this.ents.get(id)?.hp > 0);
    }
    // the Crystal Matron behind her pillars' shield
    if (target.shield) amount *= 1 - MATRON_SHIELD;
    // the Colossus in his ice armour
    if (target.armour) amount *= 1 - COLOSSUS.ARMOUR;
    // something burning beside a brazier lights it
    if (el === 'fire' && by?.kind === 'player' && target.dg) {
      this.fireAt(by, target.x, target.z, 1.2);
    }
    // poisoned by someone wearing Widow's Kiss
    if (target.fx?.widow > 0) amount *= 1.15;
    // Nightfall
    if (target.kind === 'player' && target.shroudT > 0) amount *= 0.5;
    // a wild stone takes the level of whoever starts on it
    if (target.def?.stone && !target.waves && target.hp === target.maxHp) this.scaleTo(target, by);
    if (!dot && target.S?.leg?.runebound_aegis && target.hp > (target.maxHp * RUNES.guardLife) / 100) {
      amount *= 1 - RUNES.guardPercent / 100;
    }
    if (!dot && target.S?.leg?.thorn_cuirass && target.hp < (target.maxHp * THORN.guardLife) / 100) {
      amount *= 1 - THORN.guardPercent / 100;
    }
    target.hp = Math.max(0, target.hp - amount);
    target.lastHurt = this.time;
    const legendaries = target.S?.leg;
    if (!dot && (legendaries?.runebound_legguards || legendaries?.thorn_belt)) {
      recoverRuneStamina(target, this.time);
    }
    if (target.def?.stone && target.hp > 0) this.stoneWaves(target, by);
    if (
      target.kind === 'player' &&
      target.S.lastStand &&
      target.hp > 0 &&
      target.hp < target.maxHp * 0.3 &&
      !(target.lastStandAt > this.time)
    ) {
      // Last Stand (passive tree): a quarter of your life back, once every 45 s
      target.hp = Math.min(target.maxHp, target.hp + target.maxHp * 0.25);
      target.lastStandAt = this.time + 45;
      this.events.push({ e: 'laststand', id: target.id });
    }
    // Thorns (passive tree)
    if (
      !dot &&
      target.kind === 'player' &&
      target.S.thorns &&
      by &&
      by.kind !== 'player' &&
      by.hp > 0 &&
      src !== 'thorns'
    ) {
      this.damage(by, (amount * target.S.thorns) / 100, target, false, 'thorns');
    }
    if (
      target.kind === 'player' &&
      target.S.leg?.nightfall &&
      target.hp > 0 &&
      target.hp < target.maxHp * 0.3 &&
      !(target.nightAt > this.time)
    ) {
      // Nightfall: half damage for 3 s
      target.shroudT = 3;
      target.nightAt = this.time + 20;
      this.events.push({ e: 'fx', id: target.id, k: 'shroud' });
    }
    // Hangman's Mercy
    if (
      by?.S?.leg?.hangman &&
      target.kind !== 'player' &&
      target.kind !== 'escort' &&
      !target.def?.elite &&
      target.hp > 0 &&
      target.hp < target.maxHp * 0.15
    ) {
      target.hp = 0;
    }
    if (dot === 'poison' && by?.kind === 'player') {
      const buff = by.buffs.find(buff => buff.leech);
      if (buff && by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + amount * buff.leech);
    }
    // life from hits: Battle Fury's leechPct and Berserker Rage's leech (its "hits heal you for 15%" had never been
    // wired: only Leeching Venom's poison healed); half from bosses and guardians
    if (!dot && by?.kind === 'player' && by.hp > 0 && target.kind !== 'player' && target.kind !== 'escort') {
      const buff = by.buffs.find(buff => buff.leech && ACTIVE[buff.s]?.el !== 'poison');
      const L = (by.S.leechPct || 0) / 100 + (buff ? buff.leech : 0);
      if (L > 0) {
        by.hp = Math.min(by.maxHp, by.hp + amount * L * (target.def?.boss || target.def?.mini ? 0.5 : 1));
      }
    }
    // Siphon (gem)
    if (GM?.leech && by.hp > 0 && target.kind !== 'player') {
      by.hp = Math.min(
        by.maxHp,
        by.hp + ((by.maxHp * GM.leech) / 100) * (target.def?.boss || target.def?.mini ? 1 / 3 : 1),
      );
    }
    // The Ouroboros awake: twice as much
    if (!dot && by?.kind === 'player' && (by.S.lifeOnHit || by.S.manaOnHit)) {
      const k = this.serpent(by) ? OURO.perHit : 1;
      if (by.S.lifeOnHit) by.hp = Math.min(by.maxHp, by.hp + by.S.lifeOnHit * k);
      // Mana per Hit
      if (by.S.manaOnHit) by.mp = Math.min(by.maxMp, by.mp + by.S.manaOnHit * k);
    }
    this.events.push(
      dot
        ? { e: 'hit', id: target.id, by: by?.id, dmg: Math.round(amount), dot }
        : {
            e: 'hit',
            id: target.id,
            by: by?.id,
            dmg: Math.round(amount),
            crit: !!crit,
            ...(frostPart >= 0.5 && { fp: Math.round(frostPart) }),
            ...(firePart >= 0.5 && { bp: Math.round(firePart) }),
            ...(rotN && { rot: rotN }),
          },
    ); // fp / bp: how much of it was frost / fire; rot: a Rot gem's hit, by its stacks
    if (!dot && !NO_PROC.has(src) && by?.kind === 'player') {
      this.procs(by, target, raw, amount, src, crit);
    }
    // Frost Ward
    if (!dot && target.kind === 'player' && by && by.kind !== 'player' && target.buffs.some(buff => buff.ward)) {
      this.chill(by, 0.3, 2);
    }
    // The Herald's Veil
    if (!dot && target.kind === 'player' && by && by.kind !== 'player' && by.hp > 0 && target.S.leg?.heraldveil) {
      this.chill(by, 0.3, 2);
    }
    if (target.kind !== 'player' && target.kind !== 'escort' && by && !target.aggro) {
      this.engage(target, by.id);
    }
    if (target.hp <= 0) {
      // (f0: its statuses as it died, for the reaction gems)
      const wasChilled = !!target.fx?.chill;
      const f0 = target.fx;
      this.events.push({ e: 'die', id: target.id, by: by?.id });
      target.path = [];
      target.state = 'dead';
      // killed frozen: the body breaks like ice
      if (f0?.frz > 0 && target.kind !== 'player' && !by?.G?.[src]?.shatter) {
        this.events.push({ e: 'icebreak', id: target.id, x: +target.x.toFixed(2), z: +target.z.toFixed(2) });
      }
      if (target.fx) this.onDeathFx(target);
      target.fx = null;
      if (target.kind === 'escort') return this.escortDied(target);
      if (target.kind === 'player') {
        addToRecord(target, 'deaths');
        target.deadT = 4;
        target.hotHp = target.hotMp = null;
        target.target = null;
        target.skill = null;
        target.roll = null;
        target.leap = null;
        for (const entity of this.ents.values()) {
          if (entity.aggro === target.id) entity.aggro = null;
        }
      } else {
        target.respawnT = target.def.respawn || RESPAWN;
        target.aggro = null;
        if (target.dg) this.dgKill(target);
        // whoever you escort fights for you
        if (by?.kind === 'escort') by = this.ents.get(by.owner);
        if (by?.kind === 'player') {
          // The Black Tide
          if (wasChilled && by.S.leg?.blacktide) this.shatter(by, target);
          this.killPerks(by, target, src); // the passive tree's Bloodthirst, Shrapnel and Ricochet
          // Execute (the warrior): a kill with it ends its cooldown (a Headsman gem: and gives mana back)
          if (src === 'execute' && by.cds) {
            by.cds.execute = 0;
            const headsmanMp = by.G?.execute?.headsmanMp;
            if (headsmanMp) by.mp = Math.min(by.maxMp, by.mp + headsmanMp);
            this.events.push({ e: 'fx', id: by.id, k: 'reset', s: 'execute' });
          }
          this.miasma(by, target); // a Miasma gem's Gas Arrow: a death in the cloud makes another cloud
          // the reaction gems: a frozen kill shatters (Shatter), a burning one passes its burn on (Wildfire)
          this.reactKill(by, target, src, f0);
          recordKill(by, target);
          this.partyKill(by, target); // the experience (shared with party members near: shared/sim/party.js)
          this.questKill(by, target);
          this.bountyKill(by, target);
          if (target.def.stone) this.stoneBroken(by, target);
          // personal loot: what drops is for one player only (`own`, shared/sim/items.js dropLoot): only they see it
          // and can take it. In a party, each member near (the experience's rule, PARTY.share) has their own roll: a
          // boss or guardian (whose life grows with the party) gives every one of them its full loot; anything else
          // gives each a roll with the chance a share of its experience is worth, (1 + 0.2 (n - 1)) / n, so a party
          // finds about as much more as it earns more (the killer always rolls when alone)
          const near = this.partyNear(by);
          const n = near.length;
          const share = n > 1 && !target.def.boss && !target.def.mini ? (1 + PARTY.bonus * (n - 1)) / n : 1;
          for (const q of near) {
            if (share < 1 && Math.random() >= share) continue;
            let drops;
            if (target.def.noLoot) {
              drops = [];
            } else if (target.def.stone) {
              drops = this.stoneLoot(q, target);
            } else if (target.def.boss) {
              drops = this.bossLoot(q, target);
            } else if (target.def.mini) {
              drops = this.miniLoot(q, target);
            } else {
              drops = rollLoot(target.level, {
                elite: !!target.def.elite,
                mf: q.S.mf,
                gf: q.S.gf,
                cls: q.cls,
                plvl: q.kind === 'player' ? q.level : 0,
                dry: q.dry || 0,
              });
            }
            // skill books (shared/books.js)
            if (q.kind === 'player' && !target.def.noLoot) {
              drops.push(
                ...bookDrops(
                  target.def.stone
                    ? 'stone'
                    : target.def.boss
                    ? 'boss'
                    : target.def.mini
                    ? 'mini'
                    : target.def.elite
                    ? 'elite'
                    : 'creature',
                  q,
                ),
              );
            }
            // (grey kills don't count: GREY) // potions in their size; kills since their last piece of gear (items.js
            // DRY)
            if (q.kind === 'player') {
              for (const drop of drops) {
                this.retier(q, drop.item);
              }
              if (!target.def.noLoot && greyMul(q.level, target.level) >= 1) {
                q.dry = drops.some(drop => isGear(drop.item)) ? 0 : (q.dry || 0) + 1;
              }
            }
            drops.push(...this.armouryLoot(q, target));
            drops.forEach((drop, index) => {
              const a = index * 2.1 + Math.random() + (q === by ? 0 : 1);
              this.dropLoot(target.zone, target.x + Math.cos(a) * 0.9, target.z + Math.sin(a) * 0.9, {
                ...drop,
                own: q.id,
              });
            });
          }
          // another Rift Stone turns up somewhere else (once, however many rolled)
          if (target.def.stone && !target.dg) {
            this.stoneDue.push(this.time + rnd(RIFT.respawn[0], RIFT.respawn[1]));
          }
        }
      }
    }
  }

  // ------------------------------------------------------------ archer skill tree: element effects and statuses
  // Every hit an archer lands can carry element effects ("imbues"): from the skill that fired it,
  // from buffs (Kindle, Storm Focus, Envenom, Stormcaller), and from mastered elements. `raw` is the
  // hit before armour (a chain meets the next enemy's armour afresh); `dealt` is after it (burns and
  // poison work from that).
  procs(player, target, raw, dealt, src, crit) {
    const skill = ACTIVE[src];
    const L = player.S.leg;
    if (crit && L?.runebound_helmet && player.hp > 0 && player.mp < player.maxMp && !(player.runeManaAt > this.time)) {
      player.mp = Math.min(player.maxMp, player.mp + RUNES.mana);
      player.runeManaAt = this.time + RUNES.manaCooldown;
    }
    if (crit && L?.thorn_helm && player.hp > 0 && !(player.thornHealAt > this.time)) {
      player.hp = Math.min(player.maxHp, player.hp + (player.maxHp * THORN.heal) / 100);
      player.thornHealAt = this.time + THORN.healCooldown;
    }
    // every 4th arrow
    if (
      L?.emberheart &&
      player.S.ranged &&
      (src === 'atk' || ARROW_KINDS.has(skill?.kind)) &&
      ++player.emberN % 4 === 0
    ) {
      this.fireburst(player, target, raw);
    }
    if (L?.sorrowmaker && crit) {
      // a critical hit calls lightning down
      this.events.push({ e: 'strike', x: +target.x.toFixed(2), z: +target.z.toFixed(2) });
      for (const o of this.hitTargets(player, target.x, target.z, 2.5)) {
        if (o.zone === target.zone) this.damage(o, raw * 0.6, player, false, 'thunder');
      }
    }
    // The Matron's Prism
    if (L?.prism && crit && player.hp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.02);
    }
    // Glacierbreaker
    if (L?.glacierbreaker && target.hp > 0 && target.fx?.chill && !(target.fx.frz > 0) && Math.random() < 0.2) {
      this.freeze(target, 1, player);
    }
    // (a Lingering gem: its statuses last longer; src: a burn remembers the skill that lit it)
    const GM = player.G?.[src];
    if (skill?.imbue) this.imbue(player, target, raw, dealt, skill.imbue, GM?.status || 1, src);
    // a Potency gem: the skill's own status, stronger (shared/gems.js)
    if (GM?.potency && skill?.el && POTENCY[skill.el]) {
      this.imbue(player, target, raw, dealt, POTENCY[skill.el](GM.potency), GM?.status || 1, src);
    }
    for (const buff of player.buffs) {
      if (buff.imb) this.imbue(player, target, raw, dealt, buff.imb, 1, src);
    }
    // (the warrior's masteries are stats, not imbues)
    for (const el of player.mastery) {
      if (MASTERY[el]?.imbue) this.imbue(player, target, raw, dealt, MASTERY[el].imbue, 1, src);
    }
    if (GM?.overload) {
      // (to: the client's bolts leap to them)
      // an Overload gem (shared/gems.js): the hit Shocks; at OVERLOAD.at stacks the enemy discharges on everything
      // round it, the stacks spent
      this.imbue(player, target, raw, dealt, OVERLOAD.imb, GM.status || 1, src);
      if ((target.fx?.shock?.n || 0) >= OVERLOAD.at) {
        target.fx.shock = null;
        const to = [];
        for (const o of this.hitTargets(player, target.x, target.z, OVERLOAD.r)) {
          if (o.zone === target.zone) {
            this.damage(o, raw * GM.overload, player, false, 'overload');
            if (o !== target) to.push(o.id);
          }
        }
        this.events.push({
          e: 'react',
          k: 'overload',
          id: player.id,
          x: +target.x.toFixed(2),
          z: +target.z.toFixed(2),
          r: OVERLOAD.r,
          to: to.slice(0, 8),
        });
      }
    }
    // anyone's hits on a marked enemy may arc
    if (target.fx?.mark > 0 && src !== 'mark') this.imbue(player, target, raw, dealt, MARK_ARC);
    const stats = player.S;
    if (target.hp > 0 && (stats.frzOnHit || stats.ignOnHit || stats.psnOnHit || stats.shockOnHit || stats.stunOnHit)) {
      this.gearProcs(player, target, dealt, src);
    }
  }

  // gear's status chances (the affixes frzOnHit, ignOnHit, psnOnHit, shockOnHit in shared/items.js): on any hit,
  // whatever its element, the same statuses the skills give (a freeze GEAR_FREEZE s long, stun's and freeze's caps and
  // immunities as ever)
  gearProcs(player, t, dealt, src) {
    const stats = player.S;
    const roll = c => c > 0 && Math.random() * 100 < c;
    if (roll(stats.ignOnHit)) {
      this.ignite(t, player, dealt * TALENT.ignite.share, TALENT.ignite.dur, src);
    }
    if (roll(stats.psnOnHit) && t.hp > 0) {
      this.poison(t, player, dealt * TALENT.poison.share, TALENT.poison.dur);
    }
    if (roll(stats.frzOnHit) && t.hp > 0) this.freeze(t, GEAR_FREEZE, player);
    if (roll(stats.shockOnHit) && t.hp > 0) this.shock(t, player, 1);
    // Concussive Blows (passive tree): a short stun, a short immunity after
    if (roll(stats.stunOnHit) && t.hp > 0) this.stun(t, 0.5, player, false, 1.5);
  }

  // a Shock (stacks as Forked Volley's always did; a fresh one also stuns and charges the enemy for its next hit)
  shock(target, by, n = 1, k = 1) {
    if (target.hp <= 0) return;
    const f = (target.fx ||= {});
    const sh = (f.shock ||= { n: 0, t: 0 });
    // (Elemental Conduit: longer)
    sh.n = Math.min(TALENT.shock.max, sh.n + n);
    sh.t = TALENT.shock.dur * k * (1 + (by?.S?.statusEff || 0) / 100);
    // (no stun or charge on players, nor on things that don't move)
    if (target.kind === 'player' || target.def?.still) return;
    // the stun and charge come once per stun immunity (so Forked Volley's every arrow doesn't keep it charged)
    if (f.stunImm > 0 || sh.next) return;
    sh.next = true;
    this.events.push({ e: 'fx', id: target.id, k: 'shock' });
    this.stun(target, TALENT.shock.stun, by, true);
  }

  imbue(player, target, raw, dealt, im, k = 1, src = null) {
    // k: how much longer the statuses last (a Lingering gem); src: the skill behind the hit (a burn remembers it, for a
    // Wildfire gem)
    const roll = c => Math.random() * 100 < c;
    const alive = target.hp > 0;
    if (im.ign && alive && roll(im.ign)) {
      this.ignite(target, player, dealt * TALENT.ignite.share, TALENT.ignite.dur * k, src);
      this.gasBurst(player, target);
    }
    if (im.psn && alive && roll(im.psnChance ?? 100)) {
      for (let index = 0; index < im.psn; index++) {
        this.poison(target, player, dealt * TALENT.poison.share, TALENT.poison.dur * k);
      }
    }
    if (im.chill && alive) {
      if (target.fx?.chill && roll(im.frz || 0)) this.freeze(target, TALENT.chill.freeze * k, player);
      if (roll(im.chill)) {
        this.chill(target, im.slow || TALENT.chill.slow, TALENT.chill.dur * k, player);
      }
    }
    if (im.freeze && alive) this.freeze(target, im.freeze * k, player);
    // (a Potency gem on a frost skill)
    if (im.frzChilled && alive && target.fx?.chill && roll(im.frzChilled)) {
      this.freeze(target, TALENT.chill.freeze * k, player);
    }
    // (a Potency gem on a fire skill: the burn just lit, hotter)
    if (im.hotter && alive && target.fx?.ign) target.fx.ign.dps *= 1 + im.hotter;
    // (Contagion Shot; the infection spreads while it lives: tickStatus, infectSpread)
    if (im.infect && alive) {
      if (!target.fx?.infect) this.events.push({ e: 'fx', id: target.id, k: 'infect' });
      (target.fx ||= {}).infect = { t: im.infect * k, by: player.id, acc: 0 };
    }
    if (im.pyre && alive) (target.fx ||= {}).pyre = { t: im.pyre * k, by: player.id };
    // (shockChance: Lightning Arrow, Storm Rod, Ball Lightning, Stormcaller)
    if (im.shock && alive && roll(im.shockChance ?? 100)) this.shock(target, player, im.shock, k);
    // a chance to stun (the warrior's Bulwark skills)
    if (im.stun && alive && roll(im.stunChance ?? 100)) {
      this.stun(target, im.stun * k, player, false, TALENT.stun.chanceImm);
    }
    if (im.mark && alive) {
      if (!(target.fx?.mark > 0)) {
        this.events.push({ e: 'fx', id: target.id, k: 'mark', rank: player.skills?.mark || 1 });
      }
      (target.fx ||= {}).mark = im.mark * k;
    }
    if (im.chain && roll(im.chain)) {
      let best = null;
      let range = TALENT.chain.range;
      for (const entity of this.ents.values()) {
        if (entity !== target && entity.zone === target.zone && this.canHurt(player, entity)) {
          const distance = dist(entity, target);
          if (distance < range) {
            range = distance;
            best = entity;
          }
        }
      }
      if (best) {
        this.events.push({ e: 'arc', id: target.id, to: best.id });
        this.damage(best, raw * TALENT.chain.share, player, false, 'chain');
        const hit = new Set([target.id, best.id]);
        let from = best;
        // gear: the arc jumps on to more enemies
        for (let index = 0; index < (player.S.chains || 0); index++) {
          let next = null;
          let range = TALENT.chain.range;
          for (const entity of this.ents.values()) {
            if (!hit.has(entity.id) && entity.zone === target.zone && this.canHurt(player, entity)) {
              const distance = dist(entity, from);
              if (distance < range) {
                range = distance;
                next = entity;
              }
            }
          }
          if (!next) break;
          hit.add(next.id);
          this.events.push({ e: 'arc', id: from.id, to: next.id });
          this.damage(next, raw * TALENT.chain.share, player, false, 'chain');
          from = next;
        }
      }
    }
    if (im.strike) {
      // Stormcaller: lightning from the sky on the target
      const radius = 2.5;
      this.events.push({
        e: 'strike',
        x: +target.x.toFixed(2),
        z: +target.z.toFixed(2),
        rank: player.skills?.storm || 1,
        r: radius,
      });
      for (const enemy of this.hitTargets(player, target.x, target.z, radius)) {
        if (enemy.zone === target.zone) this.damage(enemy, raw * im.strike, player, false, 'chain');
      }
    }
  }

  // the passive tree's playstyle nodes when you kill something
  killPerks(player, target, src) {
    const stats = player.S;
    const roll = c => c > 0 && Math.random() * 100 < c;
    // Bloodthirst
    if (stats.killHeal && player.hp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + (player.maxHp * stats.killHeal) / 100);
    }
    if (roll(stats.burstCh) && !target.def.stone && !target.def.boss && src !== 'shrapnel') {
      // Shrapnel: the body bursts (never a chain of bursts)
      this.events.push({ e: 'boom', x: +target.x.toFixed(2), z: +target.z.toFixed(2), el: 'burst' });
      for (const o of this.hitTargets(player, target.x, target.z, 3)) {
        if (o !== target && o.zone === target.zone) {
          this.damage(o, target.maxHp * 0.25, player, false, 'shrapnel');
        }
      }
    }
    if (
      roll(stats.ricoCh) &&
      stats.ranged &&
      (src === 'atk' || src === 'rico' || src === 'pierce' || ARROW_KINDS.has(ACTIVE[src]?.kind))
    ) {
      // Ricochet: the arrow flies on
      let o = null;
      let nearestDistance = 7;
      for (const entity of this.ents.values()) {
        if (entity !== target && entity.hp > 0 && entity.zone === target.zone && this.canHurt(player, entity)) {
          const distance = dist(entity, target);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            o = entity;
          }
        }
      }
      if (o) {
        player.hitQ.push({
          t: 0.08 + nearestDistance / 32,
          tid: o.id,
          ...this.rollHit(player, 1),
          any: true,
          src: 'rico',
        });
      }
    }
  }

  // ---- Legendary effects (items.js LEGENDARIES)
  fireburst(player, t, raw) {
    // Emberheart
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'fire' });
    for (const o of this.hitTargets(player, t.x, t.z, 2.5)) {
      if (o.zone === t.zone) {
        this.damage(o, raw * 0.6, player, false, 'fireburst');
        if (o.hp > 0) this.ignite(o, player, raw * 0.6 * TALENT.ignite.share, TALENT.ignite.dur);
      }
    }
  }

  shatter(player, t) {
    // The Black Tide: a chilled enemy dies and freezes those around it
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'frost' });
    const avg = (player.S.dmgMin + player.S.dmgMax) / 2;
    for (const o of this.hitTargets(player, t.x, t.z, 3.5)) {
      if (o !== t && o.zone === t.zone) {
        this.damage(o, avg * 0.5, player, false, 'shatter');
        if (o.hp > 0) this.freeze(o, 1.2, player);
      }
    }
  }

  // fire touching a Gas Arrow cloud makes it explode
  gasBurst(player, t) {
    for (let index = this.zones.length - 1; index >= 0; index--) {
      const z = this.zones[index];
      if (z.k !== 'gas' || !z.on || z.zone !== t.zone || Math.hypot(t.x - z.x, t.z - z.z) > z.r) {
        continue;
      }
      const owner = this.ents.get(z.owner) || player;
      this.zones.splice(index, 1);
      this.events.push({ e: 'zoneend', zid: z.id }, { e: 'boom', x: +z.x.toFixed(2), z: +z.z.toFixed(2), el: 'gas' });
      for (const o of this.hitTargets(owner, z.x, z.z, z.r)) {
        if (o.zone === z.zone) {
          const h = this.rollHit(owner, 2);
          this.damage(o, h.dmg, owner, h.crit, 'chain');
        }
      }
    }
  }

  // Phoenix Arrow's marked enemies explode; a Contagion Shot target spreads its poison
  onDeathFx(target) {
    const f = target.fx;
    const near = (p, r) =>
      this.hitTargets(p, target.x, target.z, r).filter(o => o !== target && o.zone === target.zone);
    if (f.pyre) {
      const entity = this.ents.get(f.pyre.by);
      if (entity) {
        this.events.push({ e: 'boom', x: +target.x.toFixed(2), z: +target.z.toFixed(2), el: 'fire' });
        for (const o of near(entity, 3)) {
          const h = this.rollHit(entity, 1);
          this.damage(o, h.dmg, entity, h.crit, 'chain');
        }
      }
    }
    // a Fuse gem's fuses go off at once on a death
    if (f.fuse) {
      const fuse = f.fuse;
      f.fuse = null;
      this.fuseBurst(target, fuse);
    }
    if (f.infect && f.psn) {
      const entity = this.ents.get(f.infect.by);
      if (entity) {
        this.events.push({ e: 'spread', id: target.id });
        for (const o of near(entity, TALENT.infect.r)) {
          for (const st of f.psn) {
            this.poison(o, entity, st.dps * st.t, st.t);
          }
        }
      }
    }
  }

  // the reaction gems on a kill (shared/gems.js; f: the dead one's statuses): Shatter, a frozen enemy killed by the
  // skill bursts into shards that chill everything within SHATTER.r m; Wildfire, an enemy that dies while burning from
  // the skill (whatever killed it, the burn itself too: a burn remembers the skill that lit it) passes its burn on, as
  // hot and for a full burn, to everything within G.wildfire m. The 'react' event draws them (events/reactions.js). Not
  // from things (Rift Stones, pillars).
  reactKill(player, target, src, f) {
    if (!f || target.def?.still) return;
    const near = r =>
      this.hitTargets(player, target.x, target.z, r).filter(o => o !== target && o.zone === target.zone && o.hp > 0);
    const at = { x: +target.x.toFixed(2), z: +target.z.toFixed(2) };
    if (f.frz > 0 && player.G?.[src]?.shatter) {
      for (const o of near(SHATTER.r)) {
        this.chill(o, TALENT.chill.slow, TALENT.chill.dur, player);
      }
      this.events.push({ e: 'react', k: 'shatter', id: player.id, ...at, r: SHATTER.r });
    }
    const GW = f.ign?.src && player.G?.[f.ign.src];
    if (GW?.wildfire) {
      const to = [];
      for (const o of near(GW.wildfire)) {
        this.ignite(o, player, f.ign.dps * WILDFIRE.dur, WILDFIRE.dur, f.ign.src);
        to.push(o.id);
      }
      this.events.push({ e: 'react', k: 'wildfire', id: player.id, ...at, r: GW.wildfire, to: to.slice(0, 8) });
    }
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

  // a Fuse gem's fuses going off (F: the enemy's fuses: n, their damage, the archer, the skill): the damage on
  // everything within FUSE.r m, as the skill's hits (its element, its statuses), drawn as a Blast in the element (the
  // 'blast' event)
  fuseBurst(t, F) {
    const entity = this.ents.get(F.by);
    if (!entity || entity.hp <= 0 || !F.n) return;
    this.events.push({
      e: 'blast',
      id: entity.id,
      tid: t.id,
      x: +t.x.toFixed(2),
      z: +t.z.toFixed(2),
      el: ACTIVE[F.src]?.el || null,
      r: FUSE.r,
      n: F.n,
    }); // (tid: the client's embers on it rush in)
    for (const o of this.hitTargets(entity, t.x, t.z, FUSE.r)) {
      if (o.zone === t.zone) this.damage(o, F.dmg, entity, false, F.src);
    }
  }

  // Contagion Shot's infection while the enemy lives: every TALENT.infect.every s its strongest stack of poison jumps,
  // as a fresh stack, to the nearest enemy within TALENT.infect.r m that isn't infected itself (tickStatus); the
  // 'spread' event with `to` draws it (the spread on its death, onDeathFx, has no `to`)
  infectSpread(t, f) {
    const entity = this.ents.get(f.infect.by);
    if (!entity || entity.hp <= 0) return;
    let best = null;
    let nearestDistance = TALENT.infect.r;
    for (const o of this.ents.values()) {
      if (o !== t && o.hp > 0 && o.zone === t.zone && !o.fx?.infect && this.canHurt(entity, o)) {
        const distance = dist(o, t);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          best = o;
        }
      }
    }
    if (!best) return;
    let st = f.psn[0];
    for (const s of f.psn) {
      if (s.dps * s.t > st.dps * st.t) st = s;
    }
    this.poison(best, entity, st.dps * TALENT.poison.dur, TALENT.poison.dur);
    this.events.push({ e: 'spread', id: t.id, to: best.id });
  }

  // Snare on Frost Trap (shared/gems.js): the sprung trap first drags every enemy within reach m of it to SNARE.at m
  // from it over SNARE.t s (sim.js tickEnemy slides them, the Vortex pull; not bosses, nor things that stand still, nor
  // players, nor onto rock), then blasts (zonePulse)
  snare(player, z, reach) {
    const grid = this.grids[z.zone];
    for (const creature of this.hitTargets(player, z.x, z.z, reach)) {
      const distance = Math.hypot(creature.x - z.x, creature.z - z.z);
      if (
        creature.kind === 'player' ||
        creature.def?.boss ||
        creature.def?.still ||
        creature.zone !== z.zone ||
        distance <= SNARE.at
      ) {
        continue;
      }
      const k = SNARE.at / distance;
      const x = z.x + (creature.x - z.x) * k;
      const zz = z.z + (creature.z - z.z) * k;
      if (walkable(grid, x, zz)) {
        creature.pull = { x, z: zz, t: SNARE.t };
        creature.path = [];
      }
    }
    this.events.push({ e: 'snare', zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2), r: +reach.toFixed(1) });
  }

  // Plague Swarm: the swarm hunts. z.hunt is the enemy it feeds on: it flies to it at Z.speed m/s (through anything:
  // flies) and bites it from zonePulse once within z.r; after Z.hold s on one it moves to another within SWARM.seek m
  // if there is one, and when its prey dies, to the nearest. The 'zmove' event tells the client where it is, every
  // SWARM.tell s while it moves
  swarmMove(player, z, Z, dt) {
    const ok = e => e && e.hp > 0 && e.zone === z.zone && this.canHurt(player, e);
    let entity = this.ents.get(z.hunt);
    if (!ok(entity)) entity = null;
    if (!entity || (z.held += dt) >= Z.hold) {
      let best = null;
      let seek = SWARM.seek;
      for (const o of this.ents.values()) {
        if (o !== entity && ok(o)) {
          const distance = Math.hypot(o.x - z.x, o.z - z.z);
          if (distance < seek) {
            seek = distance;
            best = o;
          }
        }
      }
      if (best) {
        entity = best;
        z.hunt = entity.id;
        z.held = 0;
      } else if (entity) z.held = 0;
      else z.hunt = null;
    }
    if (!entity) return;
    const dx = entity.x - z.x;
    const dz = entity.z - z.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= z.r * 0.5) return;
    const step = Math.min(distance - z.r * 0.5, Z.speed * dt);
    z.x += (dx / distance) * step;
    z.z += (dz / distance) * step;
    if ((z.tell = (z.tell || 0) + dt) >= SWARM.tell) {
      z.tell = 0;
      this.events.push({ e: 'zmove', zid: z.id, zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2) });
    }
  }

  // ---- lasting ground skills
  spawnZone(player, s, x, z, mult, delay = 0, Z = ACTIVE[s].zone, move = null) {
    // one storm rod (a Tether gem's pair) and two traps each (a Minefield gem's three)
    const G = player.G?.[s] || NO_GEMS;
    const keep = { rod: G.tether ? 2 : 1, trap: G.minefield || 2, ballista: 1 }[Z.k];
    const mine = this.zones.filter(zone => zone.owner === player.id && zone.k === Z.k);
    if (keep) {
      for (const q of mine.slice(0, Math.max(0, mine.length - keep + 1))) {
        this.events.push({ e: 'zoneend', zid: q.id });
        this.zones.splice(this.zones.indexOf(q), 1);
      }
    }
    // a skill's own ground area grows with its rank (rPer), and with a Reach gem
    const r = (Z === ACTIVE[s]?.zone ? skillRadius(s, rankOf(player, s) || 1) : Z.r) * G.area;
    // follow, freezeAfter: a Mantle gem's Blizzard moves with its archer (tickZones) and freezes sooner (zonePulse);
    // move: a drifting orb's speed, a Miasma cloud's radius and depth
    this.zones.push({
      id: 'z' + this.nextId++,
      owner: player.id,
      s,
      Z,
      k: Z.k,
      zone: player.zone,
      x,
      z,
      r,
      t: Z.dur * G.zoneDur,
      tick: Z.tick,
      zaps: Z.zaps || 0,
      acc: 0,
      age: 0,
      mult,
      delay,
      on: false,
      inside: {},
      follow: G.mantle ? player.id : undefined,
      freezeAfter: G.mantle && Z.freezeAfter ? G.mantle : Z.freezeAfter,
      ...move,
    });
  }

  tickZones(dt) {
    for (let index = this.zones.length - 1; index >= 0; index--) {
      const z = this.zones[index];
      const entity = this.ents.get(z.owner);
      const Z = z.Z;
      if (!entity) {
        this.zones.splice(index, 1);
        this.events.push({ e: 'zoneend', zid: z.id });
        continue;
      }
      if (z.delay > 0) {
        z.delay -= dt;
        continue;
      }
      // a Mantle gem's Blizzard keeps over its archer
      if (z.follow) {
        const entity = this.ents.get(z.follow);
        if (entity && entity.zone === z.zone && entity.hp > 0) {
          z.x = entity.x;
          z.z = entity.z;
        }
      }
      if (!z.on) {
        z.on = true;
        z.acc = z.tick;
        this.events.push({
          e: 'zone',
          zid: z.id,
          k: z.k,
          zn: z.zone,
          x: +z.x.toFixed(2),
          z: +z.z.toFixed(2),
          r: z.r,
          dur: z.t,
          vx: z.vx,
          vz: z.vz,
          ...(z.follow && { fo: z.follow }),
          ...(z.sg && { sg: +z.sg.toFixed(1) }),
          ...(z.k === 'ballista' && { s: z.s }),
          ...(z.depth && { kid: z.depth }),
          ...(z.rank && { rank: z.rank }),
        });
      }
      z.t -= dt;
      z.acc += dt;
      z.age += dt;
      // Plague Swarm: flies to its prey
      if (z.k === 'swarm') this.swarmMove(entity, z, Z, dt);
      // (both: a ball cast dead along one axis has the other at 0; it stood still until)
      if (z.vx || z.vz) {
        z.x += z.vx * dt;
        z.z += z.vz * dt;
      }
      // a Singularity gem's Ball Lightning (shared/gems.js): every enemy within z.sg m is dragged along, held
      // SINGULARITY.at m round it (sim.js tickEnemy slides the pulled, each slide SINGULARITY.t s; not bosses, nor
      // things that stand still, nor players, nor onto rock)
      if (z.sg) {
        const grid = this.grids[z.zone];
        for (const creature of this.hitTargets(entity, z.x, z.z, z.sg)) {
          if (creature.kind === 'player' || creature.def?.boss || creature.def?.still || creature.zone !== z.zone) {
            continue;
          }
          const distance = Math.hypot(creature.x - z.x, creature.z - z.z);
          const k = distance > SINGULARITY.at ? SINGULARITY.at / distance : 1;
          const x = z.x + (creature.x - z.x) * k;
          const zz = z.z + (creature.z - z.z) * k;
          if (walkable(grid, x, zz)) {
            creature.pull = { x, z: zz, t: SINGULARITY.t };
            creature.path = [];
          }
        }
      }
      while (z.acc >= z.tick && this.zones[index] === z && z.t > 0) {
        z.acc -= z.tick;
        this.zonePulse(entity, z, Z);
        if (z.k === 'fire') this.fireAt(entity, z.x, z.z, z.r);
      }
      // a gas cloud can explode during its own pulse
      if (this.zones[index] !== z) continue;
      if (z.t <= 0) {
        if (Z.endFreeze) {
          for (const o of this.hitTargets(entity, z.x, z.z, z.r)) {
            if (o.zone === z.zone) this.freeze(o, Z.endFreeze);
          }
        }
        this.zones.splice(index, 1);
        this.events.push({ e: 'zoneend', zid: z.id });
      }
    }
  }

  zonePulse(player, z, Z) {
    const inside = this.hitTargets(player, z.x, z.z, z.r).filter(o => o.zone === z.zone);
    if (z.k === 'rod') {
      // strikes the nearest enemy
      let best = null;
      let nearestDistance = 1e9;
      for (const o of inside) {
        const distance = Math.hypot(o.x - z.x, o.z - z.z);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          best = o;
        }
      }
      if (best) {
        this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: best.id });
        const h = this.rollHit(player, z.mult);
        this.damage(best, h.dmg, player, h.crit, z.s);
      }
      this.tether(player, z);
      return;
    }
    if (z.k === 'gas') {
      const average = (player.S.dmgMin + player.S.dmgMax) / 2;
      for (const enemy of inside) {
        if (!z.opened) {
          const hit = this.rollHit(player, z.mult);
          this.damage(enemy, hit.dmg, player, hit.crit, 'gas');
        }
        if (enemy.hp > 0) this.poison(enemy, player, average * z.mult, TALENT.poison.dur);
      }
      z.opened = true;
      return;
    }
    // Plague Swarm bites its prey (the skill's poison comes with the hit)
    if (z.k === 'swarm') {
      const entity = this.ents.get(z.hunt);
      if (
        entity &&
        entity.hp > 0 &&
        entity.zone === z.zone &&
        Math.hypot(entity.x - z.x, entity.z - z.z) <= z.r + 0.5
      ) {
        const h = this.rollHit(player, z.mult);
        this.damage(entity, h.dmg, player, h.crit, z.s);
        this.events.push({ e: 'bite', zid: z.id, id: entity.id });
      }
      return;
    }
    if (z.k === 'ballista') {
      // a Ballista gem's turret (shared/gems.js): fires the skill it was planted with at the nearest enemy, from its
      // own spot, for its share of the hit (fire: o.from, o.mult)
      let best = null;
      let nearestDistance = 1e9;
      for (const o of inside) {
        const distance = Math.hypot(o.x - z.x, o.z - z.z);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          best = o;
        }
      }
      if (best && player.hp > 0 && player.zone === z.zone) {
        this.fire(player, z.s, best, null, { free: true, from: { x: z.x, z: z.z }, mult: z.mult, zid: z.id });
      }
      return;
    }
    if (z.k === 'orb') {
      // zaps the nearest few
      // (a Multiply gem: one more)
      for (const o of inside
        .sort((a, b) => Math.hypot(a.x - z.x, a.z - z.z) - Math.hypot(b.x - z.x, b.z - z.z))
        .slice(0, z.zaps ?? Z.zaps)) {
        this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: o.id });
        const h = this.rollHit(player, z.mult);
        this.damage(o, h.dmg, player, h.crit, z.s);
      }
      return;
    }
    if (z.k === 'trap') {
      // armed after a moment; the first enemy near it springs it (a Snare gem first drags the pack onto it: snare,
      // SNARE.t s before the blast)
      if (z.age < Z.arm) return;
      if (z.springAt == null) {
        if (!inside.some(o => Math.hypot(o.x - z.x, o.z - z.z) < Z.trigger)) return;
        const G = player.G?.[z.s];
        z.springAt = z.age;
        if (G?.snare) {
          this.snare(player, z, G.snare * G.area);
          z.springAt += SNARE.t;
          return;
        }
      }
      if (z.age < z.springAt) return;
      // a Minefield gem's mine springs twice: it re-arms once, Z.rearm s on (the client keeps it, dimmed, from the
      // burst's rearm)
      const again = !!Z.rearm && !z.rearmed;
      this.events.push({
        e: 'boom',
        x: +z.x.toFixed(2),
        z: +z.z.toFixed(2),
        el: 'frost',
        r: +z.r.toFixed(1),
        ...(again && { zid: z.id, rearm: Z.rearm }),
      }); // (r: the client scales the burst; a Minefield's traps are smaller)
      for (const o of inside) {
        const h = this.rollHit(player, z.mult);
        this.damage(o, h.dmg, player, h.crit, z.s);
        if (o.hp > 0) this.freeze(o, Z.freeze);
      }
      // the ground left frozen: a glacial zone the trap's size, chilling and cutting whoever stands on it (the trap's
      // own chill comes with each tick's hit)
      if (Z.after) {
        this.spawnZone(player, z.s, z.x, z.z, z.mult * Z.after.mult, 0, {
          ...Z.after,
          r: z.r / (player.G?.[z.s]?.area || 1),
        });
      }
      if (again) {
        z.rearmed = 1;
        z.age = Z.arm - Z.rearm;
        z.springAt = null;
      } else {
        z.t = 0;
      }
      return;
    }
    for (const o of inside) {
      const h = this.rollHit(player, z.mult);
      this.damage(o, h.dmg, player, h.crit, z.s);
      if (z.freezeAfter && o.hp > 0 && (z.inside[o.id] = (z.inside[o.id] || 0) + z.tick) >= z.freezeAfter) {
        this.freeze(o, Z.freeze || 1);
        z.inside[o.id] = 0;
      }
    }
  }

  // ---- the signature gems (shared/gems.js: one skill each)
  // Tether on Storm Rod: a cast plants two rods (fire; spawnZone keeps two), and on the newer one's pulse a line of
  // lightning between them, G.tether of a strike to every enemy within TETHER.w m of it (rods up to TETHER.reach m
  // apart; the 'tether' event)
  tether(player, z) {
    const G = player.G?.[z.s];
    if (!G?.tether) return;
    const zone = this.zones.find(
      zone =>
        zone !== z &&
        zone.owner === player.id &&
        zone.k === 'rod' &&
        zone.on &&
        zone.zone === z.zone &&
        this.zones.indexOf(zone) < this.zones.indexOf(z) &&
        Math.hypot(zone.x - z.x, zone.z - z.z) <= TETHER.reach,
    );
    if (!zone) return;
    const dx = zone.x - z.x;
    const dz = zone.z - z.z;
    const distance = Math.hypot(dx, dz) || 1;
    const ux = dx / distance;
    const uz = dz / distance;
    for (const t of this.hitTargets(player, (z.x + zone.x) / 2, (z.z + zone.z) / 2, distance / 2 + TETHER.w)) {
      const ex = t.x - z.x;
      const ez = t.z - z.z;
      const along = ex * ux + ez * uz;
      if (t.zone !== z.zone || along < -0.2 || along > distance + 0.2 || Math.abs(ex * uz - ez * ux) > TETHER.w) {
        continue;
      }
      const h = this.rollHit(player, Math.max(z.mult, zone.mult) * G.tether);
      this.damage(t, h.dmg, player, h.crit, z.s); /* (the line as strong as the full rod: the second is weaker) */
    }
    this.events.push({
      e: 'tether',
      zn: z.zone,
      x: +z.x.toFixed(2),
      z: +z.z.toFixed(2),
      x2: +zone.x.toFixed(2),
      z2: +zone.z.toFixed(2),
    });
  }

  // Vortex on Frost Nova: every enemy within reach m is dragged to VORTEX.at m from the archer over VORTEX.t s (sim.js
  // tickEnemy slides them; not bosses, nor things that stand still, nor players, nor onto rock); returns who the nova
  // hits: the dragged, and whoever was within its radius r anyway
  vortex(player, r, reach) {
    const who = this.hitTargets(player, player.x, player.z, reach);
    const grid = this.grids[player.zone];
    for (const e of who) {
      const distance = Math.hypot(e.x - player.x, e.z - player.z);
      if (e.kind === 'player' || e.def?.boss || e.def?.still || distance <= VORTEX.at) continue;
      const k = VORTEX.at / distance;
      const x = player.x + (e.x - player.x) * k;
      const z = player.z + (e.z - player.z) * k;
      if (walkable(grid, x, z)) {
        e.pull = { x, z, t: VORTEX.t };
        e.path = [];
      }
    }
    this.events.push({ e: 'vortex', id: player.id, r: +reach.toFixed(1) });
    return who.filter(e => e.pull || Math.hypot(e.x - player.x, e.z - player.z) <= r);
  }

  // Miasma on Gas Arrow: an enemy that dies in the cloud bursts into a new, smaller cloud where it stood (G.miasma of
  // the poison, MIASMA.dur s), up to MIASMA.kids from each cloud and MIASMA.depth clouds deep (damage, on a kill)
  miasma(player, t) {
    const z = this.zones.find(
      zone =>
        zone.k === 'gas' &&
        zone.owner === player.id &&
        zone.on &&
        zone.zone === t.zone &&
        (zone.depth || 0) < MIASMA.depth &&
        (zone.kids || 0) < MIASMA.kids &&
        Math.hypot(t.x - zone.x, t.z - zone.z) <= zone.r,
    );
    const G = z && player.G?.[z.s];
    if (!G?.miasma) return;
    z.kids = (z.kids || 0) + 1;
    this.spawnZone(
      player,
      z.s,
      t.x,
      t.z,
      z.mult * G.miasma,
      MIASMA.delay,
      { ...z.Z, dur: MIASMA.dur },
      { r: z.r * MIASMA.r, depth: (z.depth || 0) + 1 },
    );
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'gas' });
  }

  // Statuses live on the target, capped per target (not per archer), so several players can't stack
  // them past the caps. Players hit in PvP take half damage from burns and poison, half the slow,
  // and are never frozen; elite enemies take half the slow and freeze for at most 0.6 s.
  ignite(t, by, total, dur, src = null) {
    // src: the skill that lit it (a Wildfire gem there passes the burn on when it dies)
    const f = (t.fx ||= {});
    if (t.kind === 'player') total /= 2;
    // gear: longer burns, as hot (Elemental Conduit: hotter)
    const k = 1 + ((by?.S?.ignDur || 0) + (by?.S?.statusDur || 0)) / 100;
    total *= k * (1 + (by?.S?.statusEff || 0) / 100);
    dur *= k;
    if (!f.ign) this.events.push({ e: 'fx', id: t.id, k: 'ign' });
    // one burn per target: a new one restarts it, keeping whichever burns hotter
    f.ign = { dps: Math.max(total / dur, f.ign?.dps || 0), t: dur, by: by.id, src: src || f.ign?.src || null };
  }

  poison(t, by, total, dur) {
    const f = (t.fx ||= {});
    const st = (f.psn ||= []);
    if (t.kind === 'player') total /= 2;
    // (Elemental Conduit: stronger)
    const k = 1 + (by?.S?.statusDur || 0) / 100;
    total *= k * (1 + (by?.S?.statusEff || 0) / 100);
    dur *= k;
    // Widow's Kiss: it takes more damage while poisoned
    if (by?.S?.leg?.widow) f.widow = Math.max(f.widow || 0, dur);
    const s = { dps: total / dur, t: dur, by: by.id };
    if (st.length < TALENT.poison.cap + (by?.S?.psnCap || 0)) {
      st.push(s);
    } else {
      // full: the stack nearest its end makes way
      let i = 0;
      for (let j = 1; j < st.length; j++) {
        if (st[j].t < st[i].t) i = j;
      }
      st[i] = s;
    }
  }

  chill(t, k, dur, by) {
    // The Bitter Remedy, just drunk
    if (t.chillProof > this.time) return;
    const f = (t.fx ||= {});
    if (t.kind === 'player' || t.def?.elite) k /= 2;
    // Wardenstride: Chill slows you half as much
    if (t.S?.leg?.wardenstride) k /= 2;
    // Frost Resistance: Chill wears off sooner
    if (t.kind === 'player' && t.S?.res?.frost) dur *= 1 - t.S.res.frost / 100;
    // (Elemental Conduit: stronger)   // gear: stronger, longer chill
    if (by?.S) {
      k = Math.min(0.6, k * (1 + ((by.S.chillEff || 0) + (by.S.statusEff || 0)) / 100));
      dur *= 1 + (by.S.statusDur || 0) / 100;
    }
    if (!f.chill) this.events.push({ e: 'fx', id: t.id, k: 'chill' });
    if (!f.chill || k >= f.chill.k) f.chill = { k, t: dur };
    else f.chill.t = Math.max(f.chill.t, dur);
  }

  // a stun (the warrior's Shield Bash, Ground Slam, Shield Charge and gems): no moving, no swinging, like frozen but
  // without the ice (sim.js tickEnemy); a boss takes TALENT.stun.boss of it, an elite at most TALENT.stun.elite s;
  // TALENT.stun.immune s of immunity after one
  stun(target, dur, by, quiet = false, imm = TALENT.stun.immune) {
    // (imm: the immunity after it; a chance-stun leaves less, so it doesn't spoil Shield Bash's)
    if (!(dur > 0) || target.hp <= 0) return;
    const f = (target.fx ||= {});
    if (by?.S?.statusDur) dur *= 1 + by.S.statusDur / 100;
    if (target.kind === 'player') {
      // a creature's stun is real but short, with PLAYER_CC.immune s of immunity after; a player's (PvP) only chills
      if (!by || by.kind === 'player') return this.chill(target, 0.5, 1);
      // (Immovable: never; Steadfast: shorter)   // (one immunity for both: no freeze straight after a stun)
      if (f.stunImm > 0 || f.frzImm > 0 || target.S?.ccImmune) return;
      dur = Math.min(dur, PLAYER_CC.stun) * (1 - (target.S?.ccReduce || 0) / 100);
      f.stun = Math.max(f.stun || 0, dur);
      f.stunImm = dur + PLAYER_CC.immune;
      target.path = [];
      this.events.push({ e: 'fx', id: target.id, k: 'stun' });
      return;
    }
    if (target.def?.boss) {
      dur *= TALENT.stun.boss;
    } else if (target.def?.elite) dur = Math.min(dur, TALENT.stun.elite);
    if (f.stunImm > 0 || target.def?.still) return;
    f.stun = Math.max(f.stun || 0, dur);
    f.stunImm = dur + imm;
    target.path = [];
    target.atkCd = Math.max(target.atkCd || 0, dur);
    if (!quiet) this.events.push({ e: 'fx', id: target.id, k: 'stun' });
    return dur;
  }

  // a Sunder gem: armour cracked by a share k for SUNDER.dur s
  sunder(target, k) {
    if (target.hp <= 0 || target.kind === 'player') return;
    const f = (target.fx ||= {});
    f.sunder = { t: SUNDER.dur, k: Math.max(k, f.sunder?.k || 0) };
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

  freeze(t, dur, by) {
    const f = (t.fx ||= {});
    if (by?.S?.statusDur) dur *= 1 + by.S.statusDur / 100;
    if (t.kind === 'player') {
      // a creature's freeze: real, short, shortened by Frost Resistance, PLAYER_CC.immune s of immunity after; a
      // player's (PvP) only chills
      if (!by || by.kind === 'player') return this.chill(t, 0.5, 1.5);
      // (Immovable: never; Steadfast: shorter)
      if (f.frzImm > 0 || f.stunImm > 0 || t.S?.ccImmune) return;
      dur = Math.min(dur, PLAYER_CC.frz) * (1 - (t.S?.res?.frost || 0) / 100) * (1 - (t.S?.ccReduce || 0) / 100);
      f.frz = dur;
      f.frzImm = dur + PLAYER_CC.immune;
      t.path = [];
      this.events.push({ e: 'fx', id: t.id, k: 'frz' });
      return;
    }
    if (f.frzImm > 0) return;
    if (t.def?.elite) dur = Math.min(dur, 0.6);
    f.frz = dur;
    f.frzImm = dur + TALENT.chill.immune;
    t.path = [];
    this.events.push({ e: 'fx', id: t.id, k: 'frz' });
  }

  // runs every tick for anyone with a status: timers, and burn and poison damage dealt twice a second
  tickStatus(creature, dt) {
    const f = creature.fx;
    if (f.frz > 0) f.frz -= dt;
    if (f.frzImm > 0) f.frzImm -= dt;
    // the warrior's stuns and a Sunder gem's cracked armour
    if (f.stun > 0) f.stun -= dt;
    if (f.stunImm > 0) f.stunImm -= dt;
    if (f.sunder && (f.sunder.t -= dt) <= 0) f.sunder = null;
    if (f.chill && (f.chill.t -= dt) <= 0) f.chill = null;
    if (f.widow > 0) f.widow -= dt;
    if (f.mark > 0) f.mark -= dt;
    if (f.hunt && (f.hunt.t -= dt) <= 0) f.hunt = null;
    if (f.shock && (f.shock.t -= dt) <= 0) f.shock = null;
    // Contagion Shot's infection: every so often a stack of its poison jumps to the nearest enemy
    if (f.infect) {
      if ((f.infect.t -= dt) <= 0) {
        f.infect = null;
      } else if (f.psn && (f.infect.acc = (f.infect.acc || 0) + dt) >= TALENT.infect.every) {
        f.infect.acc = 0;
        this.infectSpread(creature, f);
      }
    }
    if (f.pyre && (f.pyre.t -= dt) <= 0) f.pyre = null;
    // a Fuse gem's fuses go off
    if (f.fuse && (f.fuse.t -= dt) <= 0) {
      const fuse = f.fuse;
      f.fuse = null;
      this.fuseBurst(creature, fuse);
    }
    if (f.ign) {
      f.fireAcc = (f.fireAcc || 0) + f.ign.dps * Math.min(dt, f.ign.t);
      f.fireBy = f.ign.by;
      if ((f.ign.t -= dt) <= 0) f.ign = null;
    }
    if (f.psn) {
      for (const s of f.psn) {
        f.psnAcc = (f.psnAcc || 0) + s.dps * Math.min(dt, s.t);
        f.psnBy = s.by;
        s.t -= dt;
      }
      f.psn = f.psn.filter(s => s.t > 0);
      if (!f.psn.length) f.psn = null;
    }
    if ((f.acc = (f.acc || 0) + dt) < 0.5) return;
    f.acc = 0;
    // small amounts carry over to the next half second rather than showing as a string of 1s
    const deal = (key, by, el, on) => {
      const v = f[key];
      if (!v || (v < 1 && on)) return;
      f[key] = 0;
      if (v >= 0.5 && creature.hp > 0) {
        this.damage(creature, v, this.ents.get(by), false, 'dot:' + el);
      }
    };
    deal('fireAcc', f.fireBy, 'fire', !!f.ign);
    deal('psnAcc', f.psnBy, 'poison', !!f.psn);
  }

  slowOf(e) {
    return e.fx?.chill ? e.fx.chill.k : 0;
  }
}
