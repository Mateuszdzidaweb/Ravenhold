import { walkable } from '../path.js';

const point = (x, z) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];

function choosePattern(enemy) {
  const state = enemy.bs;
  const chance = enemy.hp < enemy.maxHp / 2 ? 0.72 : 0.45;
  const split = state.pattern === 'single' && Math.random() < chance;
  state.pattern = split ? 'split' : 'single';
  return split;
}

export function windUp(sim, enemy, target, move, radius, duration) {
  const nova = move === 'nova';
  enemy.rot = Math.atan2(target.x - enemy.x, target.z - enemy.z);
  const origin = nova ? enemy : target;
  const at = [point(origin.x, origin.z)];
  if (choosePattern(enemy)) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const angle = enemy.rot + (nova ? 0 : side * Math.PI / 2);
    const offset = nova ? Math.min(radius, Math.hypot(target.x - enemy.x, target.z - enemy.z)) : radius * 1.15;
    const extra = point(origin.x + Math.sin(angle) * offset, origin.z + Math.cos(angle) * offset);
    if (offset > 1 && walkable(sim.grids[enemy.zone], ...extra)) {
      at.push(extra);
      radius *= 0.72;
    }
  }
  const [x, z] = at[0];
  const area = { x, z, at, r: radius, t: duration };
  enemy.bs.cast = { k: move, ...area };
  sim.events.push({ e: 'tele', id: enemy.id, move, ...area });
  return true;
}

export function impact(sim, enemy, cast, multiplier, after) {
  const hit = new Set();
  for (const [x, z] of cast.at) {
    sim.areaHit(enemy, x, z, cast.r, multiplier, hit, after);
    const ice = enemy.kind === 'bridge_warden' || enemy.kind === 'frost_colossus';
    sim.events.push({ e: 'boom', x, z, el: cast.k, r: cast.r, ice });
  }
  enemy.bs.cast = null;
}

export function candleTargets(grid, enemy, target, spread) {
  const at = [point(target.x, target.z)];
  const direction = Math.atan2(target.x - enemy.x, target.z - enemy.z);
  const pattern = (enemy.bs.flamePattern ?? -1) + 1 + Math.floor(Math.random() * 2);
  enemy.bs.flamePattern = pattern % 3;
  const angle = [Math.PI / 2, Math.PI / 3, 2 * Math.PI / 3][enemy.bs.flamePattern];
  for (const side of [-1, 1]) {
    const heading = direction + side * angle;
    const next = point(target.x + Math.sin(heading) * spread, target.z + Math.cos(heading) * spread);
    if (walkable(grid, ...next)) at.push(next);
  }
  return at;
}

export function iceTargets(enemy, target, radius) {
  const count = 3 + Math.floor(Math.random() * 3);
  const at = [point(target.x, target.z)];
  const angle = Math.atan2(target.x - enemy.x, target.z - enemy.z) + Math.random() * Math.PI;
  const spacing = radius * 2.12;
  const line = !enemy.bs.line && Math.random() < 0.4;
  enemy.bs.line = line;
  for (let index = 1; index < count; index++) {
    const turn = line ? index * Math.PI : index * Math.PI * 2 / (count - 1);
    const distance = spacing * (line ? Math.ceil(index / 2) : 1);
    at.push(point(target.x + Math.sin(angle + turn) * distance, target.z + Math.cos(angle + turn) * distance));
  }
  return at;
}

export function chargeEnd(grid, enemy, distance) {
  const limit = Math.min(8.8, distance + 2.5);
  let end = point(enemy.x, enemy.z);
  for (let step = 0.25; step < limit + 0.25; step += 0.25) {
    const reach = Math.min(step, limit);
    const next = point(enemy.x + Math.sin(enemy.rot) * reach, enemy.z + Math.cos(enemy.rot) * reach);
    if (!walkable(grid, ...next)) break;
    end = next;
  }
  return end;
}
