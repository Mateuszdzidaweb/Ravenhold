// Creatures that keep their distance, aim, and shoot something you can step aside from. They back off from anyone who
// comes too near.
import { lineOfSight } from '../../path.js';
import { circleTarget } from '../footwork.js';
import { dist, spotOf } from '../maths.js';
import { shootMissile } from '../missiles.js';
import { findOpponent, turnTo } from './fighting.js';

// Seconds, metres, and metres a second. `backOff`: from anyone nearer than this.
// The Rime Caster shows a red line and throws along it.
const RIME = { aim: 0.45, speed: 10, range: 11, backOff: 4.5 };
// The Bone Archer shows no line: it turns with you as it draws, and aims where you will be up to `lead` later.
const ARROW = { aim: 0.4, speed: 20, range: 17, backOff: 5.5, lead: 0.6 };
const RANGE_TO_SPARE = 1.5;
const REPATH = 0.6;
const BLINK_SPEED = 12; // nobody walks this fast: a blink or a portal, which says nothing about the next step
const TRACKING = 6; // a second: how fast it follows a change of speed
// Backing off: tried in turn, in radians from straight away from them.
const RETREAT = { distance: 4, turns: [0.42, -0.42, 0, 0.95, -0.95, 1.4, -1.4] };
// Between two shots it often steps aside.
const SIDESTEP = { chance: 0.6, distance: 1.25, lastMoment: 0.25 };

// Returns whether it acted this tick.
export function fightFromAfar(sim, shooter, dt) {
  const target = findOpponent(sim, shooter);
  if (!target) {
    shooter.bs = null;
    return false;
  }
  const state = (shooter.bs ||= { aim: null, repathT: 0 });
  const weapon = shooter.def.arrow ? ARROW : RIME;
  if (shooter.def.arrow) watchSteps(state, target, dt);
  if (state.aim) {
    tickAim(sim, shooter, target, dt);
    return true;
  }
  const distance = dist(shooter, target);
  const speed = shooter.def.speed * (1 - sim.slowOf(shooter));
  if (distance < weapon.backOff && backOff(sim, shooter, target, speed, dt)) return true;
  if (state.retreating) {
    state.retreating = false;
    shooter.path.length = 0;
  }
  if (distance > weapon.range - RANGE_TO_SPARE || !canSee(sim, shooter, target)) {
    comeCloser(sim, shooter, target, speed, dt);
    return true;
  }
  shooter.path.length = 0;
  if (sidestep(sim, shooter, target, speed * dt)) return true;
  shooter.state = 'fight';
  turnTo(shooter, target);
  if (shooter.atkCd <= 0) startAiming(sim, shooter, target, weapon);
  return true;
}

const canSee = (sim, { zone, x, z }, spot) => lineOfSight(sim.grids[zone], x, z, spot.x, spot.z);

// How fast they are moving, smoothed.
function watchSteps(state, target, dt) {
  if (state.px != null && dt > 0) {
    const share = Math.min(1, dt * TRACKING);
    state.vx = (state.vx || 0) * (1 - share) + ((target.x - state.px) / dt) * share;
    state.vz = (state.vz || 0) * (1 - share) + ((target.z - state.pz) / dt) * share;
  }
  state.px = target.x;
  state.pz = target.z;
}

function startAiming(sim, shooter, target, weapon) {
  shooter.atkCd = shooter.def.atkRate;
  shooter.swungAt = sim.time;
  shooter.bs.aim = { t: weapon.aim, tx: target.x, tz: target.z };
  const { x: tx, z: tz } = spotOf(target);
  const look = shooter.def.arrow ? { a: 1 } : {};
  sim.events.push({ e: 'aim', ...look, id: shooter.id, ...spotOf(shooter), tx, tz, t: weapon.aim });
}

function tickAim(sim, shooter, target, dt) {
  const { bs: state } = shooter;
  const { aim } = state;
  const isArrow = !!shooter.def.arrow;
  aim.t -= dt;
  shooter.path = [];
  shooter.state = 'fight';
  if (isArrow) aimAhead(state, shooter, target);
  shooter.rot = Math.atan2(aim.tx - shooter.x, aim.tz - shooter.z);
  if (aim.t > 0) return;
  shootMissile(sim, shooter, { x: aim.tx, z: aim.tz }, { ...(isArrow ? ARROW : RIME), isArrow });
  state.aim = null;
}

function aimAhead({ aim, vx = 0, vz = 0 }, shooter, target) {
  const hasBlinked = Math.hypot(vx, vz) > BLINK_SPEED;
  const lead = hasBlinked ? 0 : Math.min(ARROW.lead, dist(shooter, target) / ARROW.speed);
  aim.tx = target.x + vx * lead;
  aim.tz = target.z + vz * lead;
}

// Returns whether it is on its way.
function backOff(sim, shooter, target, speed, dt) {
  const { bs: state } = shooter;
  if (!state.retreating || !shooter.path.length) {
    state.retreating = true;
    shooter.path.length = 0;
    findRetreat(sim, shooter, target);
  }
  if (!sim.stepPath(shooter, speed, dt)) return false;
  shooter.state = 'run';
  return true;
}

function findRetreat(sim, shooter, target) {
  const away = Math.atan2(shooter.x - target.x, shooter.z - target.z);
  const side = Math.random() < 0.5 ? 1 : -1;
  for (const turn of RETREAT.turns) {
    const x = shooter.x + Math.sin(away + side * turn) * RETREAT.distance;
    const z = shooter.z + Math.cos(away + side * turn) * RETREAT.distance;
    if (!canSee(sim, shooter, { x, z })) continue;
    sim.pathTo(shooter, x, z);
    if (shooter.path.length) return;
  }
}

function comeCloser(sim, shooter, target, speed, dt) {
  const { bs: state } = shooter;
  state.repathT -= dt;
  if (state.repathT <= 0 || !shooter.path.length) {
    state.repathT = REPATH;
    sim.pathTo(shooter, target.x, target.z);
  }
  shooter.state = sim.stepPath(shooter, speed, dt) ? 'run' : 'fight';
}

// `travel`: metres it can go this tick. Returns whether it stepped.
function sidestep(sim, shooter, target, travel) {
  const { bs: state, swungAt, def } = shooter;
  if (target.kind !== 'player' || swungAt == null || sim.time - swungAt > def.atkRate) return false;
  if (state.lastShot !== swungAt) {
    state.lastShot = swungAt;
    state.stepUntil = 0;
    if (Math.random() < SIDESTEP.chance) {
      state.stepUntil = sim.time + SIDESTEP.distance / def.speed;
      state.side = Math.random() < 0.5 ? -1 : 1;
    }
  }
  if (!(state.stepUntil > sim.time) || shooter.atkCd < SIDESTEP.lastMoment) return false;
  if (!circleTarget(sim, shooter, target, state.side * travel)) {
    state.stepUntil = 0;
    return false;
  }
  shooter.state = 'run';
  return true;
}
