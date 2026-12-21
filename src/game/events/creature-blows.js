// The 'eboom' event: a creature's skill landing after its warning on the ground. `event.sh` is its shape, `event.el`
// what it looks like.
import * as THREE from 'three';
import { game, groundPoint, isHere, shakeAtLeast } from './shared.js';

const BARRAGE_GAP = 70; // milliseconds between two blows of a barrage
const LINE_RADIUS = 1.2; // metres: how wide a blow along a line looks

export const creatureBlowEvents = { eboom: landSkill };

const BLOWS = {
  slam,
  kick,
  fire,
  frost,
  nova: frost,
  poison,
  storm,
  grasp,
  arrows: volley,
  bite,
};

function landSkill(event, entity) {
  // (a creature that is already gone still lands its blow)
  if (entity && !isHere(entity)) return;
  if (event.at) {
    landBarrage(event);
    return;
  }
  const blow = { event, entity, ...blowShape(event) };
  BLOWS[event.el]?.(blow);
  shakeIfClose(blow);
}

function landBarrage(event) {
  event.at.forEach(([x, z], index) => {
    const single = { ...event, at: null, sh: 'circle', x, z, quiet: index > 0 };
    setTimeout(() => landSkill(single, game.ents.get(event.id)), index * BARRAGE_GAP);
  });
}

// `place` is the middle of the blow and `radius` how wide it looks there; `reach` is the skill's own radius
function blowShape(event) {
  const reach = event.r || 1.6;
  const length = event.len || reach;
  if (event.sh === 'cone') return { reach, place: pointAhead(event, reach * 0.55), radius: reach * 0.55 };
  if (event.sh === 'line' || event.sh === 'lunge') {
    return { reach, place: pointAhead(event, length * 0.5), radius: LINE_RADIUS };
  }
  return { reach, place: groundPoint(event), radius: reach };
}

function pointAhead({ x, z, a: angle }, distance) {
  return new THREE.Vector3(x + Math.sin(angle) * distance, 0, z + Math.cos(angle) * distance);
}

function shakeIfClose({ event, place, radius }) {
  const me = game.me;
  if (!me || !isHere(me) || Math.hypot(me.x - place.x, me.z - place.z) >= radius + 1) return;
  shakeAtLeast(event.el === 'slam' || event.el === 'storm' ? 0.3 : 0.15);
}

function slam({ place, radius }) {
  game.fx.shock(place, radius, 0xb08a5a);
  game.fx.dustBurst(place, radius * 0.8);
  game.snd.play('thump', place, { far: 40 });
}

function kick({ place }) {
  game.fx.dustBurst(place, 1);
  game.snd.play('thump', place, { gain: 0.6, rate: 1.3 });
}

function fire({ event, place, radius, reach }) {
  if (event.sh === 'cone') game.fx.fire.run(groundPoint(event), pointAhead(event, reach), 18);
  else game.fx.fire.burst(place, Math.min(radius, 2.5));
  game.snd.play('fire', place, { gain: 0.7 });
}

function frost({ event, place, radius }) {
  const isNova = event.el === 'nova';
  game.fx.shock(place, radius, 0xa8dcff);
  game.fx.iceSpikes(place, radius * 0.75, isNova ? 16 : 9);
  game.snd.play('freeze', place, { far: 40 });
  if (isNova) game.snd.play('shatter', place, { gain: 0.7 });
}

function poison({ event, place, reach }) {
  if (event.sh === 'pool') game.fx.pool(event.x, event.z, reach, event.t || 4, 0x6f8a22);
  else game.fx.aura(place, 0xa6b04a);
  game.snd.play('poison', place, { gain: 0.6 });
}

function storm({ event, place, radius }) {
  game.fx.light.glow(event.x, event.z, radius, 0.35);
  game.fx.shock(place, radius, 0xb8c8ff);
  game.snd.play('thunder', place, { gain: 0.6, rate: 1.3 });
}

function grasp({ place, radius }) {
  game.fx.shock(place, radius, 0x5a4a6a);
  game.fx.dustBurst(place, radius * 0.6);
  game.snd.play('rubble', place, { gain: 0.6 });
}

// a Bone Archer's volley: plain arrows coming down
function volley({ event, place, reach }) {
  for (let count = 0; count < 6; count++) {
    const angle = Math.random() * 6.28;
    const distance = Math.sqrt(Math.random()) * reach;
    const end = new THREE.Vector3(event.x + Math.cos(angle) * distance, 0.05, event.z + Math.sin(angle) * distance);
    const start = end.clone().add(new THREE.Vector3(Math.random() * 2 - 1, 9, Math.random() * 2 - 1));
    game.fx.arrow(start, end, false, 0xd8c8a8, null);
  }
  game.fx.dustBurst(place, reach * 0.6);
  if (!event.quiet) game.snd.play('arrow', place, { gain: 0.6 });
}

function bite({ entity }) {
  if (!entity) return;
  game.fx.slash(game.headPos(entity, 0.6), entity.rot, 1.6, 0xd8c8a8);
  game.snd.play('growl', entity, { gain: 0.7 });
}
