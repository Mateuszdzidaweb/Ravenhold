// Who has just said no to whom: for a while the same player can't ask them again.
const LASTS = 30_000; // milliseconds

const getKey = ws => ws.saveKey || ws.playerId; // the same after a reconnect

export function createRefusals(getTime = Date.now) {
  const refusals = new Map(); // 'asker asked' -> until when
  const toPair = (asker, asked) => `${getKey(asker)} ${getKey(asked)}`;

  return {
    add: (asker, asked) => refusals.set(toPair(asker, asked), getTime() + LASTS),
    isRecent: (asker, asked) => refusals.get(toPair(asker, asked)) > getTime(),
    dropLapsed() {
      const now = getTime();
      for (const [pair, until] of refusals) {
        if (until <= now) refusals.delete(pair);
      }
    },
  };
}
