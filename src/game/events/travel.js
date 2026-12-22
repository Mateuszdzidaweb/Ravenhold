// Going from place to place: town portals, waystones, dungeon doors, and waking up after a death.
import { wayById } from '../../../shared/waystones.js';
import { beginTownCast } from '../../render/travel-marks.js';
import { game, isHere } from './shared.js';
import { getDungeon, placeName } from '../places/where.js';
import { dungeonRun } from '../places/dungeon-run.js';
import { endPortalCast, startPortalCast } from '../town-portals.js';

const PORTAL_FADE = 280; // milliseconds the screen stays black
const RESPAWN_FADE = 300;
const CLASSIC_DOOR_SCREEN = 900; // milliseconds a loading screen stays in the Classic theme
const CLASSIC_DEATH_SCREEN = 1800;

export const travelEvents = {
  tpcast: castTownPortal,
  tpcancel: cancelTownPortal,
  waylit: lightWaystone,
  portal: arrive,
  respawn,
};

function castTownPortal(event, entity, isMine) {
  if (isHere(entity)) {
    beginTownCast(entity.c, game.fx, event.t);
    game.snd.play('magic', entity, { rate: 0.6, gain: 0.8 });
  }
  if (!isMine) return;
  startPortalCast(event.t);
  game.notice('Opening a portal to town…');
}

function cancelTownPortal(event, entity, isMine) {
  if (entity) entity.c.townCast = null;
  if (!isMine) return;
  endPortalCast();
  game.notice(event.why === 'hit' ? 'The portal spell was broken' : 'Town portal cancelled');
}

// (shared/waystones.js)
function lightWaystone(event, entity, isMine) {
  if (!isMine) return;
  const name = wayById(event.w)?.name || '';
  const use = 'Click any lit waystone to travel here, and you will wake here if you fall nearby.';
  game.notice(`Waystone lit: ${name}`);
  game.log(`You light the waystone at ${game.esc(name)}. ${use}`, 'sys');
  game.snd.ui('magic', { rate: 1.2, gain: 0.8 });
}

function arrive(event, entity, isMine) {
  if (entity) {
    entity.c.townCast = null;
    game.fx.portal(game.headPos(entity, 0));
  }
  if (!isMine) return;
  game.snd.ui('magic', { rate: 0.7, gain: 0.9 });
  if (event.via === 'way') arriveByWaystone(event);
  else if (event.via) arriveByTownPortal(event);
  else if (getDungeon(event.zone) || getDungeon(game.myZone)) passDungeonDoor(event);
  fadeFromBlack(PORTAL_FADE);
}

function arriveByWaystone(event) {
  const title = wayById(event.w)?.name || 'the waystone';
  endPortalCast();
  game.log(`You travel to ${game.esc(title)}.`, 'sys');
  if (!game.DARK) return;
  game.loadScreen.show('way', { title });
  game.loadScreen.hide();
}

// a town portal has its own loading screen, gone again once you are there
function arriveByTownPortal(event) {
  endPortalCast();
  const isGoingBack = event.via === 'tpback';
  const dungeon = getDungeon(isGoingBack ? event.zone : game.myZone);
  game.loadScreen.show(isGoingBack ? 'tpback' : 'tptown', {
    title: isGoingBack ? portalOrigin(dungeon) : 'Ravenhold',
    cave: !!dungeon,
    dg: dungeon,
  });
  if (event.zone === game.myZone) game.loadScreen.hide();
}

// the name of the place the portal was opened in
function portalOrigin(dungeon) {
  return dungeon ? dungeon.name : placeName(game.lastTpFar?.[3], game.lastTpFar?.[4]);
}

function passDungeonDoor(event) {
  const destination = getDungeon(event.zone);
  game.loadScreen.show(doorScreen(destination), { dg: destination || getDungeon(game.myZone) });
  if (event.zone === game.myZone) hideLoadScreen(CLASSIC_DOOR_SCREEN);
}

function doorScreen(destination) {
  if (destination) return 'enter';
  return dungeonRun.phase === 'done' ? 'cleared' : 'leave';
}

function hideLoadScreen(classicDelay) {
  if (game.DARK) game.loadScreen.hide();
  else setTimeout(() => game.loadScreen.hide(), classicDelay);
}

function fadeFromBlack(duration) {
  game.$('fade').style.opacity = 1;
  setTimeout(() => {
    game.$('fade').style.opacity = 0;
  }, duration);
}

function respawn(event, entity, isMine) {
  if (!isMine) return;
  const dungeon = getDungeon(game.myZone);
  const isAtCheckpoint = event.cp;
  if (isAtCheckpoint) {
    game.loadScreen.show('death', { dg: dungeon, cp: true });
    hideLoadScreen(CLASSIC_DEATH_SCREEN);
    game.log('You wake at the Ice Gate. Everything you have done here stays done.', 'sys');
    return;
  }
  if (dungeon) {
    game.loadScreen.show('death', { dg: dungeon });
    game.log(`You wake outside ${dungeon.name}. Going back in starts it afresh.`, 'sys');
  } else if (event.way) {
    game.log(`You wake at the waystone at ${game.esc(wayById(event.way)?.name || '')}.`, 'sys');
  }
  fadeFromBlack(RESPAWN_FADE);
}
