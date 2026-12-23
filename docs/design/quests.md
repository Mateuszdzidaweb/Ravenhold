# Ravenhold design: Quests

The quest system and Act 1's questline (the full text is generated into `quest.md` and `docs/act1-quests.html` by `npm run quests:md` / `quests:page`). Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 4.8 Quests
- **The rules:** a quest is offered by a person (or starts by itself) once the quests before it are done and you are its level; its steps are done in order; you hand it in to someone (or it completes by itself). The server counts everything and pays the reward; the client only shows progress. All in `shared/quests.js` (the data and the step types) and `shared/sim/quests.js` (`qEvent`, `qAdvance`, `completeQuest`).
- **Writing:** short, practical, weary lines. No exposition dumps. At most three lines per dialogue step.
- **Checked by playing it:** `npm run check:quests` plays the whole act through the real game rules (walking, talking, killing, looting, chests, Rift Stones, the forge, the stash, both dungeons, escorts) and checks every person, item spot and escort path is reachable. It also checks the item spots inside your house on the house's own walking grid.
- **What a step hands over (16 Dec 2026, a playtest of all seven builds: two bots were stuck at "Have your weapon fire-forged" with no Golden Stone):** a step may have `give` (`stepGift` in `shared/quests.js`, `Sim.giveStep`): `{forge: n}` the Iron Scrap and Golden Stones for n forgings of the weapon you wear, worked out as the step begins; `{items: [{stone, qty}]}` crafting stones. Given once (`qstate.gave`, saved; a character already on such a step gets it at the next login). What was handed over comes off the end reward's mats (`questMats`, shown in the dialogue and journal), and the stones are listed one fewer in the reward, so the total stays the same. Used by Fire Against the Ice (its forge step) and Wyrd Work (a Wyrdstone, which works on any gear in one move, and scrap for its two forgings).

## Act 1 as one story (15 Dec 2026, QUEST_VERSION 3)

The user: "there should be a main storyline [...] it should move the player around the world, help the player discover the world and map, and carry the player through the game from mission to mission." Their choices: rework the existing story (same people and lore), reuse existing models for the enemies, and catch old characters up by level.

**The shape:**
- **Main story: 25 missions, levels 1–19** (`MAIN` in `shared/quests/all.js`, each `main: true`). One unbroken chain: each mission's `after` is the one before, and each ends with a `next:` line naming where the story goes (shown on the turn-in, in the log, in the tracker and the journal). Missions end by sending you on to a person at a new place, so the story walks you across the map: the town and Gate Meadow (Chapter I), Haldane Farm and the burned hamlet (II), the watch post on the old road, the Wolfwood and the Black Mire (III), the old battlefield, the Old Den and the Warcamp (IV), the ruined shrine, the wardens' graveyard and the glacier (V).
- **Teaching:** the first six missions (levels 1–3) teach every basic mechanic in play: walking and the camera, talking, gear, fighting, potions, rolling, picking up loot (a Normal item falls at your feet when that step begins, so it never waits on a drop), skills and the hotbar, the map and journal, the house and stash, passives, selling, buying, salvage, the forge. Then chests (VII), the first waystone (VIII), travel (IX), Rift Stones, the dungeon and the town portal (XIV).
- **Side missions: 27** (`SIDE`, each `side: true` with `at`, the place they are given), mostly from people out in the regions. Optional: they never block the story.
- **The bounty board** stays as it was (repeatable work).
- **Quest experience** still adds up to about 17,000 over the act (`XQ = 0.29`), as before the rebuild.

**The main story:**
**Chapter I · Landfall**
- **Landfall** (L1, by itself): Walk to the harbourmaster on the quay; Hold the button to keep walking; Zoom in and out; Turn the camera; Speak with Harbourmaster Wend.
- **Dressed for the Road** (L1, Harbourmaster Wend): Put on the cap; Open the map; Go to the east gate.
- **Howls at the Gate** (L1, Captain Edda Hale): Wolves slain in Gate Meadow; Drink a healing potion; Roll out of the way; Pick up what the wolves dropped.
- **A Point to Spend** (L2, Captain Edda Hale): Learn or improve a skill; Put a skill on your hotbar; Use your skills in a fight.
- **A Roof Over Your Head** (L2, Ysolde Marr): Open your house; Read the letter on the table; Put an item in your stash; Spend a passive point.
- **Provisions** (L3, Captain Edda Hale): Sell an item you do not need; Buy something from a vendor; Items salvaged at Oswin's; Forge an item at the anvil; Open your journal.
- **The Silent Farm** (L4, Captain Edda Hale): Chests opened in the wilds; Reach Haldane Farm.

