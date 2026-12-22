// The 'fx' event: something taking hold of a body, named by `event.k` (a stun, a freeze, a shock, an infection...).
import { closeMark, lightningStyle } from '../../render/lightning-path.js';
import { bodyOf } from '../entities/bodies.js';
import { plantFuses } from './fuses.js';
import { elementColor, game, isHere, shakeAtLeast, skillName } from './shared.js';

export const statusEvents = { fx: takeHold };

const STATUSES = {
  wind: secondWind,
  shroud,
  fuse: lightFuse,
  infect,
  shock,
  discharge,
  stun,
  reset: resetCooldown,
  ouro: wakeOuroboros,
};

function takeHold(event, entity, isMine) {
  if (!isHere(entity)) return;
  if (event.k === 'stun' || event.k === 'frz') stopBody(event, entity, isMine);
  if (event.k === 'mark' && game.DARK) drawMark(event, entity);
  const showStatus = STATUSES[event.k] ?? plainStatus;
  showStatus(event, entity, isMine);
}

function stopBody(event, entity, isMine) {
  if (isMine) {
    game.notice(event.k === 'stun' ? 'Stunned' : 'Frozen');
    shakeAtLeast(0.2);
  }
  entity.c.cancelAttack?.();
}

function drawMark(event, entity) {
  const isStillThere = () => isHere(entity) && game.ents.get(event.id) === entity;
  closeMark(game.fx, entity, lightningStyle(event.rank), isStillThere);
}

function plainStatus(event, entity) {
  game.fx.statusBurst(game.headPos(entity, 1.1), event.k);
  if (event.k !== 'frz') return;
  game.snd.play('freeze', entity, { gain: 0.45, rate: 1.15 });
  if (game.DARK) game.fx.frost.burst(game.headPos(entity, 1.0), 5, 0.5);
}

// the passive tree: stamina back after rolling out of an enemy's skill
function secondWind(event, entity, isMine) {
  if (isMine) game.floatText(game.headPos(entity, 2.2), 'Second Wind', 'gold');
}

function shroud(event, entity, isMine) {
  game.fx.aura(game.headPos(entity, 0), 0x6a5aaa);
  game.snd.play('magic', entity, { rate: 0.5 });
  if (isMine) game.notice('Nightfall shrouds you');
}

function lightFuse(event, entity) {
  plantFuses(entity, event.n || 1, elementColor(event.el));
  game.fx.sparks(game.headPos(entity, 1.1), 4);
  game.snd.play('charge', entity, { gain: 0.2, rate: 2 });
}

// Contagion Shot's infection
function infect(event, entity) {
  game.fx.statusBurst(game.headPos(entity, 1.0), 'infect');
  game.snd.play('poison', entity, { gain: 0.5, rate: 1.2 });
}

function shock(event, entity) {
  if (game.DARK) game.fx.light.shockBurst(entity.c.root.position, bodySize(entity));
  else game.fx.sparkle(game.headPos(entity, 1.6), 0x9ab8ff);
  game.snd.play('zap', entity, { gain: 0.5, rate: 1.1 });
}

// the hit that uses up a Shock's charge
function discharge(event, entity, isMine) {
  if (game.DARK) game.fx.light.discharge(entity.c.root.position, bodySize(entity));
  else game.fx.sparks(game.headPos(entity, 1), 10);
  game.snd.play('zap', entity, { gain: 0.7, rate: 0.8 });
  if (!isMine) shakeAtLeast(0.08);
}

// [label height, half-width, height] (BODY in src/main.js)
const bodySize = entity => bodyOf(entity.d.k);

function stun(event, entity) {
  game.fx.sparkle(game.headPos(entity, 1.9), 0xffe08a);
  game.snd.play('thunk', entity, { gain: 0.6, rate: 1.4 });
}

// Execute's kill ends its cooldown
function resetCooldown(event, entity, isMine) {
  game.fx.aura(game.headPos(entity, 0), 0xc04040);
  if (isMine) game.notice(`${skillName(event.s, 'Skill')} ready`);
}

// the Legendary ring
function wakeOuroboros(event, entity, isMine) {
  game.fx.aura(game.headPos(entity, 0), 0x3ad69a);
  game.fx.shock(game.headPos(entity, 0), 2.2, 0x3ad69a);
  game.snd.play('magic', entity, { rate: 0.8 });
  if (isMine) game.notice('The Ouroboros wakes: skills cost no mana');
}
