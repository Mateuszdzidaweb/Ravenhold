// Test commands for the world itself.
import { dist } from '../maths.js';
import { reply } from './reply.js';

const CHESTS_SHOWN = 3;

export const worldCommands = {
  // The time of day, for everyone: h (the hour).
  time(sim, player, { h: hour }) {
    sim.setHour(+hour);
  },

  // Where the nearest chests are.
  chests(sim, player) {
    const nearest = [...sim.chests.values()]
      .filter(({ zone }) => zone === player.zone)
      .sort((a, b) => dist(a, player) - dist(b, player))
      .slice(0, CHESTS_SHOWN);
    reply(sim, player, nearest.map(({ kind, x, z }) => `${kind} ${x},${z}`).join(' | '));
  },
};
