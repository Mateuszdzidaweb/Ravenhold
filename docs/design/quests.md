# Ravenhold design: Quests

The quest system and Act 1's questline (the full text is generated into `quest.md` and `docs/act1-quests.html` by `npm run quests:md` / `quests:page`). Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 4.8 Quests
- **The rules:** a quest is offered by a person (or starts by itself) once the quests before it are done and you are its level; its steps are done in order; you hand it in to someone (or it completes by itself). The server counts everything and pays the reward; the client only shows progress. All in `shared/quests.js` (the data and the step types) and `shared/sim/quests.js` (`qEvent`, `qAdvance`, `completeQuest`).
- **Writing:** short, practical, weary lines. No exposition dumps. At most three lines per dialogue step.
- **Checked by playing it:** `npm run check:quests` plays the whole act through the real game rules (walking, talking, killing, looting, chests, Rift Stones, the forge, the stash, both dungeons, escorts) and checks every person, item spot and escort path is reachable. It also checks the item spots inside your house on the house's own walking grid.

## Act 1, rebuilt (18 Nov 2026, QUEST_VERSION 2)

**What changed:** 40 quests over levels 1–19 instead of 29 over 1–15, so roughly two new quests per level and never a pile on one level. More of them are long, with several steps and a story. Every major mechanic is taught by a quest in the first levels. Your house and stash are locked until their quest (level 3). No Legendary rewards: the best you can get is Unique.

