// Friends (docs/design/social.md): for accounts only, as a guest has no lasting name. The list is kept with both
// accounts (server/accounts/friendships.js) once a request is accepted; requests are only between players online.
// Joining a friend takes you to their channel past the cap (never past the hard ceiling), on the usual rules for
// changing channel (players/change-channel.js).
import { createFriendList } from './friends/friend-list.js';
import { createRequests } from './friends/requests.js';
import { sendNote } from './friends/note.js';

const REFRESH_EVERY = 3; // seconds

// `switchChannel(ws, channel, joinsFriend)` returns why not, or null.
export function createFriends({ accounts, channels, switchChannel }) {
  const list = createFriendList({ accounts, channels });
  const requests = createRequests({ accounts, channels, list });
  let seconds = 0;

  function remove(ws, message) {
    const user = toUser(message.user);
    if (!list.listFriends(ws.account).includes(user)) return;
    accounts.unfriend(ws.account, user);
    list.forget(ws.account);
    list.forget(user);
    list.send(ws);
    const friend = list.findOnline(user);
    if (friend) list.send(friend);
  }

  function join(ws, message) {
    const user = toUser(message.user);
    const friend = list.listFriends(ws.account).includes(user) && list.findOnline(user);
    if (!friend) {
      sendNote(ws, 'They are not online');
    } else if (friend.ch === ws.ch) {
      sendNote(ws, `You are already in channel ${friend.ch.n}`);
    } else {
      const reason = switchChannel(ws, friend.ch, true);
      if (reason) sendNote(ws, reason);
    }
  }

  const actions = { add: requests.ask, accept: requests.accept, decline: requests.decline, remove, join };

  return {
    handle(ws, message) {
      if (!ws.account) {
        sendNote(ws, 'Friends are for accounts: log in to keep a friends list');
      } else if (Object.hasOwn(actions, message.op)) {
        actions[message.op](ws, message);
      }
    },
    joined: list.comeOnline,
    left(ws) {
      requests.forget(ws);
      list.goOffline(ws);
    },
    // Once a second.
    tick() {
      requests.dropLapsed();
      seconds++;
      if (seconds % REFRESH_EVERY === 0) list.sendChanged();
    },
  };
}

const toUser = value => String(value || '').toLowerCase();
