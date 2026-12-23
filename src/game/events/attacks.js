// Attacks and defences seen on a body: swings, shots, rolls, dodges and blocks.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { masteryFx } from '../mastery-fx.js';
import { playSkill } from '../skill-fx.js';
import { ELEMENT_COLORS, game, isHere, shakeAtLeast } from './shared.js';

const SWIPE_CONTACT = 0.23; // seconds from the start of a boss's swing until it hits, when the server doesn't say
const SWIPE_COLORS = { frost_colossus: 0x93e2ff, candle_wraith: 0xc386ff };
const BOW_RELEASE = 220; // milliseconds from the start of the draw until the arrow leaves
const CROSSBOW_RELEASE = 120;
const MUZZLE_DELAY = 180; // milliseconds
const LOWEST_MUZZLE = 0.5; // a muzzle lower than this isn't in place yet

export const attackEvents = {
  swing,
  shoot,
  shot,
  skill,
  roll,
  riposte,
  dodge,
  laststand: lastStand,
  block,
};

function swing(event, entity) {
  if (!entity) return;
  if (game.DARK && event.contact) entity.c.swing?.(event);
  else entity.c.swing?.();
  const usualRate = entity.d.k === 'player' ? 1 : 0.9;
  game.snd.play('swing', entity, { rate: event.big ? 0.6 : usualRate });
  if (event.c) game.snd.play('swing', entity, { rate: 0.65, gain: 1.1, at: event.c });
  if (event.big && isHere(entity)) bossSwipe(entity, event);
}

// a boss's wide swing: the sweep is drawn as the blow lands; `event.c` is when a second swing follows
function bossSwipe(boss, event) {
  const canSwing = () => isHere(boss) && boss.d.hp > 0 && game.ents.get(event.id) === boss;
  const color = SWIPE_COLORS[boss.d.k] ?? 0xffb477;
  const sweep = () => {
    if (canSwing()) game.fx.slash(game.headPos(boss, 0.9), boss.rot, 2.9, color);
  };
  const contactDelay = (event.contact || SWIPE_CONTACT) * 1000;
  setTimeout(sweep, contactDelay);
  if (!event.c) return;
  setTimeout(() => {
    if (!canSwing()) return;
    boss.c.swing?.(game.DARK ? { ...event, side: -event.side } : undefined);
    setTimeout(sweep, contactDelay);
  }, event.c * 1000);
}

function shoot(event, entity) {
  const target = game.ents.get(event.tid);
  if (!entity || !target) return;
  const isCrossbow = event.w === 'crossbow';
  game.snd.play('bow', entity, { rate: isCrossbow ? 0.8 : 1 });
  game.snd.play('arrow', entity, { at: 0.04, rate: isCrossbow ? 0.9 : 1.15 });
  entity.c.play(isCrossbow ? 'xbow' : 'bow', isCrossbow ? 0.45 : 0.5);
  const release = () => {
    const color = ELEMENT_COLORS[event.el];
    game.fx.arrow(game.handPos(entity), game.headPos(target, 1.2), isCrossbow, color, event.el);
  };
  setTimeout(release, isCrossbow ? CROSSBOW_RELEASE : BOW_RELEASE);
}

function shot(event, entity, isMine) {
  const target = game.ents.get(event.tid);
  if (!entity || !target) return;
  entity.c.shoot();
  setTimeout(() => {
    const from = muzzleOf(entity);
    if (game.FAN) game.fx.bolt(from, game.headPos(target, 1.25), THEME.skill.bolt);
    else game.fx.muzzle(from, game.headPos(target, 1.3));
  }, MUZZLE_DELAY);
  if (isMine) game.shake = 0.18;
}

function muzzleOf(entity) {
  const muzzle = new THREE.Vector3();
  entity.c.muzzle.getWorldPosition(muzzle);
  if (muzzle.y < LOWEST_MUZZLE) {
    muzzle.set(entity.x + Math.sin(entity.rot) * 0.6, 1.35, entity.z + Math.cos(entity.rot) * 0.6);
  }
  return muzzle;
}

function skill(event, entity, isMine) {
  playSkill(event, entity, isMine);
  game.skillSound(event, entity);
  const isMastered = event.mt;
  if (isMastered) masteryFx(event, entity);
  const isOvercharged = event.ov;
  if (!isOvercharged || !isHere(entity)) return;
  game.fx.aura(game.headPos(entity, 0), 0xffd060);
  game.snd.play('crit', entity, { gain: 0.7, rate: 0.8 });
  if (isMine) shakeAtLeast(0.3);
}

function roll(event, entity) {
  if (!entity) return;
  game.snd.play('roll', entity);
  entity.c.play('roll', 0.42);
  game.fx.dust(entity.c.root.position);
}

// Riposte (the warrior): the blow answered
function riposte(event, entity) {
  if (!isHere(entity)) return;
  const attacker = game.ents.get(event.to);
  if (attacker) drawRiposte(entity, attacker);
  game.snd.play('swing', entity, { rate: 1.3, gain: 0.6 });
}

function drawRiposte(warrior, attacker) {
  const vfx = game.DARK && game.fx.earth.vfx;
  if (!vfx) {
    game.fx.slash(game.headPos(attacker, 0), warrior.rot, 1.6);
    game.fx.shock(game.headPos(attacker, 0), 1.2, 0xb8c8d8);
    return;
  }
  const to = game.headPos(attacker, 0);
  const from = game.headPos(warrior, 0);
  const direction = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
  vfx.strike(game.headPos(attacker, 1.1), direction, 'riposte');
}

function dodge(event, entity) {
  const isEvasion = event.ev; // the passive tree's Evasion
  if (entity) game.floatText(game.headPos(entity, 2.2), isEvasion ? 'Evaded' : 'Dodge', 'xp');
}

function lastStand(event, entity, isMine) {
  if (entity) {
    game.floatText(game.headPos(entity, 2.4), 'Last Stand', 'gold');
    game.fx.aura(entity.c.root.position, 0xffd27a);
  }
  if (isMine) {
    game.snd.ui('magic', { rate: 1.1, gain: 0.8 });
    game.log('<b class="gold">Last Stand</b>: you recover a quarter of your life');
  }
}

function block(event, entity) {
  if (!entity) return;
  game.snd.play('block', entity);
  game.floatText(game.headPos(entity, 2.2), 'Block', 'dmg');
  game.fx.sparks(game.headPos(entity, 1.2), 10);
}
