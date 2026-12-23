// Turning a connection away: the client shows the player `msg`.
const REFUSED = 4003; // the closing code, which the client knows

export function refuse(ws, msg) {
  ws.send(JSON.stringify({ t: 'refused', msg }));
  ws.close(REFUSED, 'refused');
}
