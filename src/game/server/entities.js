// The players and creatures round you: shown when the server first tells of them, moved with each update, and taken
// away when it stops. The main loop eases them from where they are drawn (x, z) to where they should be (tx, tz).
import { log } from '../../ui/chat.js';
import { loadFirstGear } from '../entry/first-view.js';

// Another player's look and gear come only when they change; these are kept from before.
const KEPT_PLAYER_DETAILS = [
  'k', 'n', 'lk', 'cls', 'wp', 'sh', 'wq', 'wl', 'sq', 'ar', 'pvp', 'zn', 'mhp', 'lv', 'bf', 'dt',
];
const JUMP_DISTANCE = 6; // metres in one update: moved there at once, not walked
// ms. A far player is only a dot on the map and comes 4 times a second, so they are kept in between.
const FAR_PLAYER_KEPT_FOR = 1500;
const TWO_HANDERS = ['sword2', 'hammer'];

let game; // src/main.js's shared state
// The players already there when you arrive aren't announced one by one.
let hasSeenYourself = false;

export function initEntities(sharedState) {
  game = sharedState;
}

export function updateEntities(sentEntities) {
  const now = performance.now();
  const seen = new Set();
  for (const sent of sentEntities) {
    const known = game.ents.get(sent.id);
    const details = withKnownDetails(sent, known);
    if (!details) continue;
    seen.add(details.id);
    const view = known || addView(details);
    view.seenAt = now;
    moveView(view, details);
    updateFigure(view, details, now);
    if (details.id === game.myId) loadFirstGear(view);
  }
  removeUnseen(seen, now);
  game.me = game.ents.get(game.myId)?.d || null;
  if (game.me) hasSeenYourself = true;
}

export function removeEveryoneElse() {
  hasSeenYourself = false;
  for (const [id, view] of game.ents) {
    if (id !== game.myId) removeEntity(id, view);
  }
}

// To save traffic the server leaves out what we already know. Null: someone we were never told about.
function withKnownDetails(sent, view) {
  if (sent.k != null) return sent;
  if (!view) return null;
  const known = view.d;
  if (known.k !== 'player') {
    sent.k = known.k;
    sent.n = known.n;
    sent.zn = known.zn;
    return sent;
  }
  if (sent.f) {
    const { x, z, zn, hp } = sent;
    return { ...known, x, z, zn, hp, f: 1, st: 'idle', tg: null };
  }
  const kept = Object.fromEntries(KEPT_PLAYER_DETAILS.map(name => [name, known[name]]));
  return { ...kept, ...sent };
}

function addView(details) {
  const view = game.makeView(details);
  game.ents.set(details.id, view);
  const isOtherPlayer = details.k === 'player' && game.myId && details.id !== game.myId;
  if (isOtherPlayer && hasSeenYourself) log(`${game.esc(details.n)} has arrived in Ravenhold.`, 'sys');
  return view;
}

function moveView(view, details) {
  const { x, z, r: rotation, zn: zone } = details;
  const hasJumped = view.zone !== zone || Math.hypot(x - view.x, z - view.z) > JUMP_DISTANCE;
  view.d = details;
  view.tx = x;
  view.tz = z;
  view.trot = rotation;
  view.zone = zone;
  if (!hasJumped) return;
  view.x = x;
  view.z = z;
  view.rot = rotation;
}

function updateFigure(view, details, now) {
  const figure = view.c;
  const isAlive = details.hp > 0;
  figure.setDead(!isAlive);
  const isCreature = details.k !== 'player' && details.k !== 'escort';
  if (game.DARK && isCreature) view.deathAt = isAlive ? null : view.deathAt ?? now;
  if (details.k === 'player' && figure.setGear) dressPlayer(figure, details);
}

function dressPlayer(figure, { wp, sh, wq, sq, wl, ar, glints }) {
  figure.setGear(wp, sh, wq, sq, wl);
  figure.setArmour?.(ar);
  figure.setGlints?.(glints);
  figure.setStyle?.(TWO_HANDERS.includes(wp) ? 'melee2' : 'melee1');
}

function removeUnseen(seen, now) {
  for (const [id, view] of game.ents) {
    const isKeptDot = view.d.f && now - (view.seenAt || 0) < FAR_PLAYER_KEPT_FOR;
    if (seen.has(id) || isKeptDot) continue;
    if (view.d.k === 'player') log(`${game.esc(view.d.n)} has left.`, 'sys');
    removeEntity(id, view);
  }
}

function removeEntity(id, view) {
  stopEmitter(view, 'emb');
  stopEmitter(view, 'bemb');
  game.removeView(view);
  game.ents.delete(id);
}

// The sparks that follow a burning creature.
function stopEmitter(view, name) {
  if (!view[name]) return;
  game.emitters.splice(game.emitters.indexOf(view[name]), 1);
  view[name] = null;
}
