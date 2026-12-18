import { M_RANK, P_RANK } from '../../shared/skills.js';

const ICE = [0.36, 0.93, 1, 1];
const GOLD = [1, 0.76, 0.31, 1];
const FADE = [0.28, 0.56, 1, 0];
const TURN = Math.PI * 2;
const FROST_SKILLS = new Set(['iceshot', 'barrage', 'trap', 'ward', 'blizzard']);

export function hasFrostAccent(event) {
  return event.mt && FROST_SKILLS.has(event.s) && !(event.s === 'iceshot' && event.shape);
}

export function frostAccent(event) {
  if (!hasFrostAccent(event)) return null;

  const isPerfect = event.mt === 2;
  const steps = Math.max(0, Math.min(P_RANK - M_RANK - 1, (event.rank ?? M_RANK) - M_RANK));
  const strength = isPerfect ? 1 : 0.36 + steps * 0.05;
  return { isPerfect, strength, tint: isPerfect ? GOLD : ICE };
}

export function traceFrostArrow(frost, accent, { curve, side, flight, isBarrage, finisher }) {
  if (!accent) return;

  const isMain = !isBarrage || finisher;
  const count = Math.round((isMain ? 22 : 7) * (0.6 + accent.strength));
  const point = curve.v0.clone();
  const size = (isMain ? 0.15 : 0.1) + accent.strength * 0.08;
  let emitted = 0;
  frost._run(null, flight, progress => {
    while (emitted < progress * count) {
      const fraction = ++emitted / count;
      const angle = fraction * TURN * 1.5;
      const width = Math.sin(Math.PI * fraction) * (isMain ? 0.36 : 0.18);
      curve.getPoint(fraction, point);
      const offset = Math.cos(angle) * width;
      const height = Math.sin(angle) * width;
      const colour = accent.isPerfect && emitted % 2 ? ICE : accent.tint;
      frost.fx.add.spawn(point.x + side.x * offset, point.y + height, point.z + side.z * offset,
        0, 0.35, 0, 0.27, size, 0.01, colour, FADE);
      if (accent.isPerfect && isMain) {
        frost.fx.add.spawn(point.x - side.x * offset, point.y - height, point.z - side.z * offset,
          0, 0.35, 0, 0.27, size, 0.01, GOLD, FADE);
      }
    }
  });
}

export function lightTrapBranches(frost, accent, target) {
  if (!accent) return;

  const steps = Math.round(4 + accent.strength * 6);
  let emitted = 0;
  frost._run(null, 0.3, progress => {
    while (emitted < progress * steps) {
      const radius = 1.1 * ++emitted / steps;
      for (let ray = 0; ray < 6; ray++) {
        const angle = TURN * ray / 6;
        const end = emitted === steps;
        const colour = accent.isPerfect && radius < 0.65 ? ICE : accent.tint;
        frost.fx.add.spawn(target.x + Math.sin(angle) * radius, 0.08, target.z + Math.cos(angle) * radius,
          0, end ? 1.75 : 0.22, 0, end ? 0.65 : 0.36, end ? 0.28 : 0.14, 0.01, colour, FADE);
      }
    }
  });
}

export function weaveWard(frost, accent, root) {
  if (!accent) return;

  const steps = Math.round(18 + accent.strength * 18);
  let emitted = 0;
  frost._run(null, 0.78, progress => {
    while (emitted < progress * steps) {
      const fraction = emitted++ / steps;
      const angle = -TURN * 1.3 * fraction;
      const radius = 0.48 + 0.4 * Math.sin(Math.PI * fraction);
      const offsetX = radius * Math.cos(angle);
      const offsetZ = radius * Math.sin(angle);
      const height = root.y + 1.85 - fraction * 1.5;
      frost.fx.add.spawn(root.x + offsetX, height, root.z + offsetZ,
        -offsetX, 0.45, -offsetZ, 0.4, 0.14 + 0.1 * accent.strength, 0.02, accent.tint, FADE);
      if (accent.isPerfect) {
        frost.fx.add.spawn(root.x - offsetX, height, root.z - offsetZ,
          offsetX, 0.45, offsetZ, 0.4, 0.22, 0.02, ICE, FADE);
      }
    }
  });
}
