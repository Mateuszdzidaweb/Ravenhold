import { M_RANK, P_RANK } from '../../shared/skills.js';

const TURN = Math.PI * 2;
const COPPER = [1, 0.32, 0.04, 1];
const GOLD = [1, 0.68, 0.12, 1];
const WHITE = [1, 0.78, 0.35, 0.88];
const ASH = [1, 0.08, 0.01, 0];

export function flameStyle(event) {
  const tier = event.mt || 0;
  const progress = tier === 1 ? ((event.rank ?? M_RANK) - M_RANK) / (P_RANK - M_RANK) : 0;
  return {
    strands: 1 + tier,
    heat: 0.38 + tier * 0.3 + progress * 0.26,
    color: tier === 2 ? WHITE : tier ? GOLD : COPPER
  };
}

function trace(fire, duration, steps, draw) {
  let cursor = 0;
  fire._run(null, duration, progress => {
    const end = Math.floor(progress * steps);
    while (cursor <= end) {
      draw(cursor / steps);
      cursor++;
    }
  });
}

function spark(fire, style, x, y, z, size, life) {
  fire.fx.add.spawn(x, y, z, 0, 0.45, 0, life, size * (0.65 + style.heat * 0.45), 0.01, style.color, ASH);
}

export function fireArrow(fire, style, from, to, duration) {
  const distance = from.distanceTo(to);
  const angle = Math.atan2(to.z - from.z, to.x - from.x);
  const sideX = -Math.sin(angle);
  const sideZ = Math.cos(angle);
  trace(fire, duration, Math.ceil(distance * 5) + 1, progress => {
    const arc = Math.sin(progress * Math.PI);
    const x = from.x + (to.x - from.x) * progress;
    const z = from.z + (to.z - from.z) * progress;
    const y = from.y + (to.y - from.y) * progress + arc * distance * 0.03;
    for (let strand = 0; strand < style.strands; strand++) {
      const spin = TURN * (strand / style.strands + progress * distance * 0.26);
      const offset = Math.cos(spin) * 0.24 * arc;
      spark(fire, style, x + sideX * offset, y + Math.sin(spin) * 0.24 * arc, z + sideZ * offset, 0.2, 0.24);
    }
  });
}

export function ignite(fire, style, point, duration = 0.38, height = 1.35) {
  trace(fire, duration, 25, progress => {
    const radius = (0.13 + height * 0.22) * Math.sin(Math.PI * progress);
    for (let strand = 0; strand < style.strands; strand++) {
      const angle = TURN * (strand / style.strands + progress * (1 + style.heat));
      const x = point.x + radius * Math.cos(angle);
      const z = point.z + radius * Math.sin(angle);
      const y = point.y + height * progress;
      spark(fire, style, x, y, z, 0.24, 0.32);
      fire.flame(x, y, z, 0.27, 0.48, 0.22, 0, 0.8, 0, style.heat);
    }
  });
}

export function vaultWake(fire, style, position, visible) {
  trace(fire, 0.55, 32, progress => {
    if (!visible()) return;
    const point = position();
    const spread = 0.7 * Math.sin(Math.PI * progress);
    for (let strand = 0; strand <= style.strands; strand++) {
      const angle = TURN * (strand / (style.strands + 1) + progress);
      const x = point.x + Math.cos(angle) * spread;
      const z = point.z + Math.sin(angle) * spread;
      spark(fire, style, x, point.y, z, 0.24, 0.38);
      fire.flame(x, point.y, z, 0.32, 0.68, 0.28, 0, -1.4, 0, style.heat);
    }
  });
}

export function fireBloom(fire, style, point, radius, meteor) {
  const tongues = (meteor ? 8 : 6) + style.strands;
  const rotation = Math.random() * TURN;
  trace(fire, meteor ? 0.36 : 0.24, 8, progress => {
    const front = radius * (1 - (1 - progress) ** 2);
    for (let ray = 0; ray < tongues; ray++) {
      const bend = meteor ? Math.sin(progress * 22 + ray) * 0.085 : progress * 0.32;
      const angle = rotation + TURN * (ray + Math.random() * 0.42) / tongues + bend;
      const distance = front * (0.76 + Math.random() * 0.24);
      const x = point.x + distance * Math.cos(angle);
      const z = point.z + distance * Math.sin(angle);
      const lift = 0.65 + Math.random() * 1.8;
      const size = 0.035 + Math.random() * 0.065;
      fire.fx.add.spawn(x, 0.12, z, 0, lift, 0, 0.55, size, 0.01, style.color, ASH, 1.4, 0.55);
      if (Math.random() < 0.43) {
        const height = (meteor ? 1.25 : 0.95) * (0.6 + Math.random()) * (1.2 - progress * 0.5);
        fire.flame(x, 0.03, z, 0.45, height, 0.32 + Math.random() * 0.3, 0, 0.35, 0, style.heat);
      }
    }
  });
}

export function fallingCinders(fire, style, point, progress) {
  for (let strand = 0; strand < style.strands; strand++) {
    const angle = TURN * (strand / style.strands + progress * 2);
    const radius = 1.25 - progress * 0.45;
    const x = point.x + radius * Math.cos(angle);
    const z = point.z + radius * Math.sin(angle);
    spark(fire, style, x, point.y, z, 0.52, 0.36);
    fire.flame(x, point.y, z, 0.46, 0.84, 0.25, 0, 1.5, 0, style.heat);
  }
}

export function plumage(fire, style, point, side, dir, width, progress) {
  const beat = Math.sin(progress * TURN * 2.5);
  for (let sign = -1; sign <= 1; sign += 2) {
    for (let feather = 1; feather <= 6; feather++) {
      const reach = feather / 6;
      const offset = sign * reach * width;
      const sweep = reach ** 2 * 1.4;
      const x = point.x + side.x * offset - dir.x * sweep;
      const z = point.z + side.z * offset - dir.z * sweep;
      const y = point.y + reach * (0.28 + beat * 0.68);
      fire.flame(x, y - 0.2, z, 0.54, 0.7, 0.13, -dir.x, 0.3, -dir.z, style.heat * (1 - reach * 0.6));
      if (feather > 6 - style.strands) spark(fire, style, x, y, z, 0.28, 0.24 + reach * 0.12);
    }
  }
}
