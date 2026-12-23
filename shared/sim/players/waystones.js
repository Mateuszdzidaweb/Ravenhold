// The waystones (shared/waystones.js): lit by walking up to one, then travelled between. Part of the Sim (shared/sim.js
// copies these methods onto it, so `this` is the Sim).
import { cellCenter, nearestFree, toCell, walkable } from '../../path.js';
import { litWays, WAY, wayById, WAYSTONES } from '../../waystones.js';

const LANDING = 1.8; // metres south of the stone
const SEARCH = 6; // cells
const CALM = 4; // seconds since they were last hurt

const distanceTo = (player, { x, z }) => Math.hypot(player.x - x, player.z - z);

export class WaystonesPart {
  wayTouch(player) {
    if (player.zone !== 'town' || player.hp <= 0) return;
    for (const stone of WAYSTONES) {
      if (stone.id === 'town' || distanceTo(player, stone) > WAY.light) continue;
      player.flags.ways ||= [];
      if (!player.flags.ways.includes(stone.id)) {
        player.flags.ways.push(stone.id);
        player.dirty = true;
        this.events.push({ e: 'waylit', id: player.id, w: stone.id });
      }
      this.qEvent(player, 'way', { id: stone.id }); // even when lit before the quest asked for it
    }
  }

  // Where they stand after a journey or on waking: just south of the stone, on open ground.
  wayLanding(stone) {
    const { town } = this.grids;
    const x = stone.x;
    const z = stone.z + LANDING;
    const cell = !walkable(town, x, z) && nearestFree(town, ...toCell(town, x, z), SEARCH);
    if (!cell) return { x, z };
    const [openX, openZ] = cellCenter(town, ...cell);
    return { x: openX, z: openZ };
  }

  wayTravel(player, to) {
    const stone = wayById(to);
    if (player.hp <= 0 || player.zone !== 'town' || !stone) return;
    const lit = litWays(player);
    const here = lit.find(other => distanceTo(player, other) <= WAY.reach);
    if (here === stone) return;
    const reason = whyNoJourney(this, player, { here, stone, isLit: lit.includes(stone) });
    if (reason) {
      this.events.push({ e: 'deny', id: player.id, msg: reason });
      return;
    }
    Object.assign(player, this.wayLanding(stone), {
      rot: 0,
      path: [],
      target: null,
      skill: null,
      skillPos: null,
      portal: null,
      pickup: null,
      chest: null,
    });
    for (const entity of this.ents.values()) {
      if (entity.aggro === player.id) entity.aggro = null; // what was chasing them loses them
    }
    this.events.push({ e: 'portal', id: player.id, zone: 'town', via: 'way', w: stone.id });
    this.qEvent(player, 'travel', { to: stone.id });
  }

  // Dying in the wilds: the nearest lit stone, if it is nearer than the town square (`square`). Null when it isn't.
  wakeWay(player, square) {
    let nearest = null;
    let shortest = distanceTo(player, square);
    for (const stone of litWays(player)) {
      const distance = distanceTo(player, stone);
      if (stone.id === 'town' || distance >= shortest) continue;
      shortest = distance;
      nearest = stone;
    }
    return nearest;
  }
}

function whyNoJourney(sim, player, { here, stone, isLit }) {
  if (!here) return 'Stand at a lit waystone to travel';
  if (!isLit) return `You have not lit the waystone at ${stone.name}`;
  if (sim.time - player.lastHurt < CALM) return 'You cannot travel in the middle of a fight';
  return null;
}
