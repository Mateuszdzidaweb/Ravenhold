// The statuses a blow can leave: burning, poison, Shock, Chill, frozen, stunned and cracked armour. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
//
// A creature or player keeps theirs in `fx`, times in seconds:
//   ign { dps, t, by, src }     burning; src: the skill that lit it
//   psn [{ dps, t, by }]        poison, one for each stack
//   shock { n, t, next }        n stacks; next: the next hit on it takes more
//   chill { k, t }              slowed by a share k
//   frz, stun                   can't act; frzImm, stunImm: can't be frozen or stunned again yet
//   sunder { t, k }             armour cracked by a share k
// The skills and gems that keep something else there (mark, hunt, infect, pyre, fuse, widow) have it run out here too.
import { SUNDER } from '../../gems.js';
import { TALENT } from '../../skills.js';
import { PLAYER_CC } from '../common.js';

const PLAYER_SHARE = 0.5; // of a burn's or a poison's damage, on players
const STRONGEST_CHILL = 0.6; // the most gear can make a chill slow
const ELITE_FREEZE = 0.6; // seconds at most
// A player's freeze or stun only chills another player: the share it slows, and for how long.
const PVP_CHILL = 0.5;
const PVP_FREEZE_TIME = 1.5; // seconds
const PVP_STUN_TIME = 1;
const DAMAGE_INTERVAL = 0.5; // seconds between two blows of a burn or a poison

const COUNTDOWNS = ['frz', 'frzImm', 'stun', 'stunImm', 'widow', 'mark'];
const TIMED = ['sunder', 'chill', 'hunt', 'shock'];
// How each kind of damage over time is kept until it is dealt.
const BURN = { element: 'fire', source: 'ign', stored: 'fireAcc', dealer: 'fireBy' };
const VENOM = { element: 'poison', source: 'psn', stored: 'psnAcc', dealer: 'psnBy' };

export class StatusPart {
  // `total` damage over `duration` seconds. `skill`: a Wildfire gem in it passes the burn on when the target dies.
  ignite(target, by, total, duration, skill = null) {
    const statuses = statusesOf(target);
    const longer = 1 + ((by.S?.ignDur || 0) + (by.S?.statusDur || 0)) / 100;
    const damage = damageOn(target, total) * (longer * strengthOf(by));
    const time = duration * longer;
    if (!statuses.ign) this.showStatus(target, 'ign');
    // One burn at a time: a new one restarts it, keeping whichever burns hotter.
    statuses.ign = {
      dps: Math.max(damage / time, statuses.ign?.dps || 0),
      t: time,
      by: by.id,
      src: skill || statuses.ign?.src || null,
    };
  }

  // One more stack: `total` damage over `duration` seconds.
  poison(target, by, total, duration) {
    const statuses = statusesOf(target);
    const longer = longerBy(by);
    const damage = damageOn(target, total) * (longer * strengthOf(by));
    const time = duration * longer;
    // Widow's Kiss: it takes more damage while poisoned.
    if (by.S?.leg?.widow) statuses.widow = Math.max(statuses.widow || 0, time);
    statuses.psn ||= [];
    addStack(statuses.psn, { dps: damage / time, t: time, by: by.id }, TALENT.poison.cap + (by.S?.psnCap || 0));
  }

  // `stacks` of Shock. The first also stuns and charges the target, once for each time it can be stunned, so that
  // every arrow of a volley doesn't. `longer`: times the usual duration.
  shock(target, by, stacks = 1, longer = 1) {
    if (target.hp <= 0) return;
    const statuses = statusesOf(target);
    statuses.shock ||= { n: 0, t: 0 };
    const { shock } = statuses;
    shock.n = Math.min(TALENT.shock.max, shock.n + stacks);
    shock.t = TALENT.shock.dur * longer * strengthOf(by);
    if (target.kind === 'player' || target.def?.still) return;
    if (statuses.stunImm > 0 || shock.next) return;
    shock.next = true;
    this.showStatus(target, 'shock');
    this.stun(target, TALENT.shock.stun, by, true);
  }

