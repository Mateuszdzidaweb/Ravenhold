// Town portals: a way to town from anywhere and back again (T, or the button on the bar). The server opens them; this
// keeps where the open ones are. src/render/town-portal.js draws them.
import { camera } from './picture/camera.js';
import { isInTown } from './places/where.js';

const CLICK_COLOR = 0x6ab0ff;
const CAST_TIME = 2.5; // seconds: what the button on the bar shows

let game; // src/main.js's shared state
// As the server sends them, one for each end: [owner's id, their name, zone, x, z, 1 if the end in town].
let openEnds = [];
let yourTownEnd;
let hasOpenPortal = false;
let lastFarEnd = null; // where your latest portal was cast
let castTimeLeft = 0; // seconds

export function initTownPortals(sharedState) {
  game = sharedState;
}

export function getOpenPortals() {
  return openEnds;
}

export function getLastFarEnd() {
  return lastFarEnd;
}

export function startPortalCast(seconds) {
  castTimeLeft = seconds;
}

export function endPortalCast() {
  castTimeLeft = 0;
}

// Every frame: the portals' swirl, and the button on the bar.
export function tickTownPortals(dt) {
  game.townPortals.update(camera);
  castTimeLeft = Math.max(0, castTimeLeft - dt);
  game.ui.setTownPortal({ casting: castTimeLeft > 0 ? CAST_TIME : 0, ret: hasOpenPortal && isInTown() });
}

// `wayOut`: [x, z] of the golden portal a dungeon's dead boss leaves, if there is one.
export function updateTownPortals(ends, wayOut) {
  openEnds = ends;
  const drawn = wayOut ? [...ends, [game.myId, 'The way out', game.myZone, ...wayOut.slice(0, 2), 0, 1]] : ends;
  game.townPortals.sync(drawn, game.myZone, game.myId);

  const yours = ends.filter(([ownerId]) => ownerId === game.myId);
  hasOpenPortal = yours.length > 0;
  yourTownEnd = yours.find(end => end[5]);
  lastFarEnd = yours.find(end => !end[5]) || lastFarEnd;
}

// Opens a portal, or takes you back through yours.
export function useTownPortalKey() {
  const { net, me } = game;
  if (!net || !me || me.hp <= 0) return;
  if (!isInTown()) {
    net.send({ t: 'townportal' });
    return;
  }
  if (!hasOpenPortal || game.myZone !== 'town') {
    game.notice('You are already in town');
    return;
  }
  net.send({ t: 'portal', id: 'tp-back' });
  const [, , , x, z] = yourTownEnd;
  game.fx.clickAt(x, z, CLICK_COLOR);
}
