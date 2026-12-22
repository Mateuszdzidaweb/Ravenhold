// The embers rising round someone in Legendary armour (emb), and those off a Legendary bow (bemb). They come from the
// shared particle pool: each is an entry in its list of emitters.
import * as THREE from 'three';

const ARMOUR_RATE = 2.5; // embers a second
const BOW_RATE = 3;
const BOW_SPREAD = 0.15; // metres
const ARMOUR_HEIGHT = 0.5; // metres

let game; // src/main.js's shared state

export function initEmbers(sharedState) {
  game = sharedState;
}

export function updateEmbers(view) {
  const isHere = view.d.hp > 0 && view.zone === game.myZone;
  if (isHere && view.c.legendary) showArmourEmbers(view);
  else stop(view, 'emb');
  if (isHere && view.c.bowFx) showBowEmbers(view);
  else stop(view, 'bemb');
}

export function stopEmbers(view) {
  stop(view, 'emb');
  stop(view, 'bemb');
}

function showArmourEmbers(view) {
  view.emb ||= start({ type: 'ember', pos: new THREE.Vector3(), rate: ARMOUR_RATE });
  view.emb.zone = game.myZone;
  view.emb.pos.set(view.x, ARMOUR_HEIGHT, view.z);
}

function showBowEmbers(view) {
  view.bemb ||= start({ type: 'ember', pos: view.c.bowPos, rate: BOW_RATE, r: BOW_SPREAD });
  view.bemb.zone = game.myZone;
  view.bemb.col = view.c.bowFx;
}

function start(emitter) {
  game.emitters.push(emitter);
  return emitter;
}

function stop(view, name) {
  if (!view[name]) return;
  game.emitters.splice(game.emitters.indexOf(view[name]), 1);
  view[name] = null;
}
