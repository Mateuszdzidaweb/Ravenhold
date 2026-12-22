// Light going from one place to another: a streak along a line, and a glowing ember lobbed over an arc.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { createGlowBall } from './arrow-parts.js';
import { toParticleColor } from './particles.js';

const STREAK_SPEED = 36; // metres a second

// A dense trail that grows along the line. `isBig`: more of it, and wider.
export function addStreak(fx, from, to, { color, isBig = false }) {
  const tint = new THREE.Color(color);
  const start = toParticleColor(tint, 0.9);
  const end = [tint.r * 0.8, tint.g * 0.3, tint.b * 0.1, 0];
  const flight = (from.distanceTo(to) / STREAK_SPEED) * 1000; // milliseconds
  const motes = isBig ? 90 : 40;
  for (let index = 0; index < motes; index++) {
    const progress = index / motes;
    const place = from.clone().lerp(to, progress);
    setTimeout(() => addStreakMote(fx, place, { start, end, isBig }), progress * flight);
  }
}

function addStreakMote(fx, { x, y, z }, { start, end, isBig }) {
  fx.add.spawn(
    x + randomBetween(-0.1, 0.1),
    y + randomBetween(-0.1, 0.1),
    z + randomBetween(-0.1, 0.1),
    randomBetween(-0.3, 0.3),
    randomBetween(0.3, 1.2),
    randomBetween(-0.3, 0.3),
    randomBetween(0.3, 0.7),
    isBig ? randomBetween(0.35, 0.6) : randomBetween(0.18, 0.3),
    0.04,
    start,
    end,
  );
}

// `duration` in seconds; `height`: how high the arc goes, in metres. A Cluster gem's bomblets.
export function lobEmber(fx, from, to, { color, duration = 0.25, height = 0.9 }) {
  const ember = createGlowBall(color, true);
  const tint = new THREE.Color(color);
  ember.position.copy(from);
  fx.scene.add(ember);
  fx.transients.push({
    obj: ember,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      ember.position.lerpVectors(from, to, progress);
      ember.position.y += Math.sin(progress * Math.PI) * height;
      ember.scale.setScalar(1.2 - 0.3 * progress);
      addLobbedMote(fx, ember.position, tint);
    },
  });
}

function addLobbedMote(fx, { x, y, z }, tint) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-0.4, 0.4),
    randomBetween(-0.2, 0.6),
    randomBetween(-0.4, 0.4),
    randomBetween(0.2, 0.4),
    0.14,
    0.02,
    toParticleColor(tint, 0.9),
    [tint.r * 0.8, tint.g * 0.3, 0, 0],
  );
}
