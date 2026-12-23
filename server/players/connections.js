// The players' connections (WebSocket, /ws). No message can take the server down: they are capped in size and in rate,
// and one that throws is dropped and logged.
import { WebSocketServer } from 'ws';
import { logError } from '../error-log.js';

const MAX_MESSAGE = 16 * 1024; // bytes: the biggest real one is well under 1 KB
const BURST = 80; // messages at once
const PER_SECOND = 40; // after that: holding the mouse to walk sends about 7

// `onMessage(ws, message)` for each good message, `onLeave(ws)` when a connection closes. Returns a function that says
// how many are connected.
export function acceptPlayers({ server, onMessage, onLeave }) {
  const sockets = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MESSAGE });
  let nextNumber = 1;

  sockets.on('connection', ws => {
    ws.playerId = `p${nextNumber++}`;
    const isWithinRate = createRateLimit();
    // a message over MAX_MESSAGE, for one: without a listener the error would stop the server
    ws.on('error', error => logError('socket', error));
    ws.on('message', raw => {
      if (!isWithinRate()) return;
      const message = parseMessage(raw);
      if (!message) return;
      try {
        onMessage(ws, message);
      } catch (error) {
        logError(`message '${message.t.slice(0, 20)}'`, error, `from ${ws.playerId}`);
      }
    });
    ws.on('close', () => onLeave(ws));
  });

  return () => sockets.clients.size;
}

function createRateLimit() {
  let left = BURST;
  let refilledAt = Date.now();
  return () => {
    const now = Date.now();
    left = Math.min(BURST, left + ((now - refilledAt) / 1000) * PER_SECOND);
    refilledAt = now;
    if (left < 1) return false;
    left--;
    return true;
  };
}

// An object with its type in `t`, or null.
function parseMessage(raw) {
  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    return null;
  }
  const isObject = message && typeof message === 'object' && !Array.isArray(message);
  return isObject && typeof message.t === 'string' ? message : null;
}
