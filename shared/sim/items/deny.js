// Tells a player why something they asked for can't be done.
export function deny(sim, player, msg) {
  sim.events.push({ e: 'deny', id: player.id, msg });
}