**Chapter II · The Southern Fields**
- **Goblins in the Barn** (L4, Abel Haldane): Goblins slain round the farm; Gristle slain; Light the farm's waystone.
- **Ash and Bells** (L5, Abel Haldane): The risen dead put down; The Bell-ringer silenced; Search the bell-ringer's ruin; Break a Rift Stone; Travel to Ravenhold by waystone.
- **Stones That Bleed** (L6, Orla Venn): Ask Brother Aldous about the cold; Break another Rift Stone; Go to the watch post on the old road.

**Chapter III · The Old Road**
- **The Drowned Cargo** (L7, Sergeant Pell): Marauders slain on the old road; Crates taken from the raiders' wagons; Light the watch post's waystone.
- **Whose Mark?** (L8, Sergeant Pell): Ask Ysolde Marr whose mark it is; Ask Corin Vael about the crates; Find Gerrit the woodcutter in the Wolfwood.
- **The Woodcutter's Warning** (L8, Gerrit the Woodcutter): Hollow Cultists slain at the Black Mire; Mother Mire slain; Search the cultists' altar.
- **Into the Hollow Deep** (L9, Gerrit the Woodcutter): Find the cave in the northern hills; Enter the Hollow Deep; Break the Rift Stone in the deep; Defeat the Hollow King; Open a town portal home.
- **The Clerk's Ledger** (L10, Captain Edda Hale): Find the hidden ledger; Confront Corin Vael; Tell Wend before the hearing.

**Chapter IV · Brannoc**
- **Tamsin's Brother** (L11, Tamsin Reed): Find Wil's journal pages; Cave wolves slain at the Old Den.
- **The Battle of the Ridge** (L12, Brother Aldous): Walk the old battlefield; A Grave Knight laid to rest; Find the cairn on Frostfang Ridge; Search the foot of the cairn.
- **Eyes on the Warcamp** (L13, Tamsin Reed): Escort Tamsin from the watch post to the lookout; A raiders' war chest opened.
- **Wil's Last Letter** (L14, Tamsin Reed): Brannoc's captains slain; Search the cage at the warcamp.
- **Brannoc's End** (L15, Captain Edda Hale): Warlord Brannoc slain; Search Brannoc's tent; Show the letter to Brother Aldous; Show the letter to Orla Venn.

**Chapter V · The Frozen Host**
- **The Last Warden** (L16, The Hooded Sentinel): Go to the ruined shrine in the Northern Hills; Read the oath on the shrine wall; Light the shrine's waystone.
- **Graves That Breathe** (L16, The Hooded Sentinel): Pale Cultists slain in the old graveyard; The Grave Herald slain; Take the banner from the mausoleum.
- **Fire Against the Ice** (L17, Orla Venn): Rift Stones broken; Golems slain at the glacier's mouth; Have your weapon fire-forged at the anvil.
- **The Frozen Host** (L18, Captain Edda Hale): Enter Frostfang Glacier; Melt the Ice Wall; Frost Runes taken; Defeat the Glacial Colossus.
- **The Raven Returns** (L19, Harbourmaster Wend): Tell Brother Aldous; Tell Abel Haldane at the farm; Tell Tamsin; Meet Wend at the end of the pier.

- **Ravenhold:** The Drowned Raven (Harbourmaster Wend, L3); Father's Strongboxes (Jory, L4); Old Fenn's Last Run (Old Fenn, L5); Pelts for Hesk (Hesk the Tanner, L5); The Ninth Banner (Brother Aldous, L6); An Empty Armoury (Captain Edda Hale, L5); The White Leader (Captain Edda Hale, L7); Sickness in the Hollow (Brother Aldous, L9); Moonwort for the Sick (Brother Aldous, L10); What the Hollow Remembers (Hesk the Tanner, L10); Wyrd Work (Bram, L8); Stones Across the Wilds (Orla Venn, L11); White Fangs (Tamsin Reed, L11); The Burnt Wood (Captain Edda Hale, L12); Raider Iron (Captain Edda Hale, L13); The Stormhide (Tamsin Reed, L14); The Stolen Carts (Jory, L15).
- **Haldane Farm:** The Bear in the Barley (Marta Haldane, L5); The Drowned Calf (Marta Haldane, L6); The Stolen Millstone (Marta Haldane, L7).
- **Stillmere:** Old Nan's Nets (Old Nan, L4); Something in the Mere (Old Nan, L6); What the Mere Gave Back (Old Nan, L7).
- **The Wolfwood:** Bears in the Bracken (Gerrit the Woodcutter, L7); The Clawed Trees (Gerrit the Woodcutter, L8); Timber for the Post (Gerrit the Woodcutter, L9).
- **The Watch Post:** Orders in Blood (Sergeant Pell, L8); The Missing Patrol (Sergeant Pell, L10).