  // Slows by a share `slow`. A weaker chill only lengthens a stronger one.
  chill(target, slow, duration, by) {
    const isProof = target.chillProof > this.time; // The Bitter Remedy, just drunk
    if (isProof) return;
    const statuses = statusesOf(target);
    const share = chillShare(target, slow, by);
    const time = chillTime(target, duration, by);
    if (!statuses.chill) this.showStatus(target, 'chill');
    if (!statuses.chill || share >= statuses.chill.k) statuses.chill = { k: share, t: time };
    else statuses.chill.t = Math.max(statuses.chill.t, time);
  }

  // The share a chill slows them by.
  slowOf(creature) {
    return creature.fx?.chill ? creature.fx.chill.k : 0;
  }

  // Frozen: can't act, and takes more from every hit (see `damage`).
  freeze(target, duration, by) {
    const statuses = statusesOf(target);
    const time = duration * longerBy(by);
    if (target.kind === 'player') {
      this.freezePlayer(target, time, by);
      return;
    }
    if (statuses.frzImm > 0) return;
    statuses.frz = target.def?.elite ? Math.min(time, ELITE_FREEZE) : time;
    statuses.frzImm = statuses.frz + TALENT.chill.immune;
    target.path = [];
    this.showStatus(target, 'frz');
  }

  freezePlayer(player, duration, by) {
    if (isByPlayer(by)) {
      this.chill(player, PVP_CHILL, PVP_FREEZE_TIME);
      return;
    }
    if (!canBeHeld(player)) return;
    const resisted = 1 - (player.S?.res?.frost || 0) / 100;
    const time = Math.min(duration, PLAYER_CC.frz) * resisted * holdShare(player);
    player.fx.frz = time;
    player.fx.frzImm = time + PLAYER_CC.immune;
    player.path = [];
    this.showStatus(player, 'frz');
  }

  // Stunned: like frozen, but takes no more damage for it. `isQuiet`: not shown. `immunity`: seconds before the next
  // one; a stun by chance leaves less, so that it doesn't spoil Shield Bash's. Returns the seconds a creature is
  // stunned for, if it is.
  stun(target, duration, by, isQuiet = false, immunity = TALENT.stun.immune) {
    if (!(duration > 0) || target.hp <= 0) return undefined;
    const statuses = statusesOf(target);
    const fullTime = duration * longerBy(by);
    if (target.kind === 'player') {
      this.stunPlayer(target, fullTime, by);
      return undefined;
    }
    if (statuses.stunImm > 0 || target.def?.still) return undefined;
    const time = stunTime(target, fullTime);
    statuses.stun = Math.max(statuses.stun || 0, time);
    statuses.stunImm = time + immunity;
    target.path = [];
    target.atkCd = Math.max(target.atkCd || 0, time);
    if (!isQuiet) this.showStatus(target, 'stun');
    return time;
  }

  stunPlayer(player, duration, by) {
    if (isByPlayer(by)) {
      this.chill(player, PVP_CHILL, PVP_STUN_TIME);
      return;
    }
    if (!canBeHeld(player)) return;
    const time = Math.min(duration, PLAYER_CC.stun) * holdShare(player);
    player.fx.stun = Math.max(player.fx.stun || 0, time);
    player.fx.stunImm = time + PLAYER_CC.immune;
    player.path = [];
    this.showStatus(player, 'stun');
  }

  // A Sunder gem: armour cracked by a share.
  sunder(target, share) {
    if (target.hp <= 0 || target.kind === 'player') return;
    const statuses = statusesOf(target);
    statuses.sunder = { t: SUNDER.dur, k: Math.max(share, statuses.sunder?.k || 0) };
  }

  showStatus(target, status) {
    this.events.push({ e: 'fx', id: target.id, k: status });
  }

  // Every tick, for everyone with a status.
  tickStatus(creature, dt) {
    const statuses = creature.fx;
    for (const name of COUNTDOWNS) {
      if (statuses[name] > 0) statuses[name] -= dt;
    }
    for (const name of TIMED) {
      runOut(statuses, name, dt);
    }
    this.tickInfection(creature, dt);
    runOut(statuses, 'pyre', dt);
    this.tickFuse(creature, dt);
    burn(statuses, dt);
    sicken(statuses, dt);
    statuses.acc = (statuses.acc || 0) + dt;
    if (statuses.acc < DAMAGE_INTERVAL) return;
    statuses.acc = 0;
    this.dealStored(creature, statuses, BURN);
    this.dealStored(creature, statuses, VENOM);
  }

