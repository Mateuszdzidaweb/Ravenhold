// Shows the player a line of text.
export const reply = (sim, player, msg) => sim.events.push({ e: 'deny', id: player.id, msg });
