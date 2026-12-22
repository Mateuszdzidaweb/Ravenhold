// How far a copy of a dungeon has come, up to its boss and the way out. Each dungeon has its own `rule`: 'clear' (the
// last creature killed wakes the boss) or 'gates' (objectives open the way to him: gates.js). Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { ENEMY } from '../../bestiary.js';
import { DUNGEONS } from '../../dungeon.js';
import { genItem } from '../../items.js';
import { walkable } from '../../path.js';
import { addToRecord } from '../../records.js';
import { directionOf, spotAlong } from '../combat/lines.js';
import { spotOf } from '../maths.js';
import { guardianDown } from './guardians.js';
import { getMembersInside, tellMembers } from './members.js';

const FIRST_CLEAR_XP = 2100;
// Where the way out may open: metres from the boss, and radians from the way to the copy's owner.
const WAY_OUT = { distances: [3, 2, 4, 1.5], turns: [0, 0.8, -0.8, 1.6, -1.6, Math.PI] };

export class ProgressPart {
  // A creature of a copy died.
  dgKill(dead) {
    const copy = this.dungeons.get(dead.dg);
    if (!copy) return;
    if (dead.def.boss) {
      clearDungeon(this, copy, dead);
      return;
    }
    if (dead.mini && copy.ob) guardianDown(this, copy, dead);
    if (dead.minion) return; // those a boss calls don't count
    copy.killed++;
    const { rule = 'clear', boss } = DUNGEONS[copy.key];
    if (rule !== 'clear' || !boss || copy.phase !== 'clear' || copy.killed < copy.total) return;
    copy.phase = 'boss';
    this.wakeBoss(copy, true);
  }

  wakeBoss(copy, isAnnounced) {
    const { kind, x, z, up } = DUNGEONS[copy.key].boss;
    const level = copy.level + up;
    const spawn = { kind, x, z, lvl: [level, level], pack: `boss~${copy.id}` };
    copy.boss = this.spawnEnemy(spawn, copy.zone, copy.id);
    copy.boss.home = { x, z };
    if (isAnnounced) tellMembers(this, copy, { e: 'bossrise', x, z, name: ENEMY[kind].name });
  }

  // Tells their quests what is done in the copy they are in.
  dungeonProgress(player) {
    const copy = player?.dg && this.dungeons.get(player.dg);
    if (!copy || player.zone !== copy.zone) return;
    const { key: dk, ob: objectives, phase } = copy;
    this.qEvent(player, 'dungeon', { ev: 'enter', dk });
    if (objectives?.open.icewall) this.qEvent(player, 'dungeon', { ev: 'icewall', dk });
    if (objectives) this.qEvent(player, 'dungeon', { ev: 'rune', dk, n: objectives.runes });
    if (phase === 'done') this.qEvent(player, 'dungeon', { ev: 'boss', dk });
  }
}

function clearDungeon(sim, copy, boss) {
  copy.phase = 'done';
  tellMembers(sim, copy, { e: 'dgclear', name: boss.name });
  for (const player of getMembersInside(sim, copy)) {
    countClear(sim, copy, boss, player);
    addToRecord(player, 'dungeons');
    sim.qEvent(player, 'dungeon', { ev: 'boss', dk: copy.key, justCleared: true });
  }
  openWayOut(sim, copy, boss);
}

// A dungeon with a checkpoint counts each player's clears. The first brings a Unique for their class, at the boss's
// feet, and experience.
function countClear(sim, copy, boss, player) {
  const { checkpoint, name } = DUNGEONS[copy.key];
  if (!checkpoint) return;
  player.clears ||= {};
  const before = player.clears[copy.key] || 0;
  player.clears[copy.key] = before + 1;
  player.dirty = true;
  if (before) return;
  const item = genItem(boss.level, { rarity: 2, cls: player.cls });
  sim.dropLoot(copy.zone, boss.x + 1, boss.z, { item, own: player.id });
  sim.giveXp(player, FIRST_CLEAR_XP);
  sim.events.push({ e: 'firstclear', id: player.id, name, xp: FIRST_CLEAR_XP });
}

// A portal a few steps from where the boss fell, back to the dungeon's door (portals.js).
function openWayOut(sim, copy, boss) {
  copy.home = findWayOut(sim, copy, boss) || { x: boss.x, z: boss.z };
  tellMembers(sim, copy, { e: 'wayout', ...copy.home });
}

function findWayOut(sim, copy, boss) {
  const owner = sim.ents.get(copy.owner);
  const towardsOwner = owner ? Math.atan2(owner.x - boss.x, owner.z - boss.z) : 0;
  for (const distance of WAY_OUT.distances) {
    for (const turn of WAY_OUT.turns) {
      const spot = spotAlong(boss, directionOf(towardsOwner + turn), distance);
      if (walkable(sim.grids[copy.zone], spot.x, spot.z)) return spotOf(spot);
    }
  }
  return null;
}