**New people** (existing figures, no new models): Abel Haldane (labourer figure) and Marta Haldane (townswoman) at the farm, Sergeant Pell (the code-built guard) at the watch post, Gerrit the woodcutter (townsman) at his hut, Old Nan (townswoman) at the Fisherman's Hut by Stillmere. The Hooded Sentinel finally has a mission (Chapter V). Voices in `CAST` (`src/audio/voice.js`).

**New kinds of step:** `way` (light a waystone; counts at once if it's already lit), `travel` (use one), `tut` `pickup` (pick anything up).

## Outposts and waystones (15 Dec 2026; `shared/waystones.js`)
Haldane Farm, the watch post on Marauders' Road and the ruined shrine become outposts as the story reaches them. Each has:
- **A waystone:** a tapered standing stone built in code (`src/main.js`: shared geometry, two materials, no lights) whose rune glows blue once lit. Walk within 3.2 m to light it (`wayTouch`, four times a second with the reach checks; saved in `p.flags.ways`, sent in your snapshot). Click any lit stone (within 3.6 m) to open the travel window (`renderWays` in `src/ui/game-ui.js`) and travel to the town's stone (in the main street inside the east gate, always lit) or any other you have lit (`wayTravel`): refused within 4 s of being hurt; you land on open ground just south of the stone (`wayLanding`); whatever was chasing you loses you.
- **Waking there:** when you fall in town's wilds you wake at the nearest lit outpost stone if it is nearer than the town square (`wakeWay`, the respawn in `shared/sim/waking.js`). Not after dying in a dungeon.
- **A trader:** Wenna the farm's cook (potions) at the farm, Quartermaster Rusk (the smith's gear stock) at the watch post, Brother Cole the pilgrim (potions) below the shrine (`VENDORS` in `shared/world.js`).
- **On the maps:** a waystone icon on the world map and a dot on the minimap, blue when lit, grey when not.

## Markers and journal (15 Dec 2026)
- **Gold for the story, silver for side missions:** the minimap's diamonds and arrows and the world map's rings (`questTargets` marks each target `main`). Between story missions, `questTargets` points at the next mission's giver once it's offered.
- **Tracker:** the tracked mission first, then the story's, then the side missions; between story missions it shows the next one ("Speak with ..." or "Reach level N") with the last mission's `next` line.
- **Journal (Dark fantasy):** "Main story" (its current mission, or the next one and where to find it), "Side missions" under way, "Side missions available" and "Completed". Each mission's banner says Main story or Side mission and where.

## Old characters (15 Dec 2026, QUEST_VERSION 3)
A save from before the rebuild (`qv` not 3) keeps its house and stash, gold and gear; every mission (main or side) below the character's level counts as done, and missions under way start afresh, since their steps changed (`restore` in `shared/sim/players.js`). The waystone of any finished mission with a `way` step is lit. On a copy of the user's database: the level 53, 37, 30 and 25 characters had everything done and all three stones lit; the level 16 archer picks up at "The Hooded Sentinel"; level 11 at "Tamsin's Brother".

The previous questline (40 quests, 18 Nov 2026, QUEST_VERSION 2) is in git history.

## Counting side quests, the "deeds" (18 Dec 2026; `shared/deeds.js`)
The user: "some side quest that come up at some point at act 1 for example open x chests, destroy x stones, kill x monsters". Ten of them, in four lines. Each starts by itself once its level is reached and the quest before it is done, counts while you play, and pays the moment the number is reached: nobody to talk to at either end.

