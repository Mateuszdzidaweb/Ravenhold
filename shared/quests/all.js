// Every quest of Act 1, "Smoke over Ravenhold" (levels 1-19):
// - The main story (story/, `main`): one unbroken chain, each mission sending you on to somebody at a new place, so
//   that it walks you across the map region by region.
// - Side missions (side/, `side`): short arcs, from the town's old hands and the people out in the regions.
// - Deeds (../deeds.js, `deed`): side quests with only a number to reach, which start and pay out by themselves.
//
// A quest:
//   from, to         who offers it and who it is handed in to (people.js); without `to` it completes by itself
//   after, level     the quests to finish first (one, or a list), and the level to be
//   auto             it starts by itself
//   at               where a side mission is given
//   offer, active, turnIn   what they say: offering it, while it is under way, and as it is handed in
//   next             where the story goes on: shown when it is handed in, in the journal and on the maps
//   steps            done in order
//   reward           xp, gold;  mats: { scrap, gstone };  passive: passive points;  stats: a bonus for good;
//                    items: { slot, rarity, lvl }, { weapon: true, rarity, lvl } (a weapon for your class),
//                    { potion, qty } or { stone, qty }. Never a Legendary: those come from the world. Every quest pays
//                    gold and an item, unless it pays in stats.
//
// A step has a `text` for the tracker, a `hint` that says how, and a `type`:
//   kill      { kinds, goal }              any creature, without kinds
//   loot      { kinds, chance, item, goal }   creatures of these kinds may drop a quest item
//   collect   { spots, item, lore, zone }  things lying at these spots; lore: what each reveals; zone 'home': your house
//   reach     { x, z, r, place, lore, zone }   go to a place; lore: what you find there
//   talk      { npc, say }
//   escort    { npc, path, hp }            walk someone safely along a path
//   dungeon   { ev, dk, goal }             ev: 'enter', 'boss', and in the glacier 'icewall' or 'rune'; dk: 'glacier'
//                                          (when left out), 'cave' or 'any'
//   chest     { goal, region, kind }       kind 'iron': the raiders' war chests
//   stone     { goal, dk }                 break Rift Stones, inside that dungeon if given
//   way       { id }                       light that waystone;  travel: use one
//   tut       { k }                        a control: 'hold', 'zoom', 'turn', 'map' and 'journal' are reported by the
//                                          client, 'roll', 'portal' and 'pickup' are seen by the server
//   buy, sell, salvage, forge, craft { goal }   at the vendors and the forge; craft: use a crafting stone
//   arms      { goal }                     hand gear over to the armoury (../armoury.js)
//   home, stash { goal }                   step into your house; put things in your stash
//   equip, learn, bind, cast, potion, passive { goal }
// `give` on a step is handed over as it begins, so that a forge or craft step can always be done: { forge: n } the
// materials for n forgings of your weapon, { items: [{ stone, qty }] } crafting stones. The materials come off the
// reward's (questMats); a quest that gives stones lists fewer in its reward by hand.
import { DEEDS } from '../deeds.js';
import { HALDANE_FARM } from './side/haldane-farm.js';
import { RAVENHOLD } from './side/ravenhold.js';
import { STILLMERE } from './side/stillmere.js';
import { WATCH_POST } from './side/watch-post.js';
import { WOLFWOOD } from './side/wolfwood.js';
import { BRANNOC } from './story/brannoc.js';
import { FROZEN_HOST } from './story/frozen-host.js';
import { LANDFALL } from './story/landfall.js';
import { OLD_ROAD } from './story/old-road.js';
import { SOUTHERN_FIELDS } from './story/southern-fields.js';

// Saves from before the quests were rebuilt are caught up as they load (sim/players/restore/progress.js).
export const QUEST_VERSION = 3;

// In this order in the journal and on the quest page.
export const QUESTS = {
  ...LANDFALL,
  ...SOUTHERN_FIELDS,
  ...OLD_ROAD,
  ...BRANNOC,
  ...FROZEN_HOST,
  ...RAVENHOLD,
  ...HALDANE_FARM,
  ...STILLMERE,
  ...WOLFWOOD,
  ...WATCH_POST,
  ...DEEDS,
};

export const ACT1 = Object.keys(QUESTS);
export const MAIN = ACT1.filter(id => QUESTS[id].main);
export const SIDE = ACT1.filter(id => QUESTS[id].side);
