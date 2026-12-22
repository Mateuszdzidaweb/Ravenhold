// A dead player: the wait, and where they wake.
import { dungeonOf } from '../dungeon.js';
import { ZONES } from '../world.js';

export function tickDead(sim, player, dt) {
  player.deadT -= dt;
  if (player.deadT > 0) return;
  const place = player.dg && dungeonOf(player.zone);
  const copy = place && sim.dungeons.get(player.dg);
  if (copy && (place.checkpoint || hasOthersInside(sim, player, copy))) {
    wakeAtStart(sim, player, place);
  } else if (place) {
    if (player.tp) sim.closeTownPortal(player);
    sim.exitCopy(player);
    wakeOutside(sim, player, place.outside);
  } else {
    wakeOutside(sim, player, findWakingPlace(sim, player));
  }
}

function hasOthersInside(sim, player, copy) {
  return [...copy.members].some(id => {
    const member = sim.ents.get(id);
    return id !== player.id && member?.dg === copy.id && member.zone === copy.zone;
  });
}

// Where the dungeon keeps a checkpoint, or the party is still in there: back at its start, with all they did done.
function wakeAtStart(sim, player, { start }) {
  Object.assign(player, {
    ...getRested(player),
    x: start.x,
    z: start.z,
    rot: Math.PI / 2,
    target: null,
    skill: null,
  });
  sim.events.push({ e: 'respawn', id: player.id, cp: 1 });
}

const getRested = ({ maxHp, maxMp }) => ({ hp: maxHp, mp: maxMp, path: [], state: 'idle' });

// By an outpost's waystone if there is one near, else on the town square. `way`: the waystone's id.
function findWakingPlace(sim, player) {
  const { spawn } = ZONES.town;
  const waystone = player.zone === 'town' ? sim.wakeWay(player, spawn) : null;
  return waystone ? { ...sim.wayLanding(waystone), way: waystone.id } : spawn;
}

// Everything done in a dungeon is lost: the next time in, it starts afresh.
function wakeOutside(sim, player, { x, z, way }) {
  Object.assign(player, { ...getRested(player), zone: 'town', x, z });
  sim.events.push({ e: 'respawn', id: player.id, ...(way && { way }) });
}
