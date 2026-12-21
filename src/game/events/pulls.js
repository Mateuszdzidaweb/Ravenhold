// Cold that drags enemies in: a Vortex gem's Frost Nova and a Snare gem's Frost Trap. Also the Black Widow's threads,
// which share the 'snare' event.
import * as THREE from 'three';
import { widowThreads } from '../../render/poison-path.js';
import { game, groundPoint, isHere } from './shared.js';

const FROST_COLOR = 0xa8dcff;
const RUSH_BACK_DELAY = 420; // milliseconds

export const pullEvents = { vortex, snare };

// the shape of a pull: `streaks` and `motes` as [least distance, spread], in parts of the radius
const VORTEX = {
  ringTime: 0.45,
  streakCount: 20,
  streakGap: 14, // milliseconds
  streaks: [0.8, 0.3],
  streakHeight: 1.2,
  moteCount: 40,
  motes: [0.7, 0.4],
  moteHeight: 1.6,
  moteTarget: 0.7,
  moteTime: 0.45,
};

// a ring closing in over the ground, streaks of frost rushing in from all round, motes drawn in with them, and the cold
// rushing back out as a wave
function vortex(event, entity, isMine) {
  if (!isHere(entity)) return;
  const place = groundPoint(entity);
  const center = game.headPos(entity, 0.7).clone();
  pullIn({ place, center, radius: event.r, shape: VORTEX, canDraw: () => isHere(entity) });
  setTimeout(() => {
    if (isHere(entity) && game.DARK) game.fx.frost.wave(place, event.r * 0.8);
  }, RUSH_BACK_DELAY);
  game.snd.play('gale', entity, { gain: 0.8, rate: 1.4 });
  game.snd.play('icecrack', entity, { gain: 0.4, rate: 0.9 });
  if (isMine) game.shake = Math.max(game.shake, 0.2);
}

const SNARE_TRAP = {
  ringTime: 0.4,
  streakCount: 16,
  streakGap: 12,
  streaks: [0.75, 0.3],
  streakHeight: 1,
  moteCount: 30,
  motes: [0.6, 0.4],
  moteHeight: 1.2,
  moteTarget: 0.5,
  moteTime: 0.3,
};

// a Snare gem's Frost Trap dragging the pack onto it, with a cold flash
function springSnare(event) {
  if (event.zn !== game.myZone) return;
  const place = groundPoint(event);
  const center = new THREE.Vector3(event.x, 0.6, event.z);
  pullIn({ place, center, radius: event.r, shape: SNARE_TRAP, canDraw: () => event.zn === game.myZone });
  if (game.DARK) game.fx.frost.flash(center, 18);
  game.snd.play('gale', place, { gain: 0.7, rate: 1.5 });
  game.snd.play('icecrack', place, { gain: 0.4, rate: 1.1 });
}

function pullIn({ place, center, radius, shape, canDraw }) {
  game.fx.inRing(place, radius, FROST_COLOR, shape.ringTime);
  for (let index = 0; index < shape.streakCount; index++) {
    const [least, spread] = shape.streaks;
    const angle = index * 0.95 + Math.random() * 0.3;
    const distance = radius * (least + Math.random() * spread);
    const height = 0.3 + Math.random() * shape.streakHeight;
    const start = new THREE.Vector3(
      place.x + Math.sin(angle) * distance,
      height,
      place.z + Math.cos(angle) * distance,
    );
    setTimeout(() => {
      if (canDraw()) game.fx.streak(start, center, FROST_COLOR, false);
    }, index * shape.streakGap);
  }
  for (let count = 0; count < shape.moteCount; count++) {
    pullMote(place, radius, shape);
  }
}

function pullMote(place, radius, { motes: [least, spread], moteHeight, moteTarget, moteTime }) {
  const angle = Math.random() * 6.28;
  const distance = radius * (least + Math.random() * spread);
  const height = 0.1 + Math.random() * moteHeight;
  game.fx.norm.spawn(
    place.x + Math.sin(angle) * distance,
    height,
    place.z + Math.cos(angle) * distance,
    (-Math.sin(angle) * distance) / moteTime,
    (moteTarget - height) / moteTime,
    (-Math.cos(angle) * distance) / moteTime,
    moteTime,
    0.1,
    0.03,
    [0.88, 0.94, 0.98, 0.9],
    [0.8, 0.9, 1, 0],
  );
}

// Two events share this name: a Snare gem's trap comes with its zone (`zn`), the Black Widow's threads with an enemy.
function snare(event, entity) {
  if (event.zn) springSnare(event);
  else bindInThreads(event, entity);
}

function bindInThreads(event, entity) {
  if (!game.DARK || !isHere(entity)) return;
  widowThreads(game.fx, entity, event.rank, event.t);
  game.snd.play('poison', entity, { rate: 0.82, gain: 0.75 });
}
