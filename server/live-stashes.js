// The stashes of who is playing (channels.stashes: owner -> stash), read from and written to the database
// (server/stashes.js). An account's stash is shared by its characters; a guest character has its own.
import { cleanStash, STASH_SIZE, STASH_TABS } from '../shared/items.js';

const isEmpty = stash => !stash.tabs.some(tab => tab.some(Boolean));
const addTab = stash => stash.tabs.push(new Array(STASH_SIZE).fill(null));

export function createLiveStashes({ channels, db, store }) {
  const live = channels.stashes;

  // `ver` counts a stash's changes, `saved` is the count when it was last written
  function save(owner) {
    const stash = live.get(owner);
    if (!stash || stash.saved === stash.ver) return;
    store.save(owner, stash);
    stash.saved = stash.ver;
  }

  return {
    save,

    ownerOf(account, key) {
      if (account) return `a:${account.user.toLowerCase()}`;
      return key ? `g:${key}` : null;
    },

    saveAll() {
      for (const owner of live.keys()) {
        save(owner);
      }
    },

    // Gives a player who just came in their stash, from memory when another of its characters is on.
    attach(sim, player, owner) {
      sim.attachStash(player, owner, live.has(owner) ? null : store.load(owner));
    },

    // Out of memory once no character of its owner is on, in any channel (each Sim only sees its own players).
    release(owner) {
      const inUse = channels.list.some(({ clients }) => [...clients].some(ws => ws.stashOwner === owner));
      if (!inUse) live.delete(owner);
    },

    // A guest joins an account: what is in its stash goes into the account's, with as many tabs as the guest had
    // bought. What still doesn't fit stays in the guest's.
    move(from, to) {
      const source = live.get(from) || loadSaved(from);
      if (!source || isEmpty(source)) return;
      const target = live.get(to) || cleanStash(store.load(to));
      while (target.tabs.length < Math.min(STASH_TABS, source.tabs.length)) {
        addTab(target);
      }
      moveItems(source, target);
      source.ver++;
      target.ver++;
      db.tx(() => {
        store.save(to, target);
        target.saved = target.ver;
        if (isEmpty(source)) {
          store.remove(from);
        } else {
          store.save(from, source);
          source.saved = source.ver;
        }
      });
    },
  };

  function loadSaved(owner) {
    const saved = store.load(owner);
    return saved && cleanStash(saved);
  }
}

function moveItems(source, target) {
  for (const tab of source.tabs) {
    for (let slot = 0; slot < tab.length; slot++) {
      if (!tab[slot]) continue;
      const targetTab = findTabWithRoom(target);
      if (!targetTab) return;
      targetTab[targetTab.indexOf(null)] = tab[slot];
      tab[slot] = null;
    }
  }
}

// A new tab, free, when the others are full; undefined when there can't be more.
function findTabWithRoom(stash) {
  const withRoom = stash.tabs.find(tab => tab.includes(null));
  if (withRoom || stash.tabs.length >= STASH_TABS) return withRoom;
  addTab(stash);
  return stash.tabs.at(-1);
}
