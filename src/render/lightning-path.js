import { Vector3 } from 'three';
import { M_RANK, P_RANK, rankTier } from '../../shared/skills.js';

const TURN = Math.PI * 2;
const BLUE = [0.18, 0.46, 1, 0.92];
const CYAN = [0.34, 0.86, 1, 1];
const WHITE = [0.89, 0.96, 1, 1];
const LILAC = [0.64, 0.28, 1, 0.96];
const FADE = [0.1, 0.15, 0.9, 0];
const start = new Vector3();
const end = new Vector3();

function makeStyle(rank) {
  const tier = rankTier(rank);
  const mastery = Math.max(0, (rank - M_RANK) / (P_RANK - M_RANK));
  const power = 1 + tier * 0.28 + mastery * 0.55;
  return {
    tier,
    power,
    tint: tier === 2 ? WHITE : tier ? CYAN : BLUE,
    filament: { w: 0.023 * power, life: 0.092, br: 0, every: 0.04, rough: 0.08, a: 0.82 },
    fork: { w: 0.038 * power, life: 0.15, br: tier, every: 0.045, rough: 0.14 },
    interval: 0.125 / power
  };
}

const styles = Array.from({ length: P_RANK + 1 }, (_, rank) => makeStyle(rank));

export function lightningStyle(rank, tier = 0) {
  return styles[rank] ?? styles[tier === 2 ? P_RANK : tier ? M_RANK : 1];
}

function spark(fx, style, point, size, life, tint = style.tint) {
  fx.add.spawn(point.x, point.y, point.z, 0, 0.32, 0, life, size * style.power, 0.01, tint, FADE);
}

export function boltWake(fx, from, to, style) {
  const count = Math.min(46, Math.ceil(from.distanceTo(to) * 3 * style.power));
  const heading = Math.atan2(to.z - from.z, to.x - from.x);
  const sideX = -Math.sin(heading);
  const sideZ = Math.cos(heading);
  for (let index = 0; index < count; index++) {
    const progress = index / count;
    const radius = 0.24 * Math.sin(Math.PI * progress);
    const phase = progress * TURN * 2;
    start.lerpVectors(from, to, progress);
    start.x += sideX * radius * Math.cos(phase);
    start.y += radius * Math.sin(phase);
    start.z += sideZ * radius * Math.cos(phase);
    spark(fx, style, start, 0.115, 0.16 + 0.19 * progress);
  }
  if (style.tier) {
    start.lerpVectors(from, to, 0.58);
    start.y += 0.4;
    fx.light.bolt(from, start, style.filament);
    fx.light.bolt(start, to, style.filament);
  }
  if (style.tier === 2) {
    start.lerpVectors(from, to, 0.42);
    start.y -= 0.36;
    fx.light.bolt(from, start, style.fork);
    fx.light.bolt(start, to, style.fork);
  }
}

export function volleyWake(fx, from, to, style, side) {
  const distance = from.distanceTo(to);
  const steps = Math.ceil(distance * 4) + 1;
  let cursor = 0;
  return progress => {
    while (cursor <= progress * steps) {
      const phase = cursor++ / steps;
      const curve = Math.sin(phase * Math.PI);
      start.lerpVectors(from, to, phase);
      start.y += curve * distance * 0.03;
      end.copy(start);
      end.y += side * curve * (0.13 + Math.sin(phase * TURN * 2) * 0.08);
      spark(fx, style, end, 0.105, 0.19, side > 0 && style.tier === 2 ? LILAC : style.tint);
      if (style.tier && curve > 0.1 && cursor % 5 === 0) fx.light.bolt(start, end, style.filament);
    }
  };
}

export function closeMark(fx, target, style, visible) {
  let next = 0;
  fx.light._run(0.58, progress => {
    if (!visible() || progress < next) return;
    next = progress + 0.085;
    const radius = 0.32 + 0.72 * (1 - progress) ** 2;
    const height = 0.35 + progress * 1.7;
    const arms = 3 + style.tier;
    for (let arm = 0; arm < arms; arm++) {
      const angle = arm * TURN / arms + progress * 2.4;
      const dx = Math.cos(angle) * radius;
      const dz = Math.sin(angle) * radius;
      start.set(target.x + dx, height, target.z + dz);
      end.set(target.x + dx * 0.55, height + 0.38, target.z + dz * 0.55);
      fx.light.bolt(start, end, style.filament);
      spark(fx, style, start, 0.12, 0.22, style.tier === 2 ? LILAC : style.tint);
    }
  });
}

// Currents running up a Storm Rod, or round a Ball Lightning. `skill`: see storm-rod.js and ball-lightning.js in
// effects/ground-skills/.
export function chargeCurrents(fx, skill, { isRod }) {
  if (!skill.mesh.visible || skill.age < skill.nextCurrent) return;
  const { style } = skill;
  skill.nextCurrent = skill.age + style.interval;
  const center = skill.mesh.position;
  const radius = isRod ? 0.42 : 0.74 * skill.mesh.scale.x;
  const phase = skill.age * (isRod ? 5 : 7);
  for (let lane = 0; lane <= style.tier; lane++) {
    const angle = phase + lane * TURN / (style.tier + 1);
    const offset = Math.sin(angle) * radius;
    const height = isRod ? 0.22 + (skill.age * 1.6 + lane * 0.35) % 1.18 : center.y;
    start.set(center.x + radius * Math.cos(angle), height, center.z + offset);
    if (!isRod) start.y += offset * (lane === 1 ? -0.72 : 0.72);
    end.set(center.x + radius * Math.cos(angle - 0.84), start.y - 0.18, center.z + radius * Math.sin(angle - 0.84));
    fx.light.bolt(start, end, style.filament);
    spark(fx, style, start, 0.14, 0.28, lane === 2 ? LILAC : style.tint);
  }
}

export function stormForks(fx, point, style, radius) {
  const count = 3 + style.tier;
  const rotation = Math.random() * TURN;
  for (let index = 0; index < count; index++) {
    const angle = rotation + TURN * index / count;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    start.set(point.x + dx * 0.24, 0.85, point.z + dz * 0.24);
    end.set(point.x + dx * radius, 0.09, point.z + dz * radius);
    fx.light.bolt(start, end, style.fork);
    spark(fx, style, end, 0.18, 0.26);
    if (style.tier === 2) {
      start.set(end.x - dz * 0.22, 0.78, end.z + dx * 0.22);
      fx.light.bolt(end, start, style.filament);
      spark(fx, style, start, 0.14, 0.24, LILAC);
    }
  }
}