The story stays the one the game already tells (the Drowning of Corvanne, the Ninth Banner, Corin Vael's debts, Wil Reed, Brannoc, the Pale King) and gains two threads: **the Rift Stones** (they have been splitting the earth since the storm that brought you in, and they lead north to the Pale King) and **your house** (the drowned merchant who owned it saw the crowned-V crates first).

## New people in town (models: Meshy, shapes shown to you before any texturing)

| Who | Where | Role |
|---|---|---|
| **Ysolde Marr**, town clerk | steps of the town hall | Deeds and the council: gives you the house; later Corin Vael's hearing |
| **Bram**, Oswin's apprentice | beside the smithy | Teaches salvage, the forge and crafting stones |
| **Orla Venn**, scholar from the capital | the well in the square | Studies the Rift Stones; her thread leads to the glacier |
| **Jory**, a carter's boy | by the east gate | Chests: his dead father's strongboxes, later Brannoc's war chests |
| **The Hooded Sentinel** (9 Dec 2026; the Meshy community's "Voidstorm Sentinel", fitted by `tools/blender_fit_humanoid.py`, its blue veins glowing a little) | by the town hall, west of Brother Aldous | None yet: one line when clicked. A stranger waiting for something to come over the ridge, for a quest later |

They have their own Meshy figures (`ysolde`, `bram`, `orla`, `jory`: shapes approved by the user, then textured, rigged and animated; `NPC_MODEL` in `src/main.js`, docs/design/world.md 4.6c).

## New kinds of quest step

- **Tutorial checks:** walk, hold to walk, zoom (wheel), turn and tilt the camera (hold the wheel), open the map (M) and journal (J), roll (Space), open a town portal (T).
- **Trade:** buy from a vendor, sell an item.
- **Oswin's:** salvage items, use the forge, use a crafting stone.
- **House:** enter your house, put an item in the stash.
- **Chests:** open n chests (optionally in one region, e.g. the Warcamp).
- **Rift Stones:** break n stones (optionally in one region, or in a dungeon).
- **Dungeons:** enter, defeat the boss, for the Hollow Deep as well as the glacier.
- **Places inside the house** (reach / pick up there), not just in town.
- **New rewards:** crafting stones, Iron Scrap and Golden Stones, besides gold, XP, gear and potions.

## The quests

*L = the level it opens at. Long quests (four steps or more) are marked ★.*

### Chapter I · Landfall (levels 1–4): learning the game
1. **Landfall** (starts by itself, L1) ★: walk to the gold beam on the quay; hold the button to keep walking; zoom in and out; turn the camera (hold the wheel and drag); speak with Harbourmaster Wend. *Reward: cap, 2 healing potions.*
2. **Dressed for the Road** (Wend, L1): put on the cap; open the map (M); go to the east gate; hand in to Captain Hale.
3. **Howls Beyond the Gate** (Hale, L1): kill 6 wolves at the carters' camp; drink a potion (Q); roll out of a bite (Space). *Weapon.*
4. **A Point to Spend** (by itself, L2): learn a skill, put it on the hotbar, use it 3 times.
5. **The Infirmary Shelf** (Brother Aldous, L2): buy a potion from Mira; sell something you don't need; bring word back to Aldous. *A belt (more potions on the bar).*
6. **A Roof Over Your Head** (Ysolde, L3) ★: the merchant Oren Marsh drowned on your ship; the council gives his empty house to a sword that stays. Collect the key at the town hall; open your house; read Marsh's last letter on the table (it mentions crates with a crowned V); put an item in the stash. *Unlocks your house and stash for good.*
7. **Lessons of the Road** (by itself, L3): spend a passive point.
8. **The Drowned Raven** (Wend, L3) ★ story: the well stone, Brother Aldous, the bell under the pier.

### Chapter II · The Carters' Road (levels 4–8): the wilds open up
9. **The Drowned Cargo** (Wend, L4) ★: find 5 crowned-V crates; show one to the clerk Ysolde (whose mark is it?); ask Corin Vael about it (he is too quick to say "not mine").
10. **Father's Strongboxes** (Jory, L4) ★ story: open 3 chests out in the wilds; find his father's marker at the carters' camp; bring Jory what was left.
11. **Old Fenn's Last Run** (Fenn, L5): escort.
12. **Scrap and Sparks** (Bram, L5) ★: salvage 2 items at Oswin's; take the scrap to the anvil and forge something; show Bram. *Iron Scrap, a Golden Stone, 2 Wyrdstones.*
13. **Pelts for Hesk** (Hesk, L5): 6 wolf pelts.
14. **Stones That Bleed** (Orla, L6) ★ story: break a Rift Stone; bring its cold to Brother Aldous; Orla's theory (they spread from the north). *Crafting stones.*
15. **The Bear in the Barley** (Hale, L6).
16. **The Ninth Banner** (Aldous, L6) ★ story: unchanged.
17. **The White Leader** (Hale, L7).
18. **Into the Hollow Deep** (Orla, L7) ★ long: the strongest pulse comes from under the northern hills. Reach the cave mouth; enter the Hollow Deep; break the Rift Stone inside; defeat the Hollow King; open a town portal (T) and come home. *A Unique weapon.*

### Chapter III · The Deep Wilds (levels 8–13): who is behind it
19. **Raiders on the Old Road** (Wend, L8): 8 marauders.
20. **Orders in Blood** (Hale, L9): 3 sealed letters.
21. **Tamsin's Brother** (Tamsin, L9) ★ story: Wil's four journal pages.
22. **Sickness in the Hollow** (Aldous, L9): 4 blight samples.
23. **Moonwort for the Sick** (Aldous, L10): 6 moonwort.
24. **What the Hollow Remembers** (Hesk, L10) ★ story: the mill, the rotroot sacks.
25. **The Clerk's Ledger** (Hale, L11) ★ long: find the hidden ledger; confront Corin Vael; take it to Ysolde for the council; Corin's hearing (Ysolde, Hale and Wend each have a say).
26. **White Fangs** (Tamsin, L11): 6 frost wolves.
27. **Stones Across the Wilds** (Orla, L11) ★: break 3 Rift Stones; one must be on Frostfang Ridge; Orla maps them: they point at the glacier.
28. **The Battle of the Ridge** (Hale, L12) ★ story: the cairn, the crown shard, Aldous.
29. **Eyes on the Warcamp** (Tamsin, L12): escort.
30. **Wyrd Work** (Bram, L12): use a crafting stone on your gear; forge twice. *Stones and materials.*

### Chapter IV · Brannoc (levels 13–17)
31. **The Burnt Wood** (Hale, L13): 3 ashen bears.
32. **Raider Iron** (Hale, L13): 5 bars of warcamp iron; Bram forges them for the garrison.
33. **The Stormhide** (Tamsin, L14).
34. **Wil's Last Letter** (Tamsin, L14) ★ story: the cage at the warcamp.
35. **The Stolen Carts** (Jory, L15) ★: Brannoc's men keep the carters' goods in war chests: open 2 iron-bound chests (they stand only in the raiders' camps, on the old road and in the Warcamp: only 16 of the map's 91 chest spots hold a chest at a time, so "two in the Warcamp" could have kept a player waiting; and the wilds now always keep at least two iron-bound chests standing, `placeWildChest`); bring Davin's tally to his marker; it names his killer.
36. **Brannoc's End** (Hale, L16) ★: kill the warlord; take the letter from his tent; bring the news to Wend.
37. **Smoke Clears** (Wend, L16) ★: show the pale seal to Aldous, Hale and Orla (it matches the stones).

### Chapter V · The Frozen Host (levels 17–19)
38. **Fire Against the Ice** (Orla, L17) ★: break 2 Rift Stones on Frostfang Ridge; 8 Frostfang wolves; Bram fire-forges your weapon (a forge attempt).
39. **The Frozen Host** (Hale, L18) ★ long: enter Frostfang Glacier, melt the Ice Wall, take the three Frost Runes, defeat the Glacial Colossus. *Unique weapon and necklace.*
40. **The Raven Returns** (Wend, L19) ★ epilogue: tell Aldous, Hesk and Tamsin; stand at the end of the pier: the raven circles the harbour again.

## Rewards
Gold, XP, potions and gear as now, plus crafting stones and materials. Items Normal → Rare → Unique (Unique only on the big story beats and the dungeons). **Never Legendary** (the old "Smoke Clears" Legendary necklace becomes Unique). Quest XP (`X(level, size)` in `shared/quests.js`) adds up to 35% of the experience from level 1 to 19; fighting is the rest. A first pass gave 88%, far too fast.

## Your house
New characters can't enter it until "A Roof Over Your Head" (level 3); the door says "Locked: the town clerk holds the key." The minimap and world map only mark it once it's yours.

## How it works in the game
- **The controls tutorial:** the client tells the server when a quest step is waiting for one of these and you do it (`tut()` in `src/main.js`, at most once every 1.5 s): holding the button to walk (0.9 s), rolling the wheel, dragging with the wheel held (60 px), opening the map (M, the minimap) or the journal (J, the tracker, the Quests button). Rolling and opening a town portal are seen by the server itself.
- **Your house:** the door refuses a new character ("Locked. Ysolde Marr, the town clerk, holds the key") until "A Roof Over Your Head" is accepted (`hasHome` in `shared/quests.js`); the minimap's and world map's house markers appear at the same time. Marsh's letter lies inside the house (collect steps can take `zone: 'home'`).
- **Old characters (the user's choice):** a save from before the rebuild (no `qv`) keeps its house and stash (`flags.home`), and every new quest below the character's level counts as done, so they pick the story up at their level (`Sim.restore`). Quests at or above their level start fresh.
- **Rewards on screen:** crafting stones show their own picture in the dialogue and the journal; Iron Scrap and Golden Stones show as a line (dialogue) or chips (journal), and a log line when you get them.
- **Markers:** the house door for the house steps, Mira for buying and selling, Oswin for salvage and the forge, the region for chests in a region, and the Hollow Deep's mouth for entering it.

## The bounty board (26 Nov 2026; `shared/bounty.js`, `shared/sim/bounty.js`, the window `renderBoard` in `src/ui/game-ui.js`)
The user: "give the player a bigger purpose for killing the monsters". A notice board on the open ground just inside the east gate, south of it (`VENDORS` kind `board` at 31, 8.2, facing south, towards the camera; built with the town's batch in `src/render/world.js`; solid and on the minimap through a `board` prop in `shared/maps/town.json`; clicked like a vendor) posts **three contracts a day for each character**, rolled at dawn (`bountyDay`: the day number turns at 6:00 of the 40-minute day) from a seed of the name, the day and the level, so a reconnect shows the same board.
- **The three** (`rollContracts`, `CONTRACTS`): a **cull** (kill 8 + level/3 of a kind, at most 14), a **big beast** (one captain, pack leader, cave or storm bear, or two dire wolves or bears; one of anything below level 4) and a **hunt** (a named creature: `names` per kind, "Wanted: Greymaw"). The cull and the hunt take kinds that live at your level (their spawn levels hold it) when there are any, else within 2 levels; the beast within 3; above the wilds' top level the nearest kinds (wild creatures scale to you anyway). The three are of different kinds when the wilds allow it; otherwise a kill counts for every contract of its kind. Never a boss.
- **The hunted creature** is spawned when the contract is taken, at one of its kind's spawn points nearest your level (`sx, sz`), a level above you (`up: 1`, like an elite) with ×2.5 life and ×1.3 damage (`BOUNTY.hunt`, applied in `setLevel`), its name on its label (`huntName`, kept through `resetEnemy`) and marked on the map (`me.hunt`: its position each snapshot). Only the holder's kill counts; killed by anyone else it comes back like any wild creature. It is removed when the contract is dropped or the player logs out, and spawned again when a save with the hunt loads.
- **Progress**: `bountyKill` in the kill block (combat.js); the hunted creature doesn't count as one of its kind. Events `bountytake`, `bountyprog`, `bountydone` (toast: claim it at the board), `bountyclaim`, `bountydrop`, `bountynew` (dawn, while you are on).
- **The pay** (`rw`, claimed at the board; paid with the quest events, so the log and the floating numbers are the same): gold `G(level, 1.2 / 1.6 / 2)` and experience `X(level, 0.25 / 0.3 / 0.4)` (quests.js' curves: at level 5, 85 / 110 / 140 gold and 80 / 95 / 130 experience), plus 3 + level/4 Iron Scrap (cull), a Golden Stone (beast) or a Rare piece of your class's gear at the contract's level, 15% Unique (hunt).
- **Rules**: up to three contracts held at once, one hunt among them; take and claim within 4.5 m of the board (`deny` otherwise); abandon from anywhere. Taken contracts survive dawn; posted ones are replaced. **Saved** as ids and progress only (`bounty`: `day`, `lvl`, `posted` ids, `taken` {id, lvl, got, done}, `done` count) and regenerated from the seed on load (`bountyRestore`), so a save cannot carry made-up contracts or rewards.
- **On screen**: the tracker lists your contracts under the quests (`questRows`); the minimap and world map mark the region (cull, beast), the creature (hunt) or the board (fulfilled) through `questTargets`; the world map leaves the board out of the traders; the guide has a Bounties card. `npm run check:bounty` plays the three kinds of contract through the Sim, the save, dawn, dropping and logging out.
