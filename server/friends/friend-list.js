// The friends list each player sees: who is online, as which character and in which channel; for the others, the
// character they last played. It is sent when it changes. What it needs is kept in memory while an account is online,
// as the regular refresh mustn't read the database.
import { getPlayer, listConnections, sendTo } from '../players/people.js';

export function createFriendList({ accounts, channels }) {
  const friendsByUser = new Map();
  const lastPlayedByUser = new Map(); // { name, cls, lv }, or null
  const lastSent = new WeakMap(); // connection -> the list as text

  const findOnline = user => listConnections(channels).find(ws => ws.account === user) || null;

  function listFriends(user) {
    if (!friendsByUser.has(user)) friendsByUser.set(user, accounts.friendsOf(user));
    return friendsByUser.get(user);
  }

  function getLastPlayed(user) {
    if (!lastPlayedByUser.has(user)) lastPlayedByUser.set(user, accounts.seenAs(user));
    return lastPlayedByUser.get(user);
  }

  function rememberPlayed(ws) {
    const player = getPlayer(ws);
    if (!player) return;
    const played = { name: player.name, cls: player.cls, lv: player.level };
    lastPlayedByUser.set(ws.account, played);
    accounts.setSeen(ws.account, played);
  }

  function describeFriend(user) {
    const ws = findOnline(user);
    const player = ws && getPlayer(ws);
    if (player) return { user, name: player.name, cls: player.cls, lv: player.level, ch: ws.ch.n, on: 1 };
    const { name = user, cls = '', lv = 0 } = getLastPlayed(user) || {};
    return { user, name, cls, lv, ch: 0, on: 0 };
  }

  // Those online first, then by name.
  function describeList(user) {
    return listFriends(user)
      .map(describeFriend)
      .sort((a, b) => b.on - a.on || a.name.localeCompare(b.name));
  }

  function sendIfChanged(ws) {
    if (!ws.account) return;
    const list = describeList(ws.account);
    const text = JSON.stringify(list);
    if (lastSent.get(ws) === text) return;
    lastSent.set(ws, text);
    sendTo(ws, { t: 'friends', list });
  }

  function send(ws) {
    lastSent.delete(ws);
    sendIfChanged(ws);
  }

  return {
    findOnline,
    listFriends,
    send,
    sendChanged() {
      for (const ws of listConnections(channels)) {
        sendIfChanged(ws);
      }
    },
    // The friends of this account have changed.
    forget: user => friendsByUser.delete(user),
    comeOnline(ws) {
      if (!ws.account) {
        sendTo(ws, { t: 'friends', list: null });
        return;
      }
      rememberPlayed(ws);
      send(ws);
      for (const user of listFriends(ws.account)) {
        const friend = findOnline(user);
        if (friend) sendIfChanged(friend);
      }
    },
    // While their character is still in the world.
    goOffline(ws) {
      if (!ws.account) return;
      rememberPlayed(ws);
      const isStillOnline = listConnections(channels).some(other => other !== ws && other.account === ws.account);
      if (!isStillOnline) friendsByUser.delete(ws.account);
    },
  };
}
