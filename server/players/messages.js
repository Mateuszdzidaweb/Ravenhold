// Who answers each kind of message. What isn't about parties, friends, trading or the server itself goes to the game.
export function createMessageHandler({
  joining,
  countOnline,
  channels,
  switchChannel,
  parties,
  friends,
  leaderboard,
  whispers,
  market,
  perfLog,
}) {
  const handlers = {
    perf: recordFrameRate,
    party: parties.handle,
    pchat: parties.handle,
    ping: parties.handle,
    friend: friends.handle,
    ranks: leaderboard.handle,
    whisper: whispers.handle,
    market: market.handle,
    channel(ws, message) {
      const reason = switchChannel(ws, channels.get(+message.to));
      if (reason) ws.send(JSON.stringify({ t: 'chdeny', msg: reason }));
    },
  };

  function recordFrameRate(ws, message) {
    const player = ws.ch.sim.ents.get(ws.playerId);
    if (!player) return;
    const { cls, level } = player;
    perfLog.record(ws, { owner: ws.stashOwner, key: ws.saveKey, cls, level, ch: ws.ch.n }, message);
  }

  return function handleMessage(ws, message) {
    if (message.t === 'hello') {
      if (!ws.ch) joining.join(ws, message, countOnline);
      return;
    }
    if (!ws.ch) return;
    if (Object.hasOwn(handlers, message.t)) {
      handlers[message.t](ws, message);
    } else {
      ws.ch.sim.handle(ws.playerId, message);
    }
  };
}
