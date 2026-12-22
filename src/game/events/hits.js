// A blow landing: its sound, blood or sparks, the number over the enemy, and the hints about what protects it.
import { stickArrow } from '../combat-feel.js';
import { bodyOf } from '../entities/bodies.js';
import { game, isHere } from './shared.js';

const IMPACT_GAP = 85; // milliseconds between two of your own impact thuds
const HINT_GAP = 6; // seconds between two hints about a shielded enemy
const CRIT_HOLD = 0.05; // seconds an enemy holds still when you crit it
const ARROW_GAP = 0.2; // seconds between two arrows sticking in the same body

let nextImpactAt = 0;
let nextShieldHintAt = 0; // seconds, on game.time
let hasExplainedRift = false;

export const hitEvents = { hit };

function hit(event, entity, isMine) {
  if (!entity) return;
  if (event.dot) {
    showDamageOverTime(event, entity, isMine);
    return;
  }
  const isYours = event.by === game.myId;
  playHitSounds({ event, entity, isMine, isYours });
  if (isYours) {
    explainProtection(entity);
    if (event.crit && entity.d.k !== 'player') holdStill(entity);
  }
  leaveArrowIn(event, entity);
  entity.c.hurt();
  drawImpact(event, entity);
  if (isMine || isYours || isHere(entity)) showDamage({ event, entity, isMine, isYours });
  if (event.rot && isHere(entity)) burstSpores(event, entity, isYours);
  if (isMine) game.shake = 0.25;
}

function showDamageOverTime(event, entity, isMine) {
  if (!isMine && event.by !== game.myId) return;
  const enemyStyle = event.dot === 'fire' ? 'burn' : 'venom';
  game.floatText(game.headPos(entity, 1.9), event.dmg, isMine ? 'hurt' : enemyStyle);
}

function playHitSounds({ event, entity, isMine, isYours }) {
  const isEnemy = game.DARK && entity.d.k !== 'player' && entity.d.k !== 'escort';
  const pitch = isEnemy ? 0.91 + Math.random() * 0.18 : 1;
  game.snd.play('hit', entity, { rate: pitch, gain: isEnemy ? 0.88 : 1 });
  if (isEnemy && isYours && performance.now() >= nextImpactAt) {
    nextImpactAt = performance.now() + IMPACT_GAP;
    game.snd.play('thump', entity, { rate: pitch * (event.crit ? 0.76 : 1.28), gain: event.crit ? 0.55 : 0.28 });
  }
  if (event.crit) game.snd.play('crit', entity);
  if (isMine && Math.random() < 0.3) game.snd.play('grunt', entity, { gain: 0.6 });
}

// why your blows do little to it
function explainProtection(entity) {
  if (entity.d.ms) hintShield('Shielded: break her crystal pillars first');
  if (entity.d.ia) hintShield('Ice armour: lead him past a burning brazier');
  if (entity.c.rift && !hasExplainedRift) {
    hasExplainedRift = true;
    game.notice('Rift Stone: creatures pour out as it cracks — break it for its treasure');
  }
}

function hintShield(text) {
  if (nextShieldHintAt > game.time) return;
  nextShieldHintAt = game.time + HINT_GAP;
  game.notice(text);
}

function holdStill(entity) {
  entity.stopT = Math.max(entity.stopT || 0, CRIT_HOLD);
  game.shake = Math.max(game.shake, 0.14);
}

// an arrow from any archer stays in the body it hits (combat-feel.js)
function leaveArrowIn(event, entity) {
  const attacker = event.by && game.ents.get(event.by);
  const isArcher = attacker?.d.k === 'player' && (attacker.d.wp === 'bow' || attacker.d.wp === 'crossbow');
  const isFlesh = entity.d.k !== 'player' && !game.GOLEM.test(entity.d.k) && !entity.c.rift;
  if (!isArcher || !isFlesh || entity.arrowAt > game.time - ARROW_GAP) return;
  entity.arrowAt = game.time;
  const [, , bodyHeight] = bodyOf(entity.d.k);
  stickArrow(entity, attacker.x, attacker.z, bodyHeight * 0.55);
}

function drawImpact(event, entity) {
  if (game.GOLEM.test(entity.d.k)) game.fx.iceChips(game.headPos(entity, 1.25), event.crit ? 18 : 10);
  else if (entity.c.rift) game.fx.sparks(game.headPos(entity, 1.3), event.crit ? 16 : 9);
  else game.fx.blood(game.headPos(entity, 1.25), event.crit ? 22 : 12);
  const attacker = event.by && game.ents.get(event.by);
  if (attacker && attacker.d.k === 'player') game.fx.sparks(game.headPos(entity, 1.3), 5);
}

// your own hits arc away and add up (src/ui/float-text.js)
function showDamage({ event, entity, isMine, isYours }) {
  const text = event.dmg + (event.crit ? '!' : '');
  const enemyStyle = event.crit ? 'crit' : 'dmg';
  const running = !isMine && isYours ? { key: entity.d.id, amt: event.dmg, crit: !!event.crit } : null;
  game.floatText(game.headPos(entity, 2.1), text, isMine ? hurtStyle(event) : enemyStyle, running);
}

// a third or more of the damage from frost shows icy blue, from fire ember orange
function hurtStyle(event) {
  if (event.fp * 3 >= event.dmg) return 'hurt frosty';
  if (event.bp * 3 >= event.dmg) return 'hurt burning';
  return 'hurt';
}

// a Rot gem's hit (shared/gems.js): more spores the more stacks of poison
function burstSpores(event, entity, isYours) {
  game.fx.rotBurst(game.headPos(entity, 1.1), event.rot);
  if (isYours && Math.random() < 0.5) game.snd.play('poison', entity, { gain: 0.25, rate: 1.5 });
}
