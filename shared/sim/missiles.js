// Creatures' missiles: they fly straight, and hit the first player or escort they meet.
import { walkable } from '../path.js';
import { dist, rnd, spotOf } from './maths.js';

// Metres.
const HIT_REACH = 0.6;
const FROM_THE_HAND = 0.6;
// Every third arrow of an archer pins: a slow (the share of speed lost, and seconds).
const PIN = { every: 3, slow: [0.4, 2] };
const SHARD_SLOW = [0.3, 2];

// `missile`:
//   speed, range   metres a second, metres
//   power          times the creature's own damage
//   on, element    for a skill's bolt: what it does to whoever it hits (skillOn, enemy-skills.js), and how it looks
//   isArrow        an archer's arrow, not a shard of ice
export function shootMissile(sim, creature, target, { speed, range, power = 1, on, element, isArrow = false }) {
  const distance = dist(target, creature) || 1;
  const direction = { x: (target.x - creature.x) / distance, z: (target.z - creature.z) / distance };
  const isPinning = !!creature.def.arrow && countShot(creature) % PIN.every === 0;
  const [least, most] = creature.def.dmg;
  const missile = {
    id: `s${sim.nextId++}`,
    by: creature.id,
    zone: creature.zone,
    x: creature.x + direction.x * FROM_THE_HAND,
    z: creature.z + direction.z * FROM_THE_HAND,
    vx: direction.x * speed,
    vz: direction.z * speed,
    t: range / speed,
    dmg: rnd(least, most) * creature.dmgMul * power,
    arrow: isArrow,
    bolt: element,
    on: isPinning ? { chill: PIN.slow } : on,
  };
  sim.shots.push(missile);
  sim.events.push({
    e: 'iceshard',
    ...describeLook(missile),
    ...(isPinning && { pin: 1 }),
    sid: missile.id,
    id: creature.id,
    ...spotOf(missile),
    vx: +missile.vx.toFixed(2),
    vz: +missile.vz.toFixed(2),
    t: missile.t,
  });
}

function countShot(creature) {
  creature.arrowN = (creature.arrowN || 0) + 1;
  return creature.arrowN;
}

const describeLook = ({ arrow, bolt }) => ({ ...(arrow && { a: 1 }), ...(bolt && { b: bolt }) });

export function tickMissiles(sim, dt) {
  for (let index = sim.shots.length - 1; index >= 0; index--) {
    const missile = sim.shots[index];
    missile.x += missile.vx * dt;
    missile.z += missile.vz * dt;
    missile.t -= dt;
    const hasEnded = missile.t <= 0 || !walkable(sim.grids[missile.zone], missile.x, missile.z);
    const target = hasEnded ? null : findHit(sim, missile);
    if (target) hitWith(sim, missile, target);
    if (!hasEnded && !target) continue;
    sim.shots.splice(index, 1);
    sim.events.push({ e: 'shardend', ...describeLook(missile), sid: missile.id, ...spotOf(missile) });
  }
}

function findHit(sim, missile) {
  return sim.targets.find(
    target => target.zone === missile.zone && target.hp > 0 && dist(target, missile) <= HIT_REACH,
  );
}

// Rolling through it, they are spared what it does besides the damage.
function hitWith(sim, { by, dmg, arrow, bolt, on }, target) {
  const hasRolled = !!target.roll;
  const shooter = sim.ents.get(by) || null;
  sim.damage(target, dmg, shooter);
  if (hasRolled || target.hp <= 0) return;
  if (!arrow && !bolt) sim.chill(target, ...SHARD_SLOW);
  if (on) sim.skillOn(target, on, shooter, dmg);
}
