// Handing arms over to the town's armoury (shared/armoury.js), and the pieces armed creatures drop for it.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype.
import { armsToHand, armsTypeOf, carriedArms, countArms, isArmouryOpen, restoreArms } from '../armoury.js';
import { INV_SIZE } from './character.js';

export class ArmouryPart {
  // `uids` comes from the client: the pieces the player chose. Only what is in the bag and still missing is taken.
  handOverArms(player, uids) {
    if (!Array.isArray(uids)) return;
    const taken = armsToHand(player, uids.slice(0, INV_SIZE));
    if (taken.length === 0) {
      this.events.push({ e: 'deny', id: player.id, msg: 'Nothing there the armoury still needs' });
      return;
    }
    const progress = player.qstate.armoury;
    progress.arms ||= {};
    for (const item of taken) {
      const type = armsTypeOf(item);
      progress.arms[type] = (progress.arms[type] || 0) + 1;
      player.inv[player.inv.indexOf(item)] = null;
    }
    this.events.push({ e: 'arms', id: player.id, n: taken.length });
    this.qAdvance(player, 'armoury', taken.length);
  }

  // The quest's count is always the sum of its types, whatever the save says.
  restoreArmoury(player, saved) {
    if (!isArmouryOpen(player)) return;
    const progress = player.qstate.armoury;
    progress.arms = restoreArms(saved.arms);
    progress.n = countArms(progress.arms);
  }

  // What a dead creature leaves this player for the armoury, on top of its ordinary loot.
  armouryLoot(player, creature) {
    if (player.kind !== 'player' || creature.def.noLoot) return [];
    const item = carriedArms(player, creature);
    return item ? [{ item }] : [];
  }
}
