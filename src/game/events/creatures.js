// Creatures and bosses acting: noticing you, warning of a skill on the ground (ENEMY_SKILL,
// shared/sim/enemy-skills.js), raging, howling and calling others. The blow itself is in creature-blows.js.
import { game, groundPoint, isHere } from './shared.js';

const SWING_LEAD = 260; // milliseconds before the blow lands that the swing starts

export const creatureEvents = {
  aggro: noticePlayer,
  eskill: useSkill,
  tele: warnOfBossAttack,
  candles: lightCandles,
  summon,
  rage,
  howl,
  aim,
};

function noticePlayer(event, entity) {
  if (!isHere(entity)) return;
  const kind = entity.d.k;
  const isBear = /bear/.test(kind);
  if (isBear) entity.c.roar?.();
  const voice = /hollow_king/.test(kind) ? 'roar' : voiceOf(kind);
  game.snd.play(voice, entity, isBear ? { rate: 0.95 } : { gain: 0.8 });
}

function voiceOf(kind) {
  if (/bear/.test(kind)) return 'roar';
  if (/wolf/.test(kind)) return 'growl';
  return 'grunt';
}

function useSkill(event, entity) {
  if (!isHere(entity)) return;
  if (game.DARK) entity.c.prepareAttack?.(event);
  if (event.sh === 'back') {
    game.fx.dustBurst(groundPoint(event), 0.8);
    game.snd.play('roll', entity, { gain: 0.5 });
    return;
  }
  // (the rage itself comes with the 'rage' event)
  if (event.sh === 'rage') {
    entity.c.roar?.();
    game.snd.play('roar', entity, { gain: 0.9, rate: 0.85 });
    return;
  }
  warnOnGround(event, entity);
  if (event.sh === 'ring' || event.sh === 'howl') entity.c.roar?.();
  else setTimeout(() => swingIfAble(event, entity), Math.max(0, event.t * 1000 - SWING_LEAD));
  game.snd.play(voiceOf(entity.d.k), entity, { gain: 0.6, rate: 0.9 });
}

// the red shape on the ground; a barrage has a circle for each of its blows
function warnOnGround(event, entity) {
  const { x, z, a: angle, r: radius, t: time } = event;
  if (event.at) warnCircles(event);
  switch (event.sh) {
    case 'ring':
    case 'circle':
    case 'pool':
      game.fx.warn(x, z, radius, time);
      break;
    case 'cone':
      game.fx.warnCone(x, z, angle, radius, event.arc, time);
      break;
    case 'line':
    case 'lunge': {
      const length = event.len || 0;
      game.fx.warnLine(x, z, x + Math.sin(angle) * length, z + Math.cos(angle) * length, time);
      break;
    }
    case 'bolt':
      game.fx.warnLine(entity.x, entity.z, x, z, time);
      break;
  }
}

function warnCircles(event) {
  for (const [x, z] of event.at) {
    game.fx.warn(x, z, event.r, event.t);
  }
}

function swingIfAble(event, entity) {
  if (game.ents.get(event.id) !== entity || entity.d.hp <= 0 || !isHere(entity)) return;
  if (entity.d.st === 'frozen' || entity.d.st === 'stunned') return;
  entity.c.swing?.();
}

function warnOfBossAttack(event, entity) {
  if (!isHere(entity)) return;
  game.snd.play('roar', entity, { rate: 0.7, gain: 1.1 });
  if (event.at) warnCircles(event);
  else game.fx.warn(event.x, event.z, event.r, event.t);
  entity.c.roar?.();
}

// the Candlewarden lights candles under you: red circles, then they burst
function lightCandles(event, entity) {
  if (!isHere(entity)) return;
  warnCircles(event);
  game.snd.play('freeze', entity, { rate: 0.6, gain: 0.7 });
  entity.c.roar?.();
}

function summon(event, entity, isMine) {
  if (!isHere(entity)) return;
  const callsWraiths = event.w;
  if (callsWraiths) {
    game.snd.play('roar', entity, { rate: 0.55, gain: 0.9 });
    entity.c.roar?.();
    game.fx.shock(game.headPos(entity, 0), 7, 0x7a3aac);
    return;
  }
  // wolves out of the dark
  game.snd.play('howl', entity, { gain: 0.9 });
  game.snd.play('roar', entity, { rate: 0.65, at: 0.3 });
  entity.c.roar?.();
  game.fx.shock(game.headPos(entity, 0), 7, 0x6a5a8a);
  if (isMine || entity.d.aggro) game.shake = 0.35;
}

function rage(event, entity) {
  if (!isHere(entity)) return;
  game.fx.aura(game.headPos(entity, 0), 0xd0402a);
  game.fx.shock(game.headPos(entity, 0), 3, 0xd0402a);
  game.floatText(game.headPos(entity, 2.6), 'Enraged', 'crit');
}

// a Pack Leader's howl: its pack swings faster
function howl(event, entity) {
  if (!isHere(entity)) return;
  entity.c.roar?.();
  game.snd.play('howl', entity, { gain: 0.9 });
  game.fx.shock(game.headPos(entity, 0), 6, 0x8a7a5a);
}

function aim(event, entity) {
  if (!isHere(entity)) return;
  const isArrow = event.a;
  if (!isArrow) game.fx.warnLine(event.x, event.z, event.tx, event.tz, event.t);
  if (game.DARK) entity.c.prepareAttack?.(event);
  entity.c.shoot?.();
}
