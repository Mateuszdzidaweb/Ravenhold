// Finds connections that have gone silent (a laptop asleep, wifi lost): they never close by themselves, and their
// character would stand in the world for good. Every browser answers a ping by itself.
const EVERY = 15_000; // milliseconds: a silent one goes after one to two of these

export function startHeartbeat(sockets, every = EVERY) {
  sockets.on('connection', ws => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });
  });
  const timer = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, every);
  timer.unref();
}
