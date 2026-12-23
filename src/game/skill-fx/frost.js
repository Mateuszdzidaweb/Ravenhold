// The archer's Frost path in Dark fantasy (src/render/frost.js, src/render/frost-mastery.js). Blizzard is in
// blizzard.js.
import { frostAccent, lightTrapBranches, weaveWard } from '../../render/frost-mastery.js';
import { game, isHere } from '../events/shared.js';
import { bringArrowBack, CHEST, drawBow, RELEASE, shootPhantom } from './arrows.js';
import { castBlizzard } from './blizzard.js';
import { alongBowstring } from './bowstring.js';
import { directionTo, drawLater, kickOwn, particleKit, shakeOwn } from './shared.js';
import { streamBarrage } from './volleys.js';

const BARRAGE_DRAW = 0.7; // seconds the string is held
const TRAP_LEAVES = 300; // milliseconds
const TRAP_FLIGHT = 420;
const WARD_RISES = 330;
const NOVA_CONTACT = 320;
const NOVA_SHATTERS = 520; // after the contact

export const frostSkills = {
  iceshot: iceShot,
  barrage: hailBarrage,
  trap: frostTrap,
  blizzard: castBlizzard,
  ward: frostWard,
  nova: frostNova,
};

// Cold gathers along the string and in the arrow; it bursts into crystals on the enemy, splinters flying on behind.
function iceShot(cast) {
  const { event, caster, target } = cast;
  drawBow(caster, 'power');
  if (!target) return;
  const { frost } = game.fx;
  const end = game.headPos(target, CHEST);
  const shatter = shatterIceShot(cast);
  frost.charge(game.handPos(caster), RELEASE / 1000);
  frostTheString(cast, RELEASE / 1000);
  drawLater(caster, RELEASE, () => {
    frost.shot(game.handPos(caster), end, shatter, { accent: frostAccent(event) });
  });
  shootPhantom(cast, () => end);
  bringArrowBack(cast, end);
}

// Returns what happens where the arrow lands: the place and the aim are the ones at the cast.
export function shatterIceShot({ event, caster, skill, target }) {
  const place = game.headPos(target, CHEST);
  const aim = event.aim ?? Math.atan2(place.x - caster.x, place.z - caster.z);
  return () => {
    if (!isHere(caster)) return;
    if (game.DARK) {
      game.fx.frost.iceShotImpact(place, aim, skill, event.area ?? 1);
      game.snd.play('shatter', target, { gain: 0.75 });
    } else {
      game.fx.shards(game.handPos(caster), place, skill.reach, skill.cone);
    }
  };
}

// `haste`: how many times faster than the draw the frost spreads
function frostTheString({ caster, target }, seconds, haste = 1) {
  const { frost } = game.fx;
  const aim = directionTo(caster, target);
  const step = alongBowstring(caster, ({ top, pull, bottom }, progress) => {
    frost.frostString(top, pull, bottom, Math.min(1, progress * haste), aim);
  });
  frost._run(null, seconds, step);
}

// Each hailstone cracks on its enemy; the last one bursts into crystals and freezes.
function hailBarrage(cast) {
  const { event, caster, target } = cast;
  if (!target) return;
  const { frost } = game.fx;
  frost.charge(game.handPos(caster), 0.15);
  drawBow(caster, 'barrage');
  frostTheString(cast, BARRAGE_DRAW, 3);
  streamBarrage(cast, ({ from, end, enemy, index, isLast }) => {
    const land = () => {
      if (!isHere(caster)) return;
      if (isLast) finishBarrage(cast, enemy, end);
      else game.snd.play('shatter', enemy, { gain: 0.3, rate: 1.3 + index * 0.055 });
    };
    frost.shot(from, end, land, { hailIndex: index, finisher: isLast, accent: frostAccent(event) });
  });
}

function finishBarrage({ skill }, enemy, place) {
  const { frost } = game.fx;
  frost.burst(place, 8, 0.9);
  frost.wave(place, skill.splash.r, 0.27);
  frost.decal(place, skill.splash.r, 2.5);
  game.snd.play('freeze', enemy, { gain: 0.6, rate: 1.2 });
}

// He crouches and throws the iron ring along the ground.
function frostTrap(cast) {
  const { caster, spot } = cast;
  drawBow(caster, 'trap');
  game.snd.play('icecast', caster, { gain: 0.5, rate: 1.2 });
  drawLater(caster, TRAP_LEAVES, () => {
    game.fx.frost.throwTrap(game.handPos(caster), spot.clone().setY(0.05), TRAP_FLIGHT / 1000);
    drawLater(caster, TRAP_FLIGHT, () => landTrap(cast));
  });
}

function landTrap(cast) {
  const { event, spot } = cast;
  lightTrapBranches(game.fx.frost, frostAccent(event), spot);
  game.snd.play('thunk', spot, { gain: 0.7 });
  game.snd.play('icecrack', spot, { gain: 0.5, rate: 1.4 });
  particleKit().blast(spot, 1.6, 'trap', 0.2);
  particleKit().elementHit(spot.clone().setY(0.2), null, 'frost', false);
  kickOwn(cast, 0.15);
}

function frostWard(cast) {
  const { event, caster } = cast;
  const { frost } = game.fx;
  if (!caster.c.skill?.('ward')) drawBow(caster, 'focus');
  game.snd.play('icecast', caster, { gain: 0.7 });
  frost.charge(game.headPos(caster, 1.1), 0.35);
  drawLater(caster, WARD_RISES, () => {
    frost.wardRise(caster.c.root.position);
    weaveWard(frost, frostAccent(event), caster.c.root.position);
    particleKit().rally(game.headPos(caster, 0), 'ward');
    game.snd.play('freeze', caster, { gain: 0.55, rate: 1.1 });
    kickOwn(cast, 0.2);
  });
}

// His fist hits the ground: a dome of ice swells out and shatters, with a wave, two rings of crystals and rime.
function frostNova(cast) {
  const { caster, skill } = cast;
  if (!caster.c.skill?.('nova')) drawBow(caster, 'focus');
  game.snd.play('icecast', caster, { gain: 0.6, rate: 0.9 });
  drawLater(caster, NOVA_CONTACT, () => {
    const { frost } = game.fx;
    const place = game.headPos(caster, 0);
    frost.dome(place, skill.radius, 0.6);
    frost.wave(place, skill.radius);
    frost.spikes(place, skill.radius * 0.9, 13, 2);
    frost.decal(place, skill.radius, 3.5);
    game.fx.statusBurst(game.headPos(caster, 0.8), 'frz');
    particleKit().blast(place, skill.radius, 'nova');
    game.snd.play('freeze', caster, { gain: 1 });
    game.snd.play('thump', caster, { gain: 0.6 });
    drawLater(caster, NOVA_SHATTERS, () => game.snd.play('shatter', caster, { gain: 0.9, rate: 0.9 }));
    shakeOwn(cast, 0.4);
    kickOwn(cast, 0.6);
  });
}
