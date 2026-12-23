// Slows down guessing: after MOST_FAILURES wrong passwords or codes from one address, nothing more is tried from there
// until PAUSE has passed since the first of them.
const MOST_FAILURES = 8;
const PAUSE = 600_000; // milliseconds

export function createGuessLimit() {
  const failures = new Map(); // address -> { count, since }

  function getRecent(address) {
    const recent = failures.get(address);
    return recent && Date.now() - recent.since <= PAUSE ? recent : null;
  }

  return {
    isBlocked: address => (getRecent(address)?.count || 0) >= MOST_FAILURES,
    addFailure(address) {
      const recent = getRecent(address);
      if (recent) recent.count++;
      else failures.set(address, { count: 1, since: Date.now() });
    },
    forget: address => failures.delete(address),
  };
}
