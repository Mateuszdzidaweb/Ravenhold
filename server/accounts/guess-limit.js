// Slows down guessing: after MOST_FAILURES wrong passwords or codes from one address, nothing more is tried from there
// until PAUSE has passed since the first of them. Checking one takes a moment, so those still being checked count too:
// otherwise any number sent at once would all be tried.
const MOST_FAILURES = 8;
const PAUSE = 600_000; // milliseconds

export function createGuessLimit() {
  const failures = new Map(); // address -> { count, since }
  const underWay = new Map(); // address -> how many are being checked

  function getRecent(address) {
    const recent = failures.get(address);
    return recent && Date.now() - recent.since <= PAUSE ? recent : null;
  }

  return {
    isBlocked(address) {
      return (getRecent(address)?.count || 0) + (underWay.get(address) || 0) >= MOST_FAILURES;
    },
    // Returns what `check`, which is async, does.
    async whileChecking(address, check) {
      underWay.set(address, (underWay.get(address) || 0) + 1);
      try {
        return await check();
      } finally {
        const others = underWay.get(address) - 1;
        if (others) underWay.set(address, others);
        else underWay.delete(address);
      }
    },
    addFailure(address) {
      const recent = getRecent(address);
      if (recent) recent.count++;
      else failures.set(address, { count: 1, since: Date.now() });
    },
    forget: address => failures.delete(address),
  };
}
