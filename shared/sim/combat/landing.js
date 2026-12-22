// Blows and blasts on their way (queueHit and queueBlast in skill-use.js), and what they do as they land.
import { ACTIVE, WAVE_LEAD, skillMult } from '../../skills.js';
import { dist, spotOf } from '../maths.js';

// Metres.
const ANYWHERE = 99;
const CREATURE_REACH = 2.4;
const LUNGE = 1.2; // past a player's own range

export function landHits(sim, attacker, dt) {
  for (let index = attacker.hitQ.length - 1; index >= 0; index--) {
    const hit = attacker.hitQ[index];
    hit.t -= dt;
    if (hit.t > 0) continue;
    attacker.hitQ.splice(index, 1);
    const target = sim.ents.get(hit.tid);
    if (canLand(sim, attacker, target, hit)) landHit(sim, attacker, target, hit);
  }
}

function canLand(sim, attacker, target, hit) {
  if (!target || attacker.hp <= 0 || target.zone !== attacker.zone) return false;
  if (dist(attacker, target) >= getReach(attacker, hit)) return false;
  return attacker.kind !== 'player' || sim.canHurt(attacker, target);
}

function getReach({ kind, S: stats }, hit) {
  if (kind !== 'player') return CREATURE_REACH;
  return hit.any ? ANYWHERE : stats.range + LUNGE;
}

function landHit(sim, attacker, target, hit) {
  // A Chain gem's leap: a bolt (`b`), or a streak in the element's colour.
  if (hit.arc) {
    sim.events.push({ e: 'arc', id: hit.arc, to: target.id, ...(hit.bolt && { b: 1 }), ...(hit.el && { el: hit.el }) });
  }
  if (hit.snare) sim.snareHit(attacker, target, hit);
  else sim.damage(target, hit.dmg, attacker, hit.crit, hit.src);
  if (hit.stun && target.hp > 0) landStun(sim, attacker, target, hit);
  if (hit.sunder) sim.sunder(target, hit.sunder);
  if (hit.prime && attacker.kind === 'player') {
    sim.strikeGems(attacker, target, hit);
    sim.quakeEcho(attacker, target, hit);
  }
  if (hit.splash) splash(sim, attacker, target, hit);
}

// A Concussion gem (`conc`: its radius) stuns those round the target too, for half as long.
function landStun(sim, attacker, target, { stun, conc }) {
  sim.stun(target, stun, attacker);
  if (!conc) return;
  for (const other of sim.hitTargets(attacker, target.x, target.z, conc)) {
    if (other !== target) sim.stun(other, stun / 2, attacker);
  }
}

function splash(sim, attacker, target, { dmg, splash: { r, share } }) {
  for (const other of sim.hitTargets(attacker, target.x, target.z, r)) {
    if (other !== target) sim.damage(other, dmg * share, attacker, false, 'hail');
  }
}

export function landBlasts(sim, player, dt) {
  for (let index = player.delayed.length - 1; index >= 0; index--) {
    const blast = player.delayed[index];
    blast.t -= dt;
    if (blast.wave != null && !blast.told && blast.t <= WAVE_LEAD) announceWave(sim, player, blast);
    if (blast.t > 0) continue;
    player.delayed.splice(index, 1);
    landBlast(sim, player, blast);
  }
}

const describeArea = (player, { x, z, r }) => ({ zn: player.zone, ...spotOf({ x, z }), r: +r.toFixed(1) });

// A wave of Toxic Rain is announced before it lands, so that the client's arrows fall in time. With a Downpour gem it
// follows an enemy (`tid`).
function announceWave(sim, player, blast) {
  blast.told = 1;
  const followed = blast.tid && sim.ents.get(blast.tid);
  if (followed && followed.hp > 0 && followed.zone === player.zone) {
    blast.x = followed.x;
    blast.z = followed.z;
  }
  const { src, wave, rank } = blast;
  sim.events.push({ e: 'wave', id: player.id, s: src, ...describeArea(player, blast), n: wave, rank });
}

function landBlast(sim, player, blast) {
  const { src, x, z, r, mult, after } = blast;
  if (ACTIVE[src]?.el === 'fire' || after?.k === 'fire') sim.fireAt(player, x, z, r);
  // An eruption, aftershock or rift that the client draws.
  if (blast.fx) sim.events.push({ e: 'quake', id: player.id, k: blast.fx, ...describeArea(player, blast) });
  let isFirst = true;
  for (const target of sim.hitTargets(player, x, z, r)) {
    blastTarget(sim, player, target, blast, isFirst);
    isFirst = false;
  }
  if (after) {
    const power = (after.mult * skillMult(src, player.skills[src] || 1)) / ACTIVE[src].mult;
    sim.spawnZone(player, src, x, z, power, 0, after);
  }
}

function blastTarget(sim, player, target, { src, cast, mult, frz, stun, imb, prime }, isFirst) {
  const hit = sim.rollHit(player, mult);
  sim.damage(target, hit.dmg, player, hit.crit, src);
  if (frz && target.hp > 0) sim.freeze(target, frz, player);
  if (stun && target.hp > 0) sim.stun(target, stun, player);
  if (imb) sim.imbue(player, target, hit.dmg, hit.dmg, imb, 1, src);
  if (prime && isFirst) {
    sim.strikeGems(player, target, { ...hit, src, cast, mult });
    sim.quakeEcho(player, target, { src, cast, mult });
  }
}
