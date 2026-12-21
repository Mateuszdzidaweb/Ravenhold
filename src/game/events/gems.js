// Gems that change what a skill does (shared/gems.js): Tether, Blast, Fuse going off, and Beacon.
import * as THREE from 'three';
import { FUSES_RUSH_IN, setOffFuses } from './fuses.js';
import { ELEMENT_COLORS, elementColor, game, groundPoint, isHere, shakeAtLeast, skillName } from './shared.js';
import { ACTIVE } from '../../../shared/skills.js';
import { crystalPoint } from './zones.js';

const CRACKLE_TIME = 0.45; // seconds a tether's line keeps crackling
const BLESSING_DELAY = 180; // milliseconds until a Beacon's streak reaches an ally

export const gemEvents = { tether, blast, beacon };

// a Tether gem's Storm Rods: a line of lightning from crystal to crystal
function tether(event) {
  if (event.zn !== game.myZone) return;
  const from = crystalPoint(event.x, event.z);
  const to = crystalPoint(event.x2, event.z2);
  const middle = { x: (event.x + event.x2) / 2, z: (event.z + event.z2) / 2 };
  if (game.DARK) drawTether(from, to, middle);
  else game.fx.arc(from, to);
  game.snd.play('zap', middle, { gain: 0.4, rate: 0.8 + Math.random() * 0.2 });
}

function drawTether(from, to, middle) {
  const light = game.fx.light;
  light.beam(from, to);
  light.glow(middle.x, middle.z, 2.2, 0.25, 0.6);
  // between the pulses, a thin bolt redrawn every other frame
  let frame = 0;
  light._run(CRACKLE_TIME, () => {
    const isEvenFrame = frame % 2 === 0;
    frame++;
    if (isEvenFrame) light.bolt(from, to, { w: 0.03, life: 0.05, br: 0, rough: 0.25 });
  });
  for (let count = 0; count < 6; count++) {
    spawnSpark(from, to);
  }
}

function spawnSpark(from, to) {
  const along = Math.random();
  game.fx.add.spawn(
    from.x + (to.x - from.x) * along,
    from.y + (to.y - from.y) * along,
    from.z + (to.z - from.z) * along,
    (Math.random() - 0.5) * 1.5,
    Math.random() * 1.2,
    (Math.random() - 0.5) * 1.5,
    0.2 + Math.random() * 0.2,
    0.08,
    0.02,
    [0.9, 0.94, 1, 1],
    [0.5, 0.6, 1, 0],
    5,
  );
}

const BLASTS = { fire: blastFire, frost: blastFrost, lightning: blastLightning, poison: blastPoison };

// a Blast gem: the hit bursts in the skill's element. `event.n`: a Fuse gem's fuses going off, how many
function blast(event, entity, isMine) {
  if (!isHere(entity)) return;
  const place = groundPoint(event);
  const radius = event.r || 2.5;
  if (event.n) blowFuses({ event, entity, isMine, place, radius });
  const drawBlast = BLASTS[event.el] ?? blastPlain;
  drawBlast(place, radius);
  if (isMine) shakeAtLeast(0.1);
}

// the embers rush in, then a ring out, with more sparks the more fuses there were
function blowFuses({ event, entity, isMine, place, radius }) {
  const hadFuses = event.tid && setOffFuses(event.tid);
  const color = elementColor(event.el);
  const count = event.n;
  const burst = () => {
    if (!isHere(entity)) return;
    game.fx.shock(place, radius * (0.7 + 0.12 * count), color);
    const ringSize = 0.5 + 0.15 * count;
    game.fx.pierceRing(place.clone().setY(1.05), new THREE.Vector3(0, 1, 0), color, ringSize, 0.35);
    game.fx.sparks(place.clone().setY(1), 6 + 4 * count);
    game.snd.play('thump', place, { gain: 0.3 + 0.08 * count, rate: 1.1 });
    if (isMine) shakeAtLeast(0.08 + 0.04 * count);
  };
  setTimeout(burst, hadFuses ? FUSES_RUSH_IN : 0);
}

function blastFire(place, radius) {
  if (game.DARK) game.fx.fire.burst(place, radius * 0.8);
  else game.fx.boom(place, 0xff7a2a);
  game.snd.play('fire', place, { gain: 0.5, rate: 1.3 });
}

function blastFrost(place, radius) {
  if (game.DARK) {
    game.fx.frost.burst(place.clone().setY(0.8), 8, 0.8);
    game.fx.frost.decal(place, radius * 0.7, 2);
  } else {
    game.fx.iceSpikes(place, radius * 0.8, 8);
  }
  game.fx.shock(place, radius, 0xc8dce6);
  game.snd.play('icecrack', place, { gain: 0.5, rate: 1.3 });
}

function blastLightning(place, radius) {
  if (game.DARK) {
    game.fx.light.hit(place.clone().setY(0.9), true);
    game.fx.light.glow(place.x, place.z, radius, 0.3);
  }
  game.fx.shock(place, radius, 0xb8c8ff);
  game.snd.play('zap', place, { gain: 0.5, rate: 0.8 });
}

function blastPoison(place, radius) {
  game.fx.boom(place, 0xc8a040);
  game.fx.shock(place, radius, 0xa6b04a);
  game.snd.play('poison', place, { gain: 0.5 });
}

function blastPlain(place, radius) {
  game.fx.boom(place, 0xffd060);
  game.fx.shock(place, radius, 0xffd060);
  game.snd.play('thump', place, { gain: 0.4 });
}

// A Beacon gem: the buff reaches the allies round the archer. A pillar of light in the skill's colour with a ring
// sweeping out, a streak to each ally and a smaller pillar at theirs. `event.rally`: a War Cry (shared/sim/party.js)
function beacon(event, entity) {
  if (!isHere(entity)) return;
  const color = ELEMENT_COLORS[ACTIVE[event.s]?.el] || 0xffe08a;
  const allyIds = event.to || [];
  game.fx.pillar(game.headPos(entity, 0).clone(), color, 5, 1.5, 1.2);
  game.fx.shock(game.headPos(entity, 0), event.rally ? 5 : event.r || 8, color);
  for (const id of allyIds) {
    const ally = game.ents.get(id);
    if (ally) blessAlly(entity, ally, color);
  }
  game.snd.play('magic', entity, { gain: 0.5, rate: 1.2 });
  if (allyIds.includes(game.myId)) game.notice(beaconNotice(event, entity));
}

function blessAlly(entity, ally, color) {
  game.fx.streak(game.headPos(entity, 1.2).clone(), game.headPos(ally, 1.2).clone(), color, false);
  setTimeout(() => {
    if (!isHere(ally)) return;
    game.fx.pillar(game.headPos(ally, 0).clone(), color, 3, 1, 0.9);
    game.fx.aura(game.headPos(ally, 0), color);
  }, BLESSING_DELAY);
}

function beaconNotice(event, entity) {
  const giver = game.esc(entity.d.n);
  if (event.rally) return `${giver}'s ${skillName(event.s, 'shout')} rallies you`;
  return `${skillName(event.s, 'A buff')} from ${giver}`;
}
