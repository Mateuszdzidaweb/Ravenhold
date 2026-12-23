// The players who are connected, across the channels (server/channels.js), and sending them messages.
export const getPlayer = ws => ws.ch?.sim.ents.get(ws.playerId) || null;

export const listConnections = channels => channels.list.flatMap(({ clients }) => [...clients]);

export function sendTo(ws, message) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(message));
}
