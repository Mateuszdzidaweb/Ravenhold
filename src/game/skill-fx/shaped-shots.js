// The Shape gems (shared/gems.js) on a skill that shoots one arrow: Pierce, Rain and Salvo, each drawn in the skill's
// element.
import { RAIN, SALVO } from '../../../shared/gems.js';
import { elementColor, game } from '../events/shared.js';
import {
  bringArrowBack,
  CHEST,
  drawBow,
  flightTime,
  hasLitTail,
  PAST_TARGET,
  RELEASE,
  shootAtSky,
} from './arrows.js';
import { directionTo, drawLater, shakeOwn } from './shared.js';

const LINE_WIDTH = 0.9; // metres either side of a piercing arrow
const PIERCE_TWIN_DELAY = 70; // milliseconds
const RETURN_PAUSE = 60;
const RAIN_SOUNDS = { frost: 'icecrack', fire: 'fire', poison: 'poison' };

const SHAPES = { pierce: shootLance, rain: callRain, salvo: shootSalvo };

// `onFirstHit`: what the skill does where its first arrow lands, or null.
export function shootShaped(cast, onFirstHit) {
  SHAPES[cast.event.shape]?.(cast, onFirstHit);
}

// Pierce: a lance of light that flies on past the enemy, with a ring of its colour and the element's hit at each one on
// its way. A Multiply gem's twin follows it down the line as a phantom.
function shootLance(cast, onFirstHit) {
  const { event, caster, target } = cast;
  drawBow(caster, 'power');
  chargeInHand(cast);
  const aim = game.headPos(target, CHEST);
  drawLater(caster, RELEASE, () => {
    looseLance(cast, aim, false);
    if (onFirstHit) drawLater(caster, flightTime(game.handPos(caster), aim), onFirstHit);
    if (!event.twin) return;
    drawLater(caster, PIERCE_TWIN_DELAY, () => {
      game.fx.castFlash(game.handPos(caster), cast.skill.el);
      looseLance(cast, aim, true);
    });
  });
  shakeOwn(cast, 0.12);
}

function chargeInHand({ caster, skill }) {
  if (!game.DARK) return;
  const hand = game.handPos(caster);
  if (skill.el === 'lightning') game.fx.light.charge(hand, RELEASE / 1000);
  if (skill.el === 'fire') game.fx.fire.charge(hand, RELEASE / 1000, 20);
}

function looseLance(cast, aim, isPhantom) {
  const { event, caster, skill } = cast;
  const color = elementColor(skill.el);
  const from = game.handPos(caster);
  const direction = directionTo(from, aim);
  const end = aim.clone().addScaledVector(direction, event.len || PAST_TARGET);
  const flight = flightTime(from, end);
  game.fx.arrow(from, end, true, color, skill.el, { lance: true, ghost: isPhantom, tail: hasLitTail(cast) });
  if (!isPhantom) tearAir(skill, from, end);
  for (const { creature, share } of creaturesOnLine(from, end, LINE_WIDTH)) {
    drawLater(caster, share * flight, () => pierceCreature(creature, { direction, skill, isPhantom }));
  }
  if (!isPhantom) bringArrowBack(cast, end, flight + RETURN_PAUSE);
}

function tearAir(skill, from, end) {
  if (game.DARK && skill.el === 'fire') game.fx.fire.line(from, end, false);
  else game.fx.streak(from, end, elementColor(skill.el), false);
}

function pierceCreature(creature, { direction, skill, isPhantom }) {
  const place = game.headPos(creature, 1.1);
  game.fx.pierceRing(place, direction, elementColor(skill.el), 1);
  game.fx.impact(place, skill.el || null, false);
  if (!isPhantom) game.snd.play('hit', creature, { gain: 0.3, rate: 1.4 });
}

// The living creatures an arrow passes within `width` metres of, the nearest first, and how far along the line each is
// (`share`, 0 to 1).
function creaturesOnLine(from, to, width) {
  const lineX = to.x - from.x;
  const lineZ = to.z - from.z;
  const lengthSquared = lineX * lineX + lineZ * lineZ || 1;
  const found = [];
  for (const creature of game.ents.values()) {
    const { d: data, x, z, zone } = creature;
    if (!data || data.k === 'player' || data.hp <= 0 || zone !== game.myZone) continue;
    const share = ((x - from.x) * lineX + (z - from.z) * lineZ) / lengthSquared;
    if (share < 0.05 || share > 1) continue;
    const offX = from.x + lineX * share - x;
    const offZ = from.z + lineZ * share - z;
    if (offX * offX + offZ * offZ < width * width) found.push({ creature, share });
  }
  return found.sort((one, other) => one.share - other.share);
}

// Rain: one arrow at the sky, then waves of them falling on the spot.
function callRain(cast, onFirstHit) {
  const { caster, skill, target } = cast;
  const place = game.headPos(target, 0);
  drawBow(caster, 'rain');
  shootAtSky(cast);
  drawLater(caster, RELEASE + RAIN.delay * 1000, () => {
    game.fx.rain(place, RAIN.r, RAIN.waves, elementColor(skill.el), skill.el);
    game.snd.play(RAIN_SOUNDS[skill.el] || 'arrow', place, { gain: 0.6 });
    onFirstHit?.();
  });
}

// Salvo: quick arrows off one held draw.
function shootSalvo(cast, onFirstHit) {
  const { caster, skill, target } = cast;
  const aim = game.headPos(target, CHEST);
  const look = hasLitTail(cast) ? { tail: true } : null;
  drawBow(caster, 'barrage');
  for (let index = 0; index < SALVO.n; index++) {
    const isFirst = index === 0;
    drawLater(caster, RELEASE + index * SALVO.gap * 1000, () => {
      const from = game.handPos(caster);
      game.fx.arrow(from, game.headPos(target, CHEST), isFirst, elementColor(skill.el), skill.el, look);
      if (!isFirst) game.snd.play('bow', caster, { gain: 0.5, rate: 1.1 });
      else if (onFirstHit) drawLater(caster, flightTime(from, aim), onFirstHit);
    });
  }
}
