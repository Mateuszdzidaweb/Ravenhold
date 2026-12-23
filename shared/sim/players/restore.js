// Brings a saved character back. A save can be old or damaged, so nothing in it is trusted: each part keeps what is
// still valid and leaves the rest as it is for a new character. The order matters: later parts read earlier ones.
import { vendorStock } from '../../items.js';
import { masteries } from '../../skills.js';
import { restoreBelongings } from './restore/belongings.js';
import { restoreGems } from './restore/gems.js';
import { restorePassives } from './restore/passives.js';
import { restorePlace } from './restore/place.js';
import { restoreProgress } from './restore/progress.js';
import { toNumber } from './restore/read.js';
import { renameSkills, restorePaths, restoreSkills } from './restore/skills.js';

export function restoreCharacter(sim, player, oldSave) {
  const save = renameSkills(oldSave);
  restoreProgress(sim, player, save);
  restoreBelongings(player, save);
  sim.bountyRestore(player, save.bounty, toNumber);
  restoreSkills(player, save);
  restorePassives(player, save);
  restorePlace(sim, player, save.pos);
  restorePaths(player, save);
  restoreGems(player, save);
  player.mastery = masteries(player);
  const hasStock = Array.isArray(save.vendor) && save.vendor.length;
  player.vendor = hasStock ? save.vendor : vendorStock(player.level, player.cls);
}
