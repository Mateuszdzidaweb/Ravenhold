import { lineOfSight } from '../path.js';
import { BOSS_AI } from './boss-rules.js';
import { dist, rnd } from './maths.js';

// Once it is fighting someone, a creature chases faster and swings more often (`swing`: times the wait).
export const FIGHT = { speed: 1.2, swing: 0.85 };
const REPATH_SECONDS = 0.4;
const MAX_LEAD = 1.1;
const FLANK_DISTANCE = 8;
const RECOVERY_SECONDS = 0.48;
const RANGED_STEP = 1.25;
const LANES = [0, 1, -1];

export function pursue(sim, enemy, target, dt) {
  enemy.repathT = (enemy.repathT ?? 0) - dt;
  if (enemy.repathT > 0 && enemy.path.length) return;

  enemy.repathT = REPATH_SECONDS;
  const distance = dist(enemy, target);
  if (!canManeuver(enemy, target) || distance > FLANK_DISTANCE) {
    sim.pathTo(enemy, target.x, target.z);
    return;
  }

  const plan = combatPlan(sim, enemy, target);
  const seconds = sim.time - plan.seenAt;
  const lead = seconds > 0 && seconds < 0.8 ? 0.26 / seconds : 0;
  const leadX = (target.x - plan.x) * lead;
  const leadZ = (target.z - plan.z) * lead;
  plan.x = target.x;
  plan.z = target.z;
  plan.seenAt = sim.time;

  const reach = enemy.def.reach || 1.6;
  const offset = plan.lane * reach * 0.78;
  const canPredict = distance > reach + 1 && Math.hypot(leadX, leadZ) <= MAX_LEAD;
  const x = target.x + ((target.z - enemy.z) * offset) / distance + (canPredict ? leadX : 0);
  const z = target.z - ((target.x - enemy.x) * offset) / distance + (canPredict ? leadZ : 0);
  const grid = sim.grids[enemy.zone];
  if (lineOfSight(grid, enemy.x, enemy.z, x, z) && lineOfSight(grid, x, z, target.x, target.z)) {
    sim.pathTo(enemy, x, z);
  } else {
    sim.pathTo(enemy, target.x, target.z);
  }
}

function canManeuver(enemy, target) {
  return target.kind === 'player' && !enemy.def.boss && !BOSS_AI[enemy.kind];
}

function combatPlan(sim, enemy, target) {
  if (enemy.tactics?.target === target.id) return enemy.tactics;
  const lane = target.nextLane ?? Math.floor(Math.random() * LANES.length);
  target.nextLane = (lane + 1) % LANES.length;
  enemy.tactics = {
    target: target.id,
    lane: LANES[lane],
    x: target.x,
    z: target.z,
    seenAt: sim.time,
    side: Math.random() < 0.5 ? 1 : -1,
    stepUntil: 0,
  };
  return enemy.tactics;
}

export function fightInReach(sim, enemy, target, travel) {
  enemy.rot = Math.atan2(target.x - enemy.x, target.z - enemy.z);
  enemy.path.length = 0;
  enemy.repathT = 0;
  const mobile = canManeuver(enemy, target);
  const plan = mobile ? combatPlan(sim, enemy, target) : null;
  if (enemy.atkCd <= 0) {
    swing(sim, enemy, target, plan);
    return false;
  }

  if (!plan || plan.stepUntil <= sim.time || enemy.hitQ.length || enemy.atkCd < 0.16) {
    return false;
  }
  return circleTarget(sim, enemy, target, plan.side * travel);
}

function circleTarget(sim, enemy, target, travel) {
  const distance = dist(enemy, target);
  if (distance < 0.3 || travel === 0) return false;
  const grid = sim.grids[enemy.zone];
  const turn = Math.max(-0.32, Math.min(0.32, travel / distance));
  const angle = Math.atan2(enemy.x - target.x, enemy.z - target.z) + turn;
  const radius = enemy.def.ranged ? distance : Math.min(distance, (enemy.def.reach || 1.6) - 0.001);
  const x = target.x + Math.sin(angle) * radius;
  const z = target.z + Math.cos(angle) * radius;
  if (!lineOfSight(grid, enemy.x, enemy.z, x, z) || !lineOfSight(grid, x, z, target.x, target.z)) {
    return false;
  }
  enemy.x = x;
  enemy.z = z;
  enemy.rot = Math.atan2(target.x - x, target.z - z);
  return true;
}