  // Contagion Shot's infection: every so often a stack of its poison jumps to the nearest enemy.
  tickInfection(creature, dt) {
    const statuses = creature.fx;
    runOut(statuses, 'infect', dt);
    const { infect, psn } = statuses;
    if (!infect || !psn) return;
    infect.acc = (infect.acc || 0) + dt;
    if (infect.acc < TALENT.infect.every) return;
    infect.acc = 0;
    this.infectSpread(creature, statuses);
  }

  // A Fuse gem's fuses go off when their time is up.
  tickFuse(creature, dt) {
    const { fuse } = creature.fx;
    runOut(creature.fx, 'fuse', dt);
    if (fuse && !creature.fx.fuse) this.fuseBurst(creature, fuse);
  }

  // Less than 1 waits for the next blow while more is coming, rather than showing as a string of 1s.
  dealStored(creature, statuses, { element, source, stored, dealer }) {
    const damage = statuses[stored];
    if (!damage || (damage < 1 && statuses[source])) return;
    statuses[stored] = 0;
    if (damage < 0.5 || creature.hp <= 0) return;
    this.damage(creature, damage, this.ents.get(statuses[dealer]), false, `dot:${element}`);
  }
}

function statusesOf(target) {
  target.fx ||= {};
  return target.fx;
}

// Gear that makes the statuses you give last longer.
function longerBy(by) {
  return 1 + (by?.S?.statusDur || 0) / 100;
}

// Elemental Conduit makes them stronger.
function strengthOf(by) {
  return 1 + (by?.S?.statusEff || 0) / 100;
}

function damageOn(target, total) {
  return target.kind === 'player' ? total * PLAYER_SHARE : total;
}

function addStack(stacks, stack, most) {
  if (stacks.length < most) {
    stacks.push(stack);
    return;
  }
  // Full: the one nearest its end makes way.
  let ending = 0;
  for (let index = 1; index < stacks.length; index++) {
    if (stacks[index].t < stacks[ending].t) ending = index;
  }
  stacks[ending] = stack;
}

function chillShare(target, slow, by) {
  let share = slow;
  if (target.kind === 'player' || target.def?.elite) share /= 2;
  if (target.S?.leg?.wardenstride) share /= 2;
  if (!by?.S) return share;
  return Math.min(STRONGEST_CHILL, share * (1 + ((by.S.chillEff || 0) + (by.S.statusEff || 0)) / 100));
}

function chillTime(target, duration, by) {
  const resistance = (target.kind === 'player' && target.S?.res?.frost) || 0;
  return duration * (1 - resistance / 100) * longerBy(by);
}

// Bosses are stunned for a share of the time, elites for so long at most.
function stunTime({ def }, duration) {
  if (def?.boss) return duration * TALENT.stun.boss;
  if (def?.elite) return Math.min(duration, TALENT.stun.elite);
  return duration;
}

// A blow by nobody counts as a player's.
function isByPlayer(by) {
  return !by || by.kind === 'player';
}

// Being frozen or stunned keeps a player from either for a while. Immovable: never held.
function canBeHeld({ fx, S: stats }) {
  return !(fx.frzImm > 0 || fx.stunImm > 0 || stats?.ccImmune);
}

// Steadfast: held for less long.
function holdShare({ S: stats }) {
  return 1 - (stats?.ccReduce || 0) / 100;
}

function runOut(statuses, name, dt) {
  const status = statuses[name];
  if (!status) return;
  status.t -= dt;
  if (status.t <= 0) statuses[name] = null;
}

function burn(statuses, dt) {
  const { ign } = statuses;
  if (!ign) return;
  statuses.fireAcc = (statuses.fireAcc || 0) + ign.dps * Math.min(dt, ign.t);
  statuses.fireBy = ign.by;
  runOut(statuses, 'ign', dt);
}

function sicken(statuses, dt) {
  if (!statuses.psn) return;
  for (const stack of statuses.psn) {
    statuses.psnAcc = (statuses.psnAcc || 0) + stack.dps * Math.min(dt, stack.t);
    statuses.psnBy = stack.by;
    stack.t -= dt;
  }
  statuses.psn = statuses.psn.filter(stack => stack.t > 0);
  if (!statuses.psn.length) statuses.psn = null;
}