| Line | Quests (level) | Goals |
| --- | --- | --- |
| Monsters | Fewer Teeth (3), The Long Cull (8), Nothing Left to Howl (13) | 50, 150, 300 kills of anything |
| Chests | Finders, Keepers (5), Dead Men's Savings (9), Every Lock in the Valley (14) | 5, 10, 15 |
| Rift Stones | Cracks in the Ground (7), Breaker of Stones (11), Silence the Rift (16) | 3, 6, 10 |
| Dungeons | Back into the Dark (11) | 3 cleared, either dungeon |

- **Rewards:** gold (about 8,200 in all), a piece of gear or crafting stones, and a little XP: 1,250 for all ten, about 2% of an Act 1 run, so the levelling curve stays as it was. Never Legendary.
- **What counts:** a monster is anything that fights (not a Rift Stone or a barrel). In a party every member near gets the kill; a chest or a stone counts for the one who opened or broke it. A dungeon counts once per clear, when its boss dies.
- **On screen:** one message for several that start together, 2.6 s after the one before it (`src/game/deed-notes.js`). The tracker shows the two nearest to done, under the story, the side missions and the contracts, and none inside a dungeon, where the dungeon's own objectives need the room. The log gets a line per step up to a goal of 20 and about ten lines in all for a larger one.
- **Old characters** past those levels start the first quest of each line at their next login, from 0.
- **Checked:** `npm run check:deeds` (every goal, reward, order and counting rule), the bot (an Act 1 run of 140 minutes finished the three monster quests and the first of the chests and stones without looking for any), and by hand in the test browser.

## An Empty Armoury (18 Dec 2026; `shared/armoury.js`, `shared/sim/armoury.js`, `src/ui/armoury.js`)
The user: "the town is lack of armory and the player need to help", 50 weapons and 50 pieces of armour, by type, for some XP and 5% movement speed for ever. Captain Hale gives it from level 5, after "Provisions".

