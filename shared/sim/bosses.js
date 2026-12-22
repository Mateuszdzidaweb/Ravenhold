// The creatures whose fight has a script of its own: bosses, guardians, and those that shoot from afar. Each function
// returns whether the creature acted this tick; if not, it walks up and swings like any other (creature-tick.js).
import { fightAsWarden } from './bosses/bridge-warden.js';
import { fightAsCandlewarden } from './bosses/candlewarden.js';
import { fightAsColossus } from './bosses/colossus.js';
import { fightAsMatron } from './bosses/crystal-matron.js';
import { fightAsHollowKing } from './bosses/hollow-king.js';
import { fightAsHerald } from './bosses/pale-herald.js';
import { fightFromAfar } from './bosses/shooters.js';

export const SCRIPTED_FIGHTS = {
  candle_wraith: fightAsCandlewarden,
  rime_caster: fightFromAfar,
  skeleton_archer: fightFromAfar,
  hollow_king: fightAsHollowKing,
  frost_colossus: fightAsColossus,
  crystal_matron: fightAsMatron,
  bridge_warden: fightAsWarden,
  pale_herald: fightAsHerald,
};
