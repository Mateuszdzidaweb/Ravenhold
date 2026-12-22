// The glacier's gates and the braziers that open the first of them (shared/glacier.js). A copy with gates has a walking
// grid of its own, in which the cells under a closed gate are blocked. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { DUNGEONS } from '../../dungeon.js';
import { GATE_HINT, gateCovers } from '../../glacier.js';
import { cellCenter, toCell } from '../../path.js';
import { AGENT_RADIUS, CELL } from '../../world.js';
import { dist } from '../maths.js';
import { getMembersInside, tellMembers } from './members.js';

const HINT_EVERY = 8; // seconds
// Metres.
const HINT_REACH = 2.2;
const LIGHT_REACH = 2.6;
const BRAZIER_SIZE = 0.9;

export class GatesPart {
  lightBrazier(copy, index) {
    if (!copy?.ob || copy.ob.br[index]) return;
    const { br: lit } = copy.ob;
    lit[index] = 1;
    const { x, z } = DUNGEONS[copy.key].braziers[index];
    tellMembers(this, copy, { e: 'brazier', i: index, x, z, n: lit.filter(Boolean).length, of: lit.length });
    if (lit.every(Boolean)) openGatesBy(this, copy, 'braziers');
  }

  openGate(copy, gate) {
    if (copy.ob.open[gate.id]) return;
    copy.ob.open[gate.id] = 1;
    setBlocked(this, copy, gate, false);
    tellMembers(this, copy, { e: 'gate', g: gate.id, name: gate.name });
    // The seal breaks and the Colossus wakes.
    if (gate.opens === 'runes' && !copy.boss) this.wakeBoss(copy, true);
    if (copy.phase !== 'done') copy.phase = getPhase(copy);
    getMembersInside(this, copy).forEach(member => this.dungeonProgress(member));
  }

  // Walking up against a closed gate, or clicking past one (`isAnywhere`), they are told what opens it.
  gateHint(player, isAnywhere = false) {
    const copy = player.dg && this.dungeons.get(player.dg);
    if (!copy?.ob || player.zone !== copy.zone || player.hintAt > this.time) return;
    const gate = DUNGEONS[copy.key].gates.find(
      closed => !copy.ob.open[closed.id] && (isAnywhere || gateCovers(closed, player.x, player.z, HINT_REACH)),
    );
    if (!gate) return;
    player.hintAt = this.time + HINT_EVERY;
    const msg = `${gate.name} blocks the way. ${GATE_HINT[gate.opens] || ''}`;
    this.events.push({ e: 'deny', id: player.id, msg });
  }

  // Fire that lands within `radius` of a spot lights the braziers it reaches.
  fireAt(player, x, z, radius) {
    const copy = player?.dg && this.dungeons.get(player.dg);
    if (!copy?.ob || player.zone !== copy.zone) return;
    DUNGEONS[copy.key].braziers.forEach((brazier, index) => {
      if (dist(brazier, { x, z }) <= radius + BRAZIER_SIZE) this.lightBrazier(copy, index);
    });
  }

  // The nearest unlit brazier they can reach, by its number, or -1.
  brazierNear(player) {
    const copy = player.dg && this.dungeons.get(player.dg);
    if (!copy?.ob || player.zone !== copy.zone) return -1;
    let nearest = -1;
    let nearestDistance = LIGHT_REACH;
    DUNGEONS[copy.key].braziers.forEach((brazier, index) => {
      const distance = dist(brazier, player);
      if (copy.ob.br[index] || distance > nearestDistance) return;
      nearestDistance = distance;
      nearest = index;
    });
    return nearest;
  }
}

// As a copy is made.
export function closeGates(sim, copy) {
  const shared = sim.grids[copy.key];
  sim.grids[copy.zone] = { ...shared, blocked: shared.blocked.slice() };
  for (const gate of DUNGEONS[copy.key].gates) {
    setBlocked(sim, copy, gate, true);
  }
}

// `what`: 'braziers' or 'runes'.
export function openGatesBy(sim, copy, what) {
  for (const gate of DUNGEONS[copy.key].gates) {
    if (gate.opens === what) sim.openGate(copy, gate);
  }
}

// An opened gate's cells are again as the dungeon's own grid has them.
function setBlocked(sim, copy, gate, isClosed) {
  const grid = sim.grids[copy.zone];
  const shared = sim.grids[copy.key];
  const margin = gate.w / 2 + AGENT_RADIUS + CELL;
  const xs = gate.segs.flatMap(({ x1, x2 }) => [x1, x2]);
  const zs = gate.segs.flatMap(({ z1, z2 }) => [z1, z2]);
  const [firstColumn, firstRow] = toCell(grid, Math.min(...xs) - margin, Math.min(...zs) - margin);
  const [lastColumn, lastRow] = toCell(grid, Math.max(...xs) + margin, Math.max(...zs) + margin);
  for (let row = Math.max(0, firstRow); row <= Math.min(grid.rows - 1, lastRow); row++) {
    for (let column = Math.max(0, firstColumn); column <= Math.min(grid.cols - 1, lastColumn); column++) {
      if (!gateCovers(gate, ...cellCenter(grid, column, row), AGENT_RADIUS)) continue;
      const cell = row * grid.cols + column;
      grid.blocked[cell] = isClosed ? 1 : shared.blocked[cell];
    }
  }
}

// What the tracker shows: the wall, then the runes, then the boss.
function getPhase({ key, ob: objectives }) {
  const { gates } = DUNGEONS[key];
  const isShut = what => gates.some(gate => gate.opens === what && !objectives.open[gate.id]);
  if (isShut('braziers')) return 'wall';
  return isShut('runes') ? 'runes' : 'boss';
}