- **What she wants:** 10 each of ten types. Weapons: one-handed swords, two-handed swords, hammers, bows, crossbows. Armour: helmets, body armour, gloves, boots, shields (the warrior's and the archer's kind both count).
- **What counts:** Normal, Rare and Unique pieces from the bag. Never Legendary, set or forged pieces, and never worn gear.
- **Handing over:** in any number of trips, as the bag holds 40. The conversation window shows each type's count and the pieces in your bag that count. Normal ones start out chosen, Rare and Unique ones do not. Bulk selection skips Unique gear; a click changes that. The client sends `{t: 'arms', uids}`; the server takes only what is in the bag, still missing, and within 5 m of her.
- **The missing types:** a class finds few of the other class's weapons (about 3 of each per 1,000 kills). While the quest is under way, raiders, goblins, cultists and the risen dead each have a 20% chance to drop a Normal piece of a type still missing, counting what is in your bag. It is yours alone, like all loot.
- **Pace** (simulated, the wilds' mix of creatures, 60 runs a class): about 1,000 kills for an archer and 900 for a warrior, roughly all of Act 1 (986). Without the extra drops it was 4,700 and 4,000. Hunting raiders is quicker.
- **Reward:** 960 XP and +5% Movement Speed for good. The bonus is not stored: `lastingStats` in `shared/quests/rewards.js` reads it from the finished quests each time the stats are worked out, so it can't be lost or counted twice. Any quest can give one with `reward.stats`. It adds to the Movement Speed from boots and passives.
- **On screen:** the tracker shows weapons and armour apart. The light over Hale and her marker on the maps come on only while you carry something she needs, and the tooltip of such an item says so. The bonus is named in the reward, the Move speed tooltip and the Leaderboard window's statistics.
- **Old characters** have it still to do, whatever their level.
- **Checked:** `npm run check:armoury`, and by hand in the test browser from the offer to the bonus after logging in again. The bot skips it.

## Rewards
Gold, XP, potions and gear as now, plus crafting stones and materials. Items Normal → Rare → Unique (Unique only on the big story beats and the dungeons). **Never Legendary** (the old "Smoke Clears" Legendary necklace becomes Unique). Quest XP (`X(level, size)` in `shared/quests.js`) adds up to 35% of the experience from level 1 to 19; fighting is the rest. A first pass gave 88%, far too fast.

## Your house
New characters can't enter it until "A Roof Over Your Head" (level 3); the door says "Locked: the town clerk holds the key." The minimap and world map only mark it once it's yours.

## How it works in the game
- **The controls tutorial:** the client tells the server when a quest step is waiting for one of these and you do it (`reportControlUsed` in `src/game/tutorial.js`, at most once every 1.5 s): holding the button to walk (0.9 s), rolling the wheel, dragging with the wheel held (60 px), opening the map (M, the minimap) or the journal (J, the tracker, the Quests button). Rolling and opening a town portal are seen by the server itself.
- **Your house:** the door refuses a new character ("Locked. Ysolde Marr, the town clerk, holds the key") until "A Roof Over Your Head" is accepted (`hasHome` in `shared/quests/progress.js`); the minimap's and world map's house markers appear at the same time. Marsh's letter lies inside the house (collect steps can take `zone: 'home'`).
- **Rewards on screen:** crafting stones show their own picture in the dialogue and the journal; Iron Scrap and Golden Stones show as a line (dialogue) or chips (journal), and a log line when you get them.
- **Markers:** the house door for the house steps, Mira for buying and selling, Oswin for salvage and the forge, the region for chests in a region, and the Hollow Deep's mouth for entering it.

## The bounty board (26 Nov 2026; `shared/bounty.js`, `shared/sim/bounty.js`, the window in `src/ui/game-ui/boards.js`)
The user: "give the player a bigger purpose for killing the monsters". A notice board on the open ground just inside the east gate, south of it (`VENDORS` kind `board` at 31, 8.2, facing south, towards the camera; built in `src/render/world/clutter/bounty-board.js`; solid and on the minimap through a `board` prop in `shared/maps/town.json`; clicked like a vendor) posts **three contracts a day for each character**, rolled at dawn (`bountyDay`: the day number turns at 6:00 of the 40-minute day) from a seed of the name, the day and the level, so a reconnect shows the same board.
- **The three** (`rollContracts`, `CONTRACTS`): a **cull** (kill 8 + level/3 of a kind, at most 14), a **big beast** (one captain, pack leader, cave or storm bear, or two dire wolves or bears; one of anything below level 4) and a **hunt** (a named creature: `names` per kind, "Wanted: Greymaw"). The cull and the hunt take kinds that live at your level (their spawn levels hold it) when there are any, else within 2 levels; the beast within 3; above the wilds' top level the nearest kinds (wild creatures scale to you anyway). The three are of different kinds when the wilds allow it; otherwise a kill counts for every contract of its kind. Never a boss.
- **The hunted creature** is spawned when the contract is taken, at one of its kind's spawn points nearest your level (`sx, sz`), a level above you (`up: 1`, like an elite) with ×2.5 life and ×1.3 damage (`BOUNTY.hunt`, applied in `setLevel`), its name on its label (`huntName`, kept through `resetEnemy`) and marked on the map (`me.hunt`: its position each snapshot). Only the holder's kill counts; killed by anyone else it comes back like any wild creature. It is removed when the contract is dropped or the player logs out, and spawned again when a save with the hunt loads.
- **Progress**: `bountyKill` in the kill block (combat/kills.js); the hunted creature doesn't count as one of its kind. Events `bountytake`, `bountyprog`, `bountydone` (toast: claim it at the board), `bountyclaim`, `bountydrop`, `bountynew` (dawn, while you are on).
- **The pay** (`rw`, claimed at the board; paid with the quest events, so the log and the floating numbers are the same): gold `G(level, 1.2 / 1.6 / 2)` and experience `X(level, 0.25 / 0.3 / 0.4)` (quests.js' curves: at level 5, 85 / 110 / 140 gold and 80 / 95 / 130 experience), plus 3 + level/4 Iron Scrap (cull), a Golden Stone (beast) or a Rare piece of your class's gear at the contract's level, 15% Unique (hunt).
- **Rules**: up to three contracts held at once, one hunt among them; take and claim within 4.5 m of the board (`deny` otherwise); abandon from anywhere. Taken contracts survive dawn; posted ones are replaced. **Saved** as ids and progress only (`bounty`: `day`, `lvl`, `posted` ids, `taken` {id, lvl, got, done}, `done` count) and regenerated from the seed on load (`bountyRestore`), so a save cannot carry made-up contracts or rewards.
- **On screen**: the tracker lists your contracts under the quests (`questRows` in `src/ui/quest-tracker.js`); the minimap and world map mark the region (cull, beast), the creature (hunt) or the board (fulfilled) through `questTargets`; the world map leaves the board out of the traders; the guide has a Bounties card. `npm run check:bounty` plays the three kinds of contract through the Sim, the save, dawn, dropping and logging out.
