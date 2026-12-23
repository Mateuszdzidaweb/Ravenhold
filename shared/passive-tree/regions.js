// The regions of the passive tree. Each has:
//   key         starts its nodes' ids: saved characters have them, so it must never change
//   name, col   as the map shows it
//   attr        the attribute its attribute nodes give unless the player picks another
//   ang         the way its road leaves the medallion, in degrees, clockwise from the right (Fortune has none)
//   small       the bonuses of its small nodes, in turn
//   notables, playstyles, keystones: its named nodes, { name, desc?, ...stats }. Their ids come from their names.
import { DEX_INT } from './regions/dex-int.js';
import { DEXTERITY } from './regions/dexterity.js';
import { FORTUNE } from './regions/fortune.js';
import { INT_STR } from './regions/int-str.js';
import { INTELLIGENCE } from './regions/intelligence.js';
import { STR_DEX } from './regions/str-dex.js';
import { STRENGTH } from './regions/strength.js';

// Clockwise from the top: neighbours here are neighbours on the map.
export const REGIONS = [INTELLIGENCE, DEX_INT, DEXTERITY, STR_DEX, STRENGTH, INT_STR];
export const ALL_REGIONS = [...REGIONS, FORTUNE]; // a node's `region` is its place in this list
