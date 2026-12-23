// At most `most` of something from one player in any `seconds`. Returns isAllowed(ws), which counts the ones it allows.
export function createRecentLimit({ most, seconds }) {
  const recentTimes = new WeakMap(); // connection -> when, oldest first
  return function isAllowed(ws) {
    const now = Date.now();
    const recent = (recentTimes.get(ws) || []).filter(time => time >= now - seconds * 1000);
    const hasRoom = recent.length < most;
    if (hasRoom) recent.push(now);
    recentTimes.set(ws, recent);
    return hasRoom;
  };
}