function swing(sim, enemy, target, plan) {
  const stats = enemy.def;
  const enraged = stats.boss && enemy.hp < enemy.maxHp * 0.25;
  enemy.atkCd = stats.atkRate * FIGHT.swing * (enemy.atkMul || (enraged ? 0.7 : 1));
  enemy.swungAt = sim.time;
  const damage = rnd(stats.dmg[0], stats.dmg[1]) * enemy.dmgMul;
  const contact = stats.hit || 0.32;
  const event = { e: 'swing', id: enemy.id };
  enemy.hitQ.push({ t: contact, tid: target.id, dmg: damage });
  if (stats.boss) {
    event.big = 1;
    event.side = Math.random() < 0.5 ? 1 : -1;
    event.contact = contact;
    if (!enemy.combo) enemy.combo = 2 + Math.floor(Math.random() * 3);
    enemy.combo--;
    enemy.lastDouble = enemy.combo === 0;
    if (enemy.lastDouble) {
      event.c = 0.5;
      enemy.hitQ.push({ t: contact + event.c, tid: target.id, dmg: damage * 0.7 });
      enemy.atkCd += event.c;
    }
  }
  if (plan) {
    if (Math.random() < 0.7) plan.side *= -1;
    event.side = plan.side;
    event.contact = contact;
    plan.stepUntil = 0;
    if (Math.random() < (stats.pack ? 0.55 : 0.3)) {
      plan.stepUntil = sim.time + contact + RECOVERY_SECONDS;
      plan.lane = plan.side;
    }
  }
  sim.events.push(event);
}

export function repositionCaster(sim, enemy, target, travel) {
  const state = enemy.bs;
  if (target.kind !== 'player' || enemy.swungAt == null) return false;
  if (sim.time - enemy.swungAt > enemy.def.atkRate) return false;
  if (state.lastShot !== enemy.swungAt) {
    state.lastShot = enemy.swungAt;
    state.stepUntil = 0;
    if (Math.random() < 0.6) {
      state.stepUntil = sim.time + RANGED_STEP / enemy.def.speed;
      state.side = Math.random() < 0.5 ? -1 : 1;
    }
  }
  if (!(state.stepUntil > sim.time) || enemy.atkCd < 0.25) return false;
  if (!circleTarget(sim, enemy, target, state.side * travel)) {
    state.stepUntil = 0;
    return false;
  }
  enemy.state = 'run';
  return true;
}

export function chooseSkill(enemy, skills, distance, busy) {
  const state = enemy.sk;
  let pick = -1;
  let total = 0;
  for (let index = 0; index < skills.length; index++) {
    const skill = skills[index];
    if (skill.sh === 'passive') continue;
    if (skill.sh === 'rage') {
      if (!state.raged && enemy.hp <= enemy.maxHp * skill.below) return index;
      continue;
    }
    if (state.cd[index] > 0 || distance > skill.range || distance < (skill.min || 0)) continue;
    if (busy && skill.sh !== 'howl' && skill.sh !== 'back') continue;
    const weight = skillWeight(enemy, skill, distance) * (index === state.lastSkill ? 0.24 : 1);
    total += weight;
    if (Math.random() * total < weight) pick = index;
  }
  return pick;
}

function skillWeight(enemy, skill, distance) {
  const close = distance < (enemy.def.ranged ? 3 : (enemy.def.reach || 1.6) + 0.4);
  if (skill.sh === 'back') return enemy.hp < enemy.maxHp * 0.45 ? 4 : 1;
  if (skill.sh === 'howl') return enemy.howlT > 0 ? 0.15 : 1;
  if (skill.sh === 'lunge' || skill.leap) return distance >= 3 ? 3 : 0.6;
  if (skill.sh === 'ring' || skill.sh === 'cone') return close ? 2.5 : 1;
  return close ? 0.65 : 1;
}
