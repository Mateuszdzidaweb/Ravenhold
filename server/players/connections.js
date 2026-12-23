// The players' connections (WebSocket, /ws). No message can take the server down: they are capped in size, in rate and
// in the time they take (address-limits.js), and one that throws is dropped and logged.
import { WebSocketServer } from 'ws';
import { logError } from '../error-log.js';
import { createAddressLimits, findAddress } from './address-limits.js';
import { startHeartbeat } from './heartbeat.js';
import { refuse } from './refuse.js';

const MAX_MESSAGE = 16 * 1024; // bytes: the biggest real one is well under 1 KB
const BURST = 80; // messages at once
const PER_SECOND = 40; // after that: holding the mouse to walk sends about 7

// `onMessage(ws, message)` for each good message, `onLeave(ws)` when a connection closes. Returns a function that says
// how many are connected.
export function acceptPlayers({ server, onMessage, onLeave }) {
  const sockets = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MESSAGE });
  const limits = createAddressLimits();
  let nextNumber = 1;
  startHeartbeat(sockets);

  sockets.on('connection', (ws, request) => {
    ws.playerId = `p${nextNumber++}`;
    // a message over MAX_MESSAGE, for one: without a listener the error would stop the server
    ws.on('error', error => logError('socket', error));
    const address = findAddress(request);
    if (!limits.enter(address)) {
      refuse(ws, 'Too many players from your address. Close another window and try again.');
      return;
    }
    const isWithinRate = createRateLimit();
    ws.on('message', raw => {
      // one that has been told to close may go on sending
      if (ws.readyState !== ws.OPEN || !isWithinRate() || !limits.hasTime(address)) return;
      const message = parseMessage(raw);
      if (!message) return;
      const startedAt = performance.now();
      try {
        onMessage(ws, message);
      } catch (error) {
        logError(`message '${message.t.slice(0, 20)}'`, error, `from ${ws.playerId}`);
      }
      limits.spend(address, performance.now() - startedAt);
    });
    ws.on('close', () => {
      limits.leave(address);
      onLeave(ws);
    });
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
