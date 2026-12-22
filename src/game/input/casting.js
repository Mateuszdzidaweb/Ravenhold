// Using a slot of the hotbar: a potion, or a skill aimed at an enemy, a spot on the ground or yourself.
import { ACTIVE, aimOf } from '../../../shared/skills.js';
import { thingUnderCursor } from './cursor.js';
import { setTarget, targetView } from './selection.js';

const POTION_SLOTS = { q: 'hp', e: 'mp' };
const GROUND_COLOR = 0xffb060;
const DEFAULT_RANGE = 10; // metres, until the server has sent your stats
const EXTRA_REACH = 2; // metres past your range where a fighting enemy is still picked for you

let game; // src/main.js's shared state

export function initCasting(sharedState) {
  game = sharedState;
}

export function useSlot(slot) {
  const kind = POTION_SLOTS[slot];
  if (!kind) {
    castSlot(slot, thingUnderCursor());
    return;
  }
  game.net.send({ t: 'potion', kind });
  game.ui.flash(slot);
}

// `thing`: what is under the cursor, from thingUnderCursor.
export function castSlot(slot, thing) {
  const skillId = game.ui.state.me?.bar?.[slot];
  if (skillId && !ACTIVE[skillId]) return;
  game.ui.flash(slot);
  if (!skillId) {
    game.notice('No skill on this slot — open Skills (K)');
    return;
  }
  const aim = aimOf(skillId);
  if (aim === 'self') sendCast(skillId);
  else if (aim === 'ground') castAtGround(skillId, thing);
  else castAtEnemy(skillId, thing);
}

function castAtGround(skillId, thing) {
  const spot = thing?.kind === 'enemy' ? thing.view : thing?.point;
  if (!spot) {
    // the server aims at the nearest enemy
    sendCast(skillId);
    return;
  }
  sendCast(skillId, { x: spot.x, z: spot.z });
  game.fx.clickAt(spot.x, spot.z, GROUND_COLOR);
}

function castAtEnemy(skillId, thing) {
  const enemy = chooseEnemy(thing);
  if (!enemy) {
    game.notice('No target');
    return;
  }
  setTarget(enemy.d.id);
  sendCast(skillId, { id: enemy.d.id });
}

// The enemy under the cursor, else your target, else the nearest one in reach that is fighting.
function chooseEnemy(thing) {
  if (thing?.kind === 'enemy') return thing.view;
  const target = targetView();
  if (target && isAliveHere(target)) return target;
  return nearestFightingEnemy();
}

function nearestFightingEnemy() {
  const { me } = game;
  let nearest = null;
  let nearestDistance = (game.ui.state.me?.stats?.range || DEFAULT_RANGE) + EXTRA_REACH;
  for (const entity of game.ents.values()) {
    if (!isAliveHere(entity) || !isFightingCreature(entity)) continue;
    const distance = Math.hypot(entity.x - me.x, entity.z - me.z);
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearest = entity;
  }
  return nearest;
}

function isAliveHere(entity) {
  return entity.d.hp > 0 && entity.zone === game.myZone;
}

function isFightingCreature(entity) {
  return Boolean(entity.d.fg) && entity.d.k !== 'player' && entity.d.k !== 'escort';
}

function sendCast(skillId, aim = {}) {
  game.net.send({ t: 'cast', s: skillId, ...aim });
}
