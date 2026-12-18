import { M_RANK, P_RANK, rankTier } from '../../shared/skills.js';

const TURN = 2 * Math.PI;
const ACID = [0.48, 0.86, 0.06, 0.83];
const LIME = [0.75, 1, 0.16, 0.9];
const PEARL = [0.82, 1, 0.52, 1];
const FADE = [0.05, 0.35, 0.02, 0];
const SPORE = [0.58, 0.22, 0.86, 0.82];
const VAPOUR = [0.18, 0.38, 0.05, 0.36];
const INK = [0.025, 0.07, 0.012, 0.92];

export function poisonStyle(rank = 1) {
  const tier = rankTier(rank);
  const mastery = Math.max(0, Math.min(1, (rank - M_RANK) / (P_RANK - M_RANK)));
  return {
    tier,
    color: tier === 2 ? PEARL : tier ? LIME : ACID,
    strength: 1 + tier * 0.22 + mastery * 0.38,
    count: 8 + tier * 4 + Math.round(mastery * 6)
  };
}

export function venomTrail(fx, skill, rank, from, to) {
  const style = poisonStyle(rank);
  const length = from.distanceTo(to);
  const steps = Math.ceil(length * 4) + 1;
  const angle = Math.atan2(to.z - from.z, to.x - from.x);
  const sideX = -Math.sin(angle);
  const sideZ = Math.cos(angle);
  const infected = skill === 'contagion' || skill === 'swarm';
  let cursor = 0;
  return progress => {
    while (cursor <= progress * steps) {
      const phase = cursor++ / steps;
      const arc = Math.sin(phase * Math.PI);
      const x = from.x + (to.x - from.x) * phase;
      const z = from.z + (to.z - from.z) * phase;
      const y = from.y + (to.y - from.y) * phase + arc * length * 0.03;
      const size = (0.07 + Math.random() * 0.08) * style.strength;
      fx.add.spawn(x, y, z, 0, 0, 0, 0.35, size, 0.01, style.color, FADE, 4);
      if (cursor % 2 === 0) {
        fx.norm.spawn(x, y, z, 0, 0.28, 0, 0.36, 0.12, 0.43, infected ? INK : VAPOUR, FADE);
      }
      for (let strand = 0; strand < style.tier; strand++) {
        const twist = phase * length * 2 + strand * Math.PI;
        const offset = arc * Math.sin(twist) * 0.19;
        const height = y + arc * Math.cos(twist) * 0.19;
        const tint = infected || strand ? SPORE : LIME;
        fx.add.spawn(x + sideX * offset, height, z + sideZ * offset, 0, 0.1, 0, 0.22, 0.105, 0, tint, FADE);
      }
    }
  };
}

export function venomSplash(fx, point, style, infected) {
  for (let drop = 0; drop < style.count; drop++) {
    const angle = TURN * Math.random();
    const speed = 0.4 + Math.random() * 1.15;
    const rise = infected ? 1.5 + Math.random() : Math.random() * 1.5;
    const color = infected && drop % 3 === 0 ? SPORE : style.color;
    const dx = Math.cos(angle) * speed;
    const dz = Math.sin(angle) * speed;
    const size = (0.055 + Math.random() * 0.07) * style.strength;
    fx.add.spawn(point.x, point.y, point.z, dx, rise, dz, 0.52, size, 0.01, color, FADE, infected ? 3 : 8);
  }
}

export function leechDraw(fx, point, style) {
  for (let mote = 0; mote < style.count * 2; mote++) {
    const angle = TURN * Math.random();
    const radius = 0.8 + Math.random() * 0.65;
    const dx = Math.cos(angle) * radius;
    const dz = Math.sin(angle) * radius;
    const life = 0.32 + Math.random() * 0.53;
    const tint = style.tier === 2 && mote % 4 === 0 ? SPORE : style.color;
    fx.add.spawn(point.x + dx, 0.1, point.z + dz, -dx / life, 1.2 / life, -dz / life,
      life, 0.05, 0.11 * style.strength, tint, FADE);
  }
}

export function toxicZone(fx, zone, dt) {
  const style = zone.poison;
  const swarm = zone.k === 'swarm';
  const rate = style.count * (swarm ? 3 : 1.6);
  zone.spores += dt * rate;
  while (zone.spores >= 1) {
    zone.spores--;
    const angle = swarm ? zone.t * 6 + Math.random() * 1.4 : Math.random() * TURN;
    const radius = zone.r * (swarm ? 0.42 + Math.random() * 0.42 : Math.sqrt(Math.random()) * 0.92);
    const dx = radius * Math.cos(angle);
    const dz = radius * Math.sin(angle);
    const x = zone.x + dx;
    const z = zone.z + dz;
    const tint = style.tier === 2 && Math.random() < 0.3 ? SPORE : style.color;
    if (swarm) {
      const y = 1 + Math.sin(angle * 2) * 0.36;
      fx.norm.spawn(x, y, z, -dz * 2, 0.3, dx * 2, 0.22, 0.13, 0.02, INK, FADE);
      fx.add.spawn(x, y, z, -dz, 0, dx, 0.2, 0.09 * style.strength, 0.01, tint, FADE);
    } else {
      fx.norm.spawn(x, 0.09, z, -dx * 0.28, 0.48, -dz * 0.28, 0.85, 0.24, 0.92, VAPOUR, FADE);
      fx.add.spawn(x, 0.12, z, 0, 0.4 + Math.random(), 0, 0.62, 0.08 * style.strength, 0.01, tint, FADE);
    }
  }
}
