// Creatures and players dying: the cry, the killing blow, and bodies of ice breaking apart.
import * as THREE from 'three';
import { bloodAt } from '../combat-feel.js';
import { bodyOf } from '../entities/bodies.js';
import { game, groundPoint, isHere } from './shared.js';

const KILL_HOLD = 0.08; // seconds a body holds still as it takes the killing blow
const GOLEM_VANISH_DELAY = 120; // milliseconds
const FROZEN_VANISH_DELAY = 60;

export const deathEvents = { die, icebreak: breakFrozenBody };

function die(event, entity, isMine) {
  if (isHere(entity)) playDeath(entity);
  const isCreature = entity && entity.d.k !== 'player';
  if (isCreature && event.by === game.myId) game.log(`You defeated <b>${game.esc(game.dname(entity.d))}</b>.`);
  if (isCreature && entity.d.k !== 'escort' && isHere(entity)) landKillingBlow(event, entity);
  if (isMine) game.log('You were struck down.', 'sys');
}

function playDeath(entity) {
  if (game.GOLEM.test(entity.d.k)) shatterGolem(entity);
  else if (entity.c.rift) breakRiftStone(entity);
  else playLastCry(entity);
}

function shatterGolem(entity) {
  const size = golemSize(entity.d.k);
  game.fx.shatter(groundPoint(entity), size);
  game.snd.play('shatter', entity, { rate: 1.15 - size * 0.18, gain: 0.7 + size * 0.15, far: 40 });
  game.snd.play('icecrack', entity, { rate: 0.8, gain: 0.6 });
  if (size > 2) game.shake = 0.5;
  setTimeout(() => {
    entity.gone = true;
  }, GOLEM_VANISH_DELAY);
}

function golemSize(kind) {
  if (kind === 'frost_colossus') return 2.6;
  if (/ice_golem|matron|warden/.test(kind)) return 1.5;
  if (kind === 'crystal_pillar') return 1.1;
  return 0.8;
}

function breakRiftStone(entity) {
  game.snd.play('rubble', entity, { gain: 1.1, far: 45 });
  game.snd.play('shatter', entity, { rate: 0.6, gain: 0.8, far: 45 });
  game.shake = Math.max(game.shake, 0.35);
}

function playLastCry(entity) {
  const kind = entity.d.k;
  const options = /hollow_king/.test(kind) ? { rate: 0.75, gain: 1.2, far: 45 } : {};
  game.snd.play(lastCry(kind), entity, options);
}

function lastCry(kind) {
  if (/wolf/.test(kind)) return 'wdeath';
  if (/bear|hollow_king/.test(kind)) return 'bdeath';
  return 'hdeath';
}

// It holds still a moment in a white flash. When the kill was yours, a deeper thud sounds under its cry.
function landKillingBlow(event, entity) {
  entity.stopT = KILL_HOLD;
  entity.c.flash?.();
  if (event.by === game.myId) {
    game.shake = Math.max(game.shake, 0.2);
    game.snd.play('hit', entity, { rate: 0.55, gain: 0.95 });
    game.snd.play('thunk', entity, { rate: 0.6, gain: 0.8 });
  }
  const canBeThrown = !game.GOLEM.test(entity.d.k) && !entity.c.rift && !entity.d.still;
  if (canBeThrown) throwBody(event, entity);
}

// the body is knocked back along the blow and leaves blood where it comes down
function throwBody(event, entity) {
  const [, bodyRadius, bodyHeight] = bodyOf(entity.d.k);
  const killer = event.by && game.ents.get(event.by);
  game.fx.blood(game.headPos(entity, bodyHeight * 0.6), 34);
  if (killer) entity.kb = knockbackFrom(killer, entity, knockbackOf(bodyRadius, bodyHeight));
  const { x, z } = landingPlace(entity);
  bloodAt(x, z, bodyRadius * 2.6, game.myZone);
}

function knockbackFrom(killer, entity, { distance, hop }) {
  const dx = entity.x - killer.x;
  const dz = entity.z - killer.z;
  const gap = Math.hypot(dx, dz) || 1;
  return { dx: dx / gap, dz: dz / gap, d: distance, hop, t: 0 };
}

// a wolf is thrown off its feet; a big body barely moves
function knockbackOf(bodyRadius, bodyHeight) {
  if (bodyHeight <= 1.2) return { distance: 1.1, hop: 0.35 };
  if (bodyHeight <= 2.2 && bodyRadius < 0.8) return { distance: 0.7, hop: 0.12 };
  return { distance: 0.4, hop: 0.05 };
}

function landingPlace({ x, z, kb: knockback }) {
  if (!knockback) return { x, z };
  return { x: x + knockback.dx * knockback.d, z: z + knockback.dz * knockback.d };
}

// killed while frozen: the body breaks like ice, shards flung all round, rime where it stood
function breakFrozenBody(event, entity) {
  if (!isHere(entity)) return;
  const place = groundPoint(event);
  if (game.DARK) flingIceShards(entity, place);
  else game.fx.shatter(place, 0.7);
  game.snd.play('shatter', place, { gain: 0.85, rate: 1.05 + Math.random() * 0.1 });
  game.snd.play('icecrack', place, { gain: 0.6 });
  setTimeout(() => {
    entity.gone = true;
  }, FROZEN_VANISH_DELAY);
}

function flingIceShards(entity, place) {
  const [, bodyRadius, bodyHeight] = bodyOf(entity.d.k);
  const frost = game.fx.frost;
  const middle = place.clone().setY(bodyHeight * 0.5);
  frost.shards(middle, new THREE.Vector3(1, 0, 0), 2.2 + bodyRadius * 2, Math.PI, 34, 16, 2.5);
  frost.burst(place.clone().setY(bodyHeight * 0.45), 12, 0.8 + bodyRadius * 0.4, 0.8);
  frost.spikes(place, 0.9 + bodyRadius, 6, 1, 0.9);
  frost.decal(place, 1 + bodyRadius, 3);
  frost.flash(place.clone().setY(0.9), 18);
}
