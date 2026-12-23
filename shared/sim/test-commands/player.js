// Test commands for the player's own character.
import { ACT1, QUESTS } from '../../quests.js';
import { P_RANK } from '../../skills.js';
import { dist } from '../maths.js';
import { reply } from './reply.js';

const ENORMOUS = 1e9; // damage
const EPILOGUE = 5; // the chapter after Act 1's own

export const playerCommands = {
  // To a place in the same zone: x, z.
  tp(sim, player, { x, z }) {
    Object.assign(player, { x: +x, z: +z, path: [] });
  },

  // To the nearest Rift Stone.
  stone(sim, player) {
    const [stone] = [...sim.ents.values()]
      .filter(entity => entity.def?.stone && entity.zone === player.zone && entity.hp > 0)
      .sort((a, b) => dist(a, player) - dist(b, player));
    if (stone) Object.assign(player, { x: stone.x - 6, z: stone.z, path: [], target: null });
  },

  // A lot of life.
  tough(sim, player) {
    player.maxHp = player.hp = 50000;
  },

  die(sim, player) {
    player.hp = 1;
    sim.damage(player, ENORMOUS, null);
  },

  // Every skill ready again.
  cd(sim, player) {
    player.cds = {};
    player.atkCd = 0;
  },

  gold(sim, player) {
    player.gold += 100000;
    player.dirty = true;
  },

  // Experience: n.
  xp(sim, player, { n }) {
    sim.giveXp(player, Math.max(0, +n || 0));
  },

  // The rank of a skill, or of every one they have: r (11 to 20 are M1 to M10, 21 is P), s (the skill).
  rank(sim, player, { r: rank, s: only }) {
    for (const skill of only ? [only] : Object.keys(player.skills)) {
      if (player.skills[skill]) player.skills[skill] = Math.max(1, Math.min(P_RANK, +rank || 1));
    }
    player.dirty = true;
  },

  // As if Act 1 were finished.
  act1(sim, player) {
    for (const id of ACT1) {
      const { chapter, deed, reward } = QUESTS[id];
      if (chapter >= EPILOGUE || deed || reward.stats) continue;
      player.quests[id] = true;
      delete player.qstate[id];
    }
    player.dirty = true;
    reply(sim, player, 'Act 1 marked done');
  },
};
