// What one internet address may take of the server, however many connections it opens: so many at once, and so much of
// the server's time. Whoever plays normally from home comes nowhere near either.
const MOST_CONNECTIONS = 12;
// Milliseconds of work on its messages, saved up to BURST: a walk across the map costs 1 to 10.
const WORK_PER_SECOND = 200;
const BURST = 400;

const LOCAL = /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/;

// Who is asking. A web server in front of this one, on the same computer, passes the real address on in a header; from
// anywhere else the header could say anything. Null for this computer itself, which has no limits.
export function findAddress({ headers, socket }) {
  const { remoteAddress = '' } = socket;
  if (!LOCAL.test(remoteAddress)) return remoteAddress;
  const passedOn = String(headers['x-forwarded-for'] || '').split(',');
  return passedOn.at(-1).trim() || null;
}

export function createAddressLimits(getTime = Date.now) {
  const visitors = new Map(); // address -> { connections, work: milliseconds left, at: when that was }

  function refill(visitor) {
    const now = getTime();
    visitor.work = Math.min(BURST, visitor.work + ((now - visitor.at) / 1000) * WORK_PER_SECOND);
    visitor.at = now;
  }

  return {
    // False when there are too many from there already; otherwise `leave` must follow.
    enter(address) {
      if (!address) return true;
      const visitor = visitors.get(address) || { connections: 0, work: BURST, at: getTime() };
      if (visitor.connections >= MOST_CONNECTIONS) return false;
      visitor.connections++;
      visitors.set(address, visitor);
      return true;
    },
    leave(address) {
      const visitor = visitors.get(address);
      if (!visitor) return;
      visitor.connections--;
      if (!visitor.connections) visitors.delete(address);
    },
    hasTime(address) {
      const visitor = visitors.get(address);
      if (!visitor) return true;
      refill(visitor);
      return visitor.work > 0;
    },
    spend(address, milliseconds) {
      const visitor = visitors.get(address);
      if (visitor) visitor.work -= milliseconds;
    },
  };
}
