// The stash (its rules are in shared/items.js). Each player is attached to their owner's after addPlayer: an account's
// ('a:<user>') is one object shared by its characters, a guest has their own ('g:<key>'). Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { cleanStash } from '../../items.js';

export class StashPart {
  attachStash(player, owner, data) {
    let stash = this.stashes.get(owner);
    if (!stash) {
      stash = cleanStash(data);
      this.stashes.set(owner, stash);
    }
    player.stashOwner = owner;
    player.stashSent = 0;
    return stash;
  }

  stashOf(player) {
    return this.stashes.get(player?.stashOwner) || null;
  }

  // `ver` has it sent again (privateFor), and the event has it saved. The event never names the owner: events go to
  // everyone, and a guest's owner holds their save key.
  stashChanged(player) {
    const stash = this.stashOf(player);
    if (!stash) return;
    stash.ver++;
    this.events.push({ e: 'stash', id: player.id });
  }
}
