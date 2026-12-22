// Ways to another place: the doors and dungeon mouths on the map, the way out after a boss, and a player's own town
// portal. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { baseZone } from '../dungeon.js';
import { cellCenter, nearestFree, toCell, walkable } from '../path.js';
import { PORTALS, ZONES } from '../world.js';
import { dist } from './maths.js';
import { homeZone } from './zones.js';

// The town portal: seconds to cast it and seconds it stays open, and how far from the town's middle its end stands.
const TP = { cast: 2.5, life: 900, ring: 3.2 };

const TOWN_WALL = 34.5; // metres from the middle

function isInTownWalls({ zone, x, z }) {
  if (zone === 'tavern' || zone === 'market' || baseZone(zone) === 'home') return true;
  return zone === 'town' && x < TOWN_WALL && Math.abs(z) < TOWN_WALL;
}

// Metres.
const PORTAL_REACH = 0.9;
const DOOR_REACH = 0.6;
const STEP_ASIDE = 0.8; // from the town end of their portal, as they come out of it

// You come in facing the room.
const INDOORS = new Set(['tavern', 'home', 'farm', 'market']);

export class PortalsPart {
  // The way they are walking to (`player.portal`), once they reach it. They forget it if they stop short.
  goThroughPortal(player, isMoving) {
    if (!player.portal) return;
    const way = findWay(this, player);
    if (way && dist(player, way) < way.reach) way.enter();
    else if (!way || !isMoving) player.portal = null;
  }

  // Through a door on the map.
  goThroughDoor(player, { to, tx, tz }) {
    const zone = to === 'home' ? homeZone(player) : to;
    Object.assign(player, { zone, x: tx, z: tz, path: [], portal: null, rot: INDOORS.has(to) ? Math.PI : 0 });
    this.events.push({ e: 'portal', id: player.id, zone });
    if (to === 'home') this.qEvent(player, 'home');
  }

  startTownPortal(player) {
    if (player.hp <= 0 || player.tpCast > 0) return;
    if (isInTownWalls(player)) {
      return this.events.push({ e: 'deny', id: player.id, msg: 'You are already in town' });
    }
    Object.assign(player, {
      tpCast: TP.cast,
      path: [],
      target: null,
      skill: null,
      skillPos: null,
      portal: null,
      pickup: null,
    });
    this.events.push({ e: 'tpcast', id: player.id, t: TP.cast });
  }

  cancelTownPortal(player, why) {
    player.tpCast = 0;
    this.events.push({ e: 'tpcancel', id: player.id, why });
  }

  // The cast is done: a portal where you stand, its other end on the town square, and you step through
  openTownPortal(player) {
    // one portal at a time
    player.tpCast = 0;
    if (player.tp) this.closeTownPortal(player);
    const used = new Set(
      [...this.ents.values()]
        .filter(entity => entity.kind === 'player' && entity.tp && entity !== player)
        .map(entity => entity.tp.slot),
    );
    const town = this.grids.town;
    const spawn = ZONES.town.spawn;
    let slot = 0;
    while (used.has(slot) && slot < 11) {
      slot++;
    }
    const a = (slot / 12) * Math.PI * 2;
    let home = { x: spawn.x + Math.sin(a) * TP.ring, z: spawn.z + Math.cos(a) * TP.ring };
    if (!walkable(town, home.x, home.z)) {
      const [c, r] = toCell(town, home.x, home.z);
      const f = nearestFree(town, c, r, 6);
      if (f) {
        const [x, z] = cellCenter(town, f[0], f[1]);
        home = { x, z };
      }
    }
    player.tp = {
      slot,
      from: { zone: player.zone, x: player.x, z: player.z, dg: player.dg || null },
      home,
      t: TP.life,
    };
    // a step out of it, towards the square
    const out = { x: home.x + (spawn.x - home.x) * 0.35, z: home.z + (spawn.z - home.z) * 0.35 };
    Object.assign(player, {
      zone: 'town',
      x: out.x,
      z: out.z,
      rot: Math.atan2(spawn.x - home.x, spawn.z - home.z),
      path: [],
      target: null,
      skill: null,
      portal: null,
      pickup: null,
    });
    this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'tp' });
    this.qEvent(player, 'tut', { k: 'portal' });
  }

  // Through the town end: back where you were (a dungeon copy that has ended closes the portal instead)
  useTownPortal(player) {
    const T = player.tp;
    const from = T.from;
    player.portal = null;
    player.tp = null;
    if (from.dg && (!this.dungeons.has(from.dg) || player.dg !== from.dg)) {
      this.events.push({ e: 'deny', id: player.id, msg: 'The way back has closed' });
      return;
    }
    Object.assign(player, { zone: from.zone, x: from.x, z: from.z, path: [], target: null, skill: null, pickup: null });
    this.events.push({ e: 'portal', id: player.id, zone: from.zone, via: 'tpback' });
  }

  closeTownPortal(player) {
    if (!player.tp) return;
    const from = player.tp.from;
    player.tp = null;
    if (from.dg && player.dg === from.dg && player.zone !== from.zone) this.exitCopy(player);
  }

  // Through the far end: home, the portal still open.
  goHomeByPortal(player) {
    const { home } = player.tp;
    player.portal = null;
    Object.assign(player, { zone: 'town', x: home.x + STEP_ASIDE, z: home.z + STEP_ASIDE, path: [] });
    this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'tp' });
  }
}

// Where it is, how near they must come, and what happens then; null if it isn't there any more.
function findWay(sim, player) {
  const { portal: id, tp: townPortal, zone } = player;
  if (id === 'tp-back') {
    if (!townPortal || zone !== 'town') return null;
    return { ...townPortal.home, reach: PORTAL_REACH, enter: () => sim.useTownPortal(player) };
  }
  if (id === 'tp-home') {
    if (zone !== townPortal?.from.zone) return null;
    const { x, z } = townPortal.from;
    return { x, z, reach: PORTAL_REACH, enter: () => sim.goHomeByPortal(player) };
  }
  if (id === 'dg-home') {
    const home = player.dg && sim.dungeons.get(player.dg)?.home;
    return home ? { x: home.x, z: home.z, reach: PORTAL_REACH, enter: () => leaveDungeon(sim, player) } : null;
  }
  const door = PORTALS.find(portal => portal.id === id);
  return door ? { x: door.x, z: door.z, reach: DOOR_REACH, enter: () => useDoor(sim, player, door) } : null;
}

function useDoor(sim, player, door) {
  if (door.leave && !door.dungeon) {
    leaveDungeon(sim, player);
  } else if (door.dungeon) {
    player.portal = null;
    sim.enterDungeon(player, door.dungeon);
  } else {
    sim.goThroughDoor(player, door);
  }
}

function leaveDungeon(sim, player) {
  player.portal = null;
  sim.leaveDungeon(player);
}
