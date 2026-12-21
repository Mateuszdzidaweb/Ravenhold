// A Fuse gem's fuses on an enemy (shared/gems.js): embers in the skill's colour orbiting its chest, one per fuse,
// pulsing faster as they mount, with a mote drifting up off them. When they go off they rush in and the burst follows.
import * as THREE from 'three';
import { FUSE } from '../../../shared/gems.js';
import { game } from './shared.js';

const RUSH_TIME = 0.14; // seconds the embers take to rush in
const DEATH_RUSH_TIME = 0.1; // the same, when the enemy dies with its fuses still burning
const SPARE_TIME = 0.3; // seconds the embers outlive the fuse, in case the server's word comes late
const ORBIT_RADIUS = 0.48; // metres
const FULL_CIRCLE = 6.2832;
const MOTE_CHANCE = 0.45; // each frame

export const FUSES_RUSH_IN = 130; // milliseconds from setting them off until the burst

const fusesByEnemy = new Map(); // by the enemy's id

export function plantFuses(enemy, count, color) {
  const fuses = fusesByEnemy.get(enemy.d.id) ?? createFuses(enemy, color);
  while (fuses.group.children.length < Math.min(count, FUSE.max)) {
    fuses.group.add(game.fx.ember(color));
  }
  fuses.transient.dur = fuses.transient.t + FUSE.delay + SPARE_TIME;
}

// Whether the enemy had any.
export function setOffFuses(enemyId) {
  const fuses = fusesByEnemy.get(enemyId);
  if (!fuses) return false;
  rushIn(fuses, RUSH_TIME);
  return true;
}

function createFuses(enemy, color) {
  const group = new THREE.Group();
  game.scene.add(group);
  const fuses = {
    group,
    enemy,
    color: new THREE.Color(color),
    isRushingIn: false,
    startAngle: Math.random() * 6.28,
    transient: { obj: group, t: 0, dur: 0 },
  };
  fuses.transient.onUpdate = () => updateFuses(fuses);
  fuses.transient.onEnd = () => {
    if (fusesByEnemy.get(enemy.d.id) === fuses) fusesByEnemy.delete(enemy.d.id);
  };
  fusesByEnemy.set(enemy.d.id, fuses);
  game.fx.transients.push(fuses.transient);
  return fuses;
}

function rushIn(fuses, duration) {
  if (fuses.isRushingIn) return;
  fuses.isRushingIn = true;
  fuses.transient.dur = fuses.transient.t + duration;
}

function updateFuses(fuses) {
  const { group, enemy } = fuses;
  const chest = game.headPos(enemy, 1.05);
  group.position.set(chest.x, chest.y, chest.z);
  if (enemy.d.hp <= 0 || enemy.gone) rushIn(fuses, DEATH_RUSH_TIME);
  moveEmbers(fuses);
  if (!fuses.isRushingIn && Math.random() < MOTE_CHANCE) spawnMote(fuses);
}

function moveEmbers({ group, transient, startAngle, isRushingIn }) {
  const time = transient.t;
  const rush = isRushingIn ? Math.min(1, Math.max(0, 1 - (transient.dur - time) / RUSH_TIME)) : 0;
  const count = group.children.length;
  const radius = ORBIT_RADIUS * (1 - rush);
  const turnSpeed = 3 + 1.2 * count;
  group.children.forEach((ember, index) => {
    const angle = startAngle + time * turnSpeed + (index * FULL_CIRCLE) / count;
    const height = 0.12 * Math.sin(time * 5 + index * 1.7) * (1 - rush);
    ember.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    const pulse = 0.75 + 0.3 * Math.sin(time * (6 + 2 * count) + index);
    ember.scale.setScalar(pulse * (1 + rush * 0.8));
  });
}

function spawnMote({ group, color }) {
  const ember = group.children[Math.floor(Math.random() * group.children.length)];
  if (!ember) return;
  game.fx.add.spawn(
    group.position.x + ember.position.x,
    group.position.y + ember.position.y,
    group.position.z + ember.position.z,
    0,
    0.2 + Math.random() * 0.3,
    0,
    0.35,
    0.1,
    0.02,
    [color.r, color.g, color.b, 0.8],
    [color.r, color.g, color.b, 0],
  );
}
