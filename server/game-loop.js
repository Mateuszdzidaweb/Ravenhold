// Runs every channel's world, 20 times a second. A bug in one tick is logged and the next goes on, rather than stopping
// the server for everyone.
import { TICK } from '../shared/sim.js';
import { logError } from './error-log.js';
import { sendUpdates } from './updates/send-updates.js';

export function startGameLoop({ channels, saving }) {
  let tickNumber = 0;

  function tick(channel) {
    const { sim, clients } = channel;
    sim.tick(TICK);
    saving.saveAfterEvents(sim);
    if (clients.size) {
      sendUpdates(channel, channels, tickNumber);
    } else {
      sim.events.length = 0; // nobody to tell: the world only goes on
    }
  }

  setInterval(() => {
    tickNumber++;
    for (const channel of channels.list) {
      try {
        tick(channel);
      } catch (error) {
        channel.sim.events.length = 0;
        logError('tick', error);
      }
    }
  }, TICK * 1000);
}
