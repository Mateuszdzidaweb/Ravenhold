// The places a player's things can be in, as messages name them: the bag { c: 'inv', i: cell }, what they wear
// { c: 'eq', i: slot } and the stash { c: 'st', t: tab, i: cell }.
import { SLOTS, STASH_SIZE } from '../../items.js';
import { INV_SIZE } from '../character.js';

const isIndex = (value, length) => Number.isInteger(value) && value >= 0 && value < length;

// `stash` may be null.
export function createPlaces(player, stash) {
  return {
    isReal(place) {
      if (place?.c === 'inv') return isIndex(place.i, INV_SIZE);
      if (place?.c === 'eq') return SLOTS.includes(place.i);
      if (place?.c === 'st') return !!stash && isIndex(place.t, stash.tabs.length) && isIndex(place.i, STASH_SIZE);
      return false;
    },
    get({ c, i, t }) {
      if (c === 'inv') return player.inv[i];
      return c === 'eq' ? player.equip[i] : stash.tabs[t][i];
    },
    set({ c, i, t }, item) {
      if (c === 'inv') player.inv[i] = item;
      else if (c === 'eq') player.equip[i] = item;
      else stash.tabs[t][i] = item;
    },
  };
}
