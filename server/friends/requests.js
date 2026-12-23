// Asking someone to be friends, by the name of their character. One request at a time for each player, and it lapses. Once
// declined, the same player can't ask again for a while.
import { getPlayer, listConnections, sendTo } from '../players/people.js';
import { createRefusals } from '../players/refusals.js';
import { sendNote } from './note.js';

const LIFETIME_S = 60;
const MOST_FRIENDS = 50;

const isLapsed = ({ at }) => Date.now() - at > LIFETIME_S * 1000;
const getName = ws => getPlayer(ws)?.name || '';

export function createRequests({ accounts, channels, list }) {
  const refusals = createRefusals();
  const requests = new Map(); // asked player's id -> { from: ws, at }

  function ask(ws, message) {
    const name = String(message.name || '')
      .trim()
      .toLowerCase();
    const target = name && findByName(name, ws);
    const refusal = whyNotAsked(ws, target);
    if (refusal) {
      sendNote(ws, refusal);
      return;
    }
    requests.set(target.playerId, { from: ws, at: Date.now() });
    sendTo(target, { t: 'freq', from: getName(ws), s: LIFETIME_S });
    sendNote(ws, `Friend request sent to ${getName(target)}`);
  }

  function findByName(name, asker) {
    return listConnections(channels).find(ws => ws !== asker && getName(ws).toLowerCase() === name);
  }

  function whyNotAsked(ws, target) {
    if (!target) return 'No one by that name is online';
    if (!target.account) return `${getName(target)} is playing as a guest and can't keep friends`;
    if (target.account === ws.account) return 'That is one of your own characters';
    const isFriend = list.listFriends(ws.account).includes(target.account);
    if (isFriend) return `${getName(target)} is already your friend`;
    if (refusals.isRecent(ws, target)) return `${getName(target)} has just declined`;
    const pending = requests.get(target.playerId);
    return pending && !isLapsed(pending) ? `${getName(target)} is still answering a request` : null;
  }

  // Who asked this player, which uses the request up; null, and they are told, when there is none any more.
  function takeAsker(ws) {
    const asker = requests.get(ws.playerId)?.from;
    requests.delete(ws.playerId);
    if (asker?.readyState === 1 && asker.account) return asker;
    sendNote(ws, 'That request has lapsed');
    return null;
  }

  function decline(ws) {
    const asker = takeAsker(ws);
    if (!asker) return;
    refusals.add(asker, ws);
    sendNote(asker, `${getName(ws)} declined your friend request`);
  }

  function accept(ws) {
    const asker = takeAsker(ws);
    if (!asker) return;
    if (accounts.befriend(ws.account, asker.account, MOST_FRIENDS) === 'full') {
      sendNote(ws, `A friends list holds ${MOST_FRIENDS}`);
      return;
    }
    list.forget(ws.account);
    list.forget(asker.account);
    welcomeFriend(ws, asker);
    welcomeFriend(asker, ws);
  }

  function welcomeFriend(ws, friend) {
    sendNote(ws, `You and ${getName(friend)} are now friends`);
    list.send(ws);
  }

  return {
    ask,
    accept,
    decline,
    forget: ws => requests.delete(ws.playerId),
    dropLapsed() {
      refusals.dropLapsed();
      for (const [playerId, request] of requests) {
        if (isLapsed(request)) requests.delete(playerId);
      }
    },
  };
}
