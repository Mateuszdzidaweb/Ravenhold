# Ravenhold design: Items, loot and gold

Chests, slots, belts, potions, rarity, affixes, drops, vendors, Uniques, Legendaries, sets, quality, the stash and the loot filter. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 4.6 Items, loot and gold
- **Treasure chests (14 Nov 2026; rules in `shared/chests.js`, drawn by `src/render/chests.js`):** 16 stand in the wilds at a time, each beside a camp (a spot next to every pack of four or more, picked at random): a **Wooden Chest** by the wolves, an **Iron-bound Chest** in the bandit camps. Each run of the Hollow Deep hides four Iron-bound Chests in random chambers. Click one to walk over and open it; while a monster stands within 6 m it stays shut ("Guarded: clear the camp first"). The lid swings back with a burst of warm sparks, a latch, a clank and coins, and the loot spills on the ground in front of it for anyone to pick up. An opened chest goes after 25 s; in the wilds another appears at a different camp 8–12 minutes later (cave chests don't come back). Unopened chests glint now and then and show as gold boxes on the minimap.
  - **What's inside** (L = your level in the wilds, the run's level in the cave; your magic find and gold find count): a Wooden Chest holds 5–10 × L gold (about three kills' worth), one or two potions and an item 60% of the time (magic find +40, never Legendary). An Iron-bound Chest holds 12–20 × L gold (about an elite's), one to three potions, one item of at least Rare quality (magic find +60) and a 30% chance of a second. Item levels are L−1 to L+1, so a chest never gives gear above what the area drops. Over thousands of simulated openings, an Iron-bound Chest gives as much gold as an elite, a Rare or better every time, a Unique 7% of the time and a Legendary 0.3% (an elite: 25% Rare, 5.5% Unique, 0.3% Legendary); the Hollow King stays far richer.
  - The models are Meshy's (`chest_wood`, `chest_iron`), cut into a box and a lid hinged on its back edge by `tools/blender_chest.py`; the box gets a floor below the rim. The light that comes out was reworked the same day (it had been one flat lit rectangle): a soft oval pool of light on the chest's floor, pale gold in the middle and amber at the edges, a haze rising out of the opening that fades as it goes up and shimmers a little, and gold motes drifting up through it; it swells as the lid opens, flickers like a candle, and dies away over about seven seconds, as an emptied chest should. The scene's single flash light warms the ground and the lid for a moment as it opens. If the models are missing, a small built chest stands in.
- **Slots:** weapon, shield, helmet, body, gloves, boots, necklace, ring, belt. The bag holds 40 single-cell items.
- **Rings (19 Nov 2026; the user: a new ring item with Life and Mana per Hit, and maximum Life and Mana as base stats on necklaces and rings; `ring` in `BASES`, `implicitOf` and `isJewel` in `shared/items.js`):** one ring slot, for both classes. Names by tier: Iron Band, Copper Ring, Silver Ring, Gold Signet, Jewelled Ring.
  - **Base stats:** every necklace and ring has maximum Life and Mana of its own (`imp` on the base, at item level 1): a necklace 7 Life and 5 Mana, a ring 5 Life and 7 Mana. They grow like armour (+18% a level) and with rarity (the base multiplier), so a Rare at level 20 gives 32 / 23 (necklace) or 23 / 32 (ring), a Legendary at 40 gives 73 / 52. Oswin's forge raises them 5% a level, like the jewellery's affixes. They're worked out from the item's level and rarity, not stored, so necklaces found before have them too. Tooltips show them as base lines ("Maximum Life: +7"); the shop's table, the forge and "If you equip this" compare them.
  - **Affixes (`shared/maps/affixes.json`):** life, mana, frost and fire resistance, added and % damage, attack speed, crit chance and multiplier, life and mana regeneration, **Life per Hit**, **Mana per Hit**, item rarity, gold found, the three attributes and all attributes, and the four elemental damages (archers). Rarities, Unique name bonuses and the stones work as on any item ("Iron Band of the Watch" adds no armour: rings don't roll it). No hand-made Legendary or set uses the slot yet, so a ring is Legendary only when asked for by name (a test command).
  - **Drops:** a ring is one more base in the drop table, about as common as a necklace (about 1 drop in 11 for an archer); shops stock them under Accessories ("Finger").
  - **Character window (Dark fantasy):** the necklace and ring sit side by side at the top of the right column. The bag's Necklaces filter shows rings too ("Necklaces and rings"; there's no room for another button).
  - **Pictures:** `public/models/items/icons/archer/ring_r<0-3>.png`, one per rarity, matched to the necklaces (an iron band with a pale stone; gold with amber; silver, a blue gem and silver wings; copper-gold, an orange gem and flame-like wings), painted in code by `tools/paint-ring-icons.py` (no image credits). On the ground: a small band and its stone in the rarity's colour (two shared geometries in `src/game/loot.js`).
  - **Cost:** none measurable (`npm run perf`, archer, before → after with the weaker creatures too: town 1.83 → 1.75 ms, fighting 3.02 → 2.58 ms a frame at full speed, every budget passed).
- **Mana per Hit (19 Nov 2026; `manaOnHit` in `AFFIXES`):** "Gain X Mana per Hit": 1–2 at item level 1, growing 8% a level (3–5 at level 20). Like Life per Hit, every hit you land gives it, so a skill that hits several creatures gives it once for each; burning and poison don't. It rolls wherever Life per Hit does (swords, the hammer, bows, crossbows, gloves) and on necklaces and rings, which now roll Life per Hit too. The Character Stats panel shows "Life per hit" and "Mana per hit" when you have them. Tested: ten Power Shots at level 17 cost 46 mana without a 3-per-hit ring and 20 with it.
- **Belts (17 Nov 2026; `belt` in `BASES`, `BELT_AFFIXES` and `beltCap` in `shared/items.js`):** for both classes. The base gives a little armour (2.5 at item level 1, scaled like other armour, and forged like it). A belt rolls **only** its own three affixes, and they roll on nothing else (as shipped; the lists can be changed at `/editor/affixes`):
  - **+X to maximum Healing Potions** and **+X to maximum Mana Potions**: 1–2 at item level 1, growing 4% a level (Legendary at level 30: up to +6). The belt's slots hold that many more of the kind (Q and E show `n/<cap>`, the Stats panel shows "Potion belt").
  - **+X% increased Stamina Regeneration**: 8–16% at item level 1, multiplying the stamina refill (base 12 a second plus any flat Stamina regeneration).
  - A Normal belt rolls one of them (like every Normal item since 17 Nov 2026), Rare 2–3, Unique and Legendary all three. A Unique's name bonus is skipped when it isn't one of the three ("Rope Belt of the Watch" adds no armour affix). No hand-made Legendary or set uses the slot yet.
  - Taking a belt off keeps the potions you carry past the new limit until you drink them; you just can't pick up more. A save loaded without the belt keeps only what fits, and the rest are sold for you, as for the base belt.
  - Picture: `public/models/items/icons/archer/belt_r<0-3>.png`, one per rarity in the painted archer set's look (worn leather and iron; brass buckle and studs; blue leather, silver, a blue gem and a silver feather; oxblood leather, copper-gold, an orange gem and feather), painted in code by `tools/paint-belt-icons.py` (no image credits). Both classes see them. The bag's Belts filter and the empty slot use the drawn `ICON.belt`. On the ground, a coiled strap.
- **Potions (15 Nov 2026; `BELT`, `POTION_TIERS` in `shared/items.js`, `Sim.drink` / `addToInv` / `retier`):**
  - **The belt:** at most 5 healing and 5 mana potions (any sizes together), shown as `n/5` on the Q and E slots. Past that, potions stay on the ground ("Your belt holds 5 healing potions"), Mira won't sell you another, and a reward that doesn't fit lands at your feet. A save from before the belt keeps 5 of each and the rest are sold for you.
  - **Three bottle sizes:** Small (from level 1; life 25% +30, mana 30% +20), Medium (from level 15; life 35% +120, mana 40% +60), Large (from level 30; life 45% +300, mana 50% +140). Mira sells all three; the bigger ones are greyed out with their level until you reach it. Prices: 15 / 70 / 220 gold (healing), 12 / 55 / 170 (mana).
  - **Your size:** buying a bigger bottle makes it yours (`p.ptier`, kept in the save): from then on the potions you find (creatures, Rift Stones, bosses) and are given (quests) come in that size. Drinking takes your biggest bottle first. Each size has its own bottle on the icons (a small round vial, a tall square bottle, a big round one with a gold band), and lies bigger on the ground.
  - **Over time:** a potion restores its amount over 5 seconds (3 until 15 Nov 2026; the user: "a bit slower"), not at once, and getting hit doesn't stop it. Drinking another meanwhile adds to it.
    - **On the bars:** what's still to come shows as a plain light red (life) or light blue (mana) band ahead of the fill. The fill's growing edge glows while a potion works, and the bar flashes when you drink.
    - **On the buttons:** under the Q and E potion buttons, a small bar of the same colour drains as the potion runs out.
    - **The bottles (Dark fantasy):** the user's painted art, `public/img/potions/<hp|mp>_<1|2|3>.webp` (128 px; originals in `assets/potions/`). Small is the pear flask, Medium the square bottle, Large the big round flask. They're used everywhere a potion icon shows (`icon()` in `src/ui/game-ui.js`); the other themes keep the drawn bottles.
    - **Out of potions (16 Nov 2026):** with none of a kind left, its belt button (Q or E) shows the drained bottle of the size you last carried, a red or blue trace in the bottom: `public/img/potions/<hp|mp>_<1|2|3>_empty.webp` (the user's art; originals in `assets/potions/`). It turns back to the full bottle as soon as you have one.
    - **Empty bottles (not used yet):** the same three shapes, empty and transparent, kept for later (an empty flask item, a potion being drunk, crafting): `public/img/potions/empty_<1|2|3>.webp` (128 px, cropped like the full ones), originals in `assets/potions/empty_<1|2|3>.webp`.
- **Level requirement:** equal to the item's level. Class-specific weapons and shields can't be equipped by the other class. A two-handed weapon moves the shield back to the bag.
- **Rarity:**

  | Rarity | Base roll | Extra bonuses | Typical share |
  |---|---|---|---|
  | Normal | ×1 | 1 (17 Nov 2026; was 0, necklaces and belts 1) | ~69% |
  | Rare | ×1.05 | 2–3 | ~25% |
  | Unique | ×1.15, bonuses ×1.25 | 3–4 | ~5% |
  | Legendary | ×1.3, bonuses ×1.5 | 4–5 | ~1% |

  Item rarity found shifts the odds up.
- **Bonuses:** life, mana, armour, added damage, % damage, attack speed, crit chance and multiplier, movement speed (boots only), life and mana regeneration, life on hit, mana on hit, block (shields only), item rarity found, gold found.
- **Which item types roll which affixes (17 Nov 2026):** the lists are in `shared/maps/affixes.json` (`{ note, pools: { itemType: [affix keys] } }`, one type per line), read into each affix's `on` by `applyAffixPools` in `shared/items.js`. What an affix does, its range, growth and weight stay in `AFFIXES`. The thirteen types (twelve before the ring, 19 Nov 2026) are the bases without the leather ones: archer leather armour takes its plate type's list. The move was checked: every type's list was dumped before and after and was identical.
  - **Editing them: `/editor/affixes`** (`src/editor/affixes.html`, `.js`, `.css`; a link from the map editor's top bar), on a `RAVENHOLD_DEV=1` server only, behind the same guard as the map editor. A grid of affixes (rows, in groups: life and defence, offence, movement and stamina, attributes, loot, potions, archer elements) by item type (columns, with each type's affix count). Click a cell to add or remove; added cells are green and removed ones red until saved. Search, "only changed rows", Revert, Save (Ctrl/Cmd+S). Archer-only affixes on warrior items (swords, hammer, shield) are striped: they never roll there.
  - **Notes under the grid:** a type with no affixes, a type with fewer than 5 (so Legendaries, and maybe Uniques and Rares, roll fewer), archer-only affixes on warrior items, and a hand-made Legendary that keeps a fixed bonus its type's list no longer has.
  - **Saving** (`POST /editor/api/save-affixes`): checked (every type present, only known affixes, no repeats, no other fields), a backup to `shared/maps/backups/affixes-<time>.json`, then written in affix order. The running server takes it at once (items found from then on); items already found keep their affixes. Like the map files, a save writes the real file, so test saves from a copy of the project.
  - `beltCap` now counts `hpPots` / `mpPots` from any worn item, so moving them to another type works.
- **Enemy levels and drops:**
  - every enemy has a level, and its stats scale with it
  - a kill drops gold 35% of the time and an item 12% of the time (gear only 60% of those since 18 Nov 2026); an elite always drops gold and an item
  - **Less loot and gold (18 Nov 2026, the user: too many items, too much gold; `GOLD_DROP`, `GEAR_DROP` in `shared/items.js`):** gold from kills drops 45% → 35% of the time and is 40% smaller; gear is 40% rarer from ordinary creatures and 25% rarer from elites; potions and crafting stones drop as before. Measured over 5,000 level-10 kills: per 100 ordinary kills, gold 2,519 → 1,174 and gear 9.9 → 6.2; per 100 elite kills, gold 16,541 → 9,831 and gear 106 → 80. Chests, Rift Stones and bosses are unchanged.
  - **item level follows the killer's level** (18 Nov 2026, the user; `dropLevel` in `shared/items.js`): from 5 below to 5 above, most within 2 (about 67%), and 3 to 5 above only about 5 in 100, since those can't be worn yet. It used to be the enemy's level ±3, so weaker enemies dropped gear far below you. Rift Stones, guardians and bosses drop their items the same way; gold and forging materials still follow the enemy's level. 15% of item drops are potions
  - captains are elite: guaranteed gold and one or two items with better rarity
- **On the ground:** loot lies there for 3 minutes as a small model with a label coloured by rarity; uniques and legendaries also get a light pillar. Click the label to walk over and pick it up.
- **Dropping:** drag an item from the bag onto the ground.
- **Vendors:**
  - **Oswin the Smith:** 12 items around your level, which **re-roll every time you level up**. Each player sees their own stock.
  - **Oswin's forge (13 Nov 2026; `FORGE` in `shared/items.js`):** a Forge tab next to his shop.
    - **Using it:** drag an item from your bag or equipment onto the anvil, or right-click it while the tab is open.
    - **Every try:** costs gold and can fail. A failure drops the item one level (+2 falling back to +1; +0 stays +0). The gold is spent either way.
    - **Odds** of reaching the next level: +1 95%, +2 90%, +3 82%, +4 74%, +5 65%, +6 55%, +7 45%, +8 35%, +9 25%.
    - **What a level gives:** weapons +7% damage, armour and shields +9% armour, necklaces +5% to their bonuses (+63% / +81% / +45% at +9); since 19 Nov 2026 rings too, and both also +5% to their base Life and Mana.
    - **Cost per try:** grows ×1.55 a level, starting at (12 + 5 × item level) gold, more for rarer items. On average, reaching +9 takes about 85 tries: ~16,000 gold on a level-1 Normal item, ~59,000 on a level-8 Rare, ~270,000 on a level-15 Legendary. +5 takes 8 tries (~400 to ~6,900 gold).
    - **Display:** the item's level shows as "+N" on its icon and before its name (tooltips, the ground, the chat log). A forged item sells for 15% more per level.
    - **The workshop look (16 Nov 2026, Dark fantasy, from the user's design concept):** Oswin's window has a centred title with "Equipment workshop" under it, framed tabs (the open one glows gold) and a bar of Gold, Iron Scrap and Golden Stones along the bottom. The Forge tab widens (up to 900 px) into a workshop: on the left a scene with the forge fire, a big anvil on its stump and the glowing drop slot, with "Drag an item here" on the anvil (the item's name once one is on it); on the right "Ready when you are", or the upgrade card. The scene is the user's painting (`public/img/forge/workshop.webp`, 960 px, 151 KB, loaded only when the forge opens; the original is `assets/forge/workshop_original.webp`); only a glow over its fire moves (an opacity flicker on its own layer, no repaint). While the wide forge is open the Character window's Stats panel tucks away (its tab brings it back).
  - **Mira the Herbalist:** healing potions (15 gold) and mana potions (12 gold).
  - **Prices (18 Nov 2026, the user: gear too cheap):** gear costs 2.5 times its value (`GEAR_PRICE`, `buyPrice` in `shared/items.js`), e.g. a level-20 Rare about 3,700 gold (was 1,500), a Unique about 9,800; potions keep their own prices. Act 1's quests pay about 21,000 gold by level 22.
  - Selling pays 25% of an item's value (now a tenth of its shop price): right-click it in the bag, or drag it onto the vendor window.

- **The shops, redone (17 Nov 2026, from the user's design concept; Dark fantasy, `renderShopDark` in `src/ui/game-ui.js`):** Oswin's Shop tab and Mira's potions share one wide layout.
  - **Left, "Merchant stock":** filters (Oswin: All, Weapons, Armour, Accessories; Mira: All, Healing, Mana) and the stock as cards: picture, name in its rarity's colour, price (red if you can't afford it), and the level or class it needs in red. Clicking a card chooses it; hovering shows the full tooltip.
  - **The sell area** under the stock: drop an item from your bag there to see what it sells for, then **Sell** (✕ puts it back). Right-clicking a bag item still sells it at once, and a sale now logs "Sold for N gold".
  - **Right, the chosen item:** a large picture (on the workshop; a green glow at Mira's), its name, rarity, slot and level, a quality badge, and a table of **Equipped vs Selected** for damage and attacks per second, armour, block and quality, with the difference in green or red. Its affixes follow, with tiers and any Legendary effect, then what stops you wearing it (class or level), the price, and **Buy for N gold**. Potions show what they restore, the belt's room and your bottle size.
  - **Server:** buying gear sends the item's uid too, and the server refuses if it's no longer at that place in the stock (`invOp` 'buy' in `shared/sim/items.js`).
  - **Oswin's art (17 Nov 2026, the user's images in `public/img/shop/`):**
    - **Header:** his banner (`smith-header.webp`, 1400 px; Oswin by the forge, swords, tools, anvil, the raven shield) behind the title, with a crest, and the Shop / Forge / Salvage tabs inside it (`syncSmithHeader`; `.smith-hdr` in `style.css`).
    - **Showcase:** the chosen item sits on the red cloth (`display.webp`, 960 px).
    - **Sell area:** the coin pouch (`pouch.webp`, transparent).

    The three images total about 134 KB.
  - **Mira's art (18 Nov 2026, the user's image):** her banner (`herbalist-header.webp`, 1400 px, 81 KB; Mira holding a sprig on the left, dried herbs, candles, a mortar, a red and a blue potion and a book on the counter to the right) behind the title in the same style as Oswin's, with a drop crest and no tabs (`.herb-hdr` in `style.css`).
  - **Other themes:** they keep the old grids.
- **Gear that follows the archer's skill tree (14 Nov 2026; `AFFIXES` in `shared/items.js`):** 16 elemental affixes. They roll only on items found by archers (or for no class), mostly on bows, crossbows, gloves, helmets and necklaces, and less often than the general ones (`w` weights):
  - for each element: +% damage; "ignores X% of enemy resistance" against the creatures that resist 25%; "+1 to <element> skills", which raises the rank the skill fires at
  - Fire: Ignites last longer (the same damage per second, for longer)
  - Frost: Chill slows more (up to 60%)
  - Poison: +1 maximum stacks on an enemy
  - Lightning: arcs jump on to one more enemy, and Lightning Arrow forks once more

  The character sheet sums them in an Elements box.
- **Uniques** always carry their name's bonus on top of their random ones (`UNIQUE_BONUS`): "of the Watch" armour, "of Saint Aldo" life regeneration, "of the Drowned" mana regeneration, "of Harrowmere" life, "of the Gallows" crit multiplier, "of the Last Light" item rarity, "of the Tide" movement speed, "of Ravenhold" gold found.
- **Legendaries are hand-made (`LEGENDARIES`):** a fixed name and base, a special effect, fixed bonuses and two random affixes. A Legendary drop is one of these, for your class.

  | Legendary | Base | Effect | Fixed bonuses |
  |---|---|---|---|
  | Emberheart | bow | every 4th arrow explodes: 60% of its damage within 2.5 m, ignites | Fire damage, longer Ignites |
  | Sorrowmaker | crossbow | critical hits call lightning: 60% of the hit within 2.5 m | Lightning damage, crit chance |
  | Widow's Kiss | gloves | enemies you poison take 15% more damage from everyone | Poison damage, +1 poison stack |
  | The Black Tide | necklace | killing a chilled enemy freezes everything within 3.5 m for 1.2 s and deals frost damage | Frost damage, stronger Chill |
  | The Grey Pilgrim | boots | the first hit within 2.5 s of a roll deals 50% more | move speed, stamina regeneration |
  | Nightfall | body | dropping below 30% life: half damage taken for 3 s (once every 20 s) | life, armour |
  | Wolfsbane | helmet | 40% more damage to wolves and bears | crit chance, life |
  | Oathbreaker | two-handed sword | every 3rd attack cleaves everything around for 50% | damage, life per hit |
  | Hangman's Mercy | hammer | hits execute non-elite enemies below 15% life | damage, crit multiplier |
  | Saint's Ruin | shield | a block sends a holy shock: weapon damage within 3 m, at most once a second | block, armour |
  | The Ouroboros (19 Nov 2026) | ring | every 150 mana spent on skills: 4 s of free skills and doubled Life and Mana per Hit | Life per Hit, Mana per Hit |

  Effects are in `Sim` (`fireburst`, `shatter`, `procs`, `damage`). Their own hits set nothing else off, so effects can't chain. Legendaries from before 14 Nov keep their random rolls.
- **Armour by class (14 Nov 2026; `BASES` in `shared/items.js`):** warriors wear mail and plate (`helmet`, `body`, `gloves`, `boots`, 20% more armour than before), archers leather (`a_helmet` Hood, `a_body` Leather Armour, `a_gloves`, `a_boots`, each with its own names by tier, the old armour values).
  - **Drops:** each class mostly finds its own; sometimes the other's, as with weapons.
  - **Pictures:** leather shows the painted archer pieces, plate the plate renders, whoever looks.
  - **Older armour:** pieces from before the split have `cls: 'any'` on the item and stay wearable by both (their picture follows the viewer, as before).
  - **Both-class Legendaries:** Nightfall, Wolfsbane, The Grey Pilgrim and Widow's Kiss drop as plate for a warrior and leather for an archer, and either class can wear them.
- **Legendary pictures (`tools/legend_icons.py`, `public/models/items/icons/legend/<id>.png`):** each Legendary has its own picture, made from its base's best picture. Each has its own colour grade and a glow in its colour, plus themed accents:
  - Emberheart: embers
  - Sorrowmaker: lightning
  - Widow's Kiss: venom drips
  - The Black Tide: frost shards
  - Nightfall: stars
  - Saint's Ruin: holy rays
  - The Matron's Prism (17 Nov 2026): violet, with crystal shards
  - Wardenstride: steel-blue, with frost shards
  - The Herald's Veil: pale violet, with motes
  - Glacierbreaker: icy blue, with frost shards (the same bow as Emberheart, graded cold)
  - The Bitter Remedy: green, with rising bubbles
  - The Ouroboros (19 Nov 2026): not regraded but painted whole by `python3 tools/paint-ring-icons.py ouroboros`: a gold serpent with emerald scales and eye, biting its own tail, in a green glow with motes

  The four glacier bosses' Legendaries showed their base's picture until 17 Nov 2026. `python3 tools/legend_icons.py <ids>` paints only those named; the others come out the same, so adding one leaves the rest alone. The shapes are the base's; new shapes would need new models. On the ground and when worn, a Legendary still looks like its base.
- **Sets (`SETS`): The Huntsman's Garb (archers):** Huntsman's Hood, Jerkin, Grips, Treads, Longbow (a bow) and Fang (a necklace). A Unique of one of those bases found by an archer is a set piece 30% of the time.
  - 2 pieces: +10% movement speed
  - 4 pieces: Forked Volley fires one more arrow
  - 6 pieces: your Ignite, Poison, Chill and Freeze last 30% longer

  Set names are green. The tooltip lists the pieces (worn ones lit) and the bonuses (active ones lit), and the character sheet has a Set & Legendary box.
- **The Rimewalker's Vigil (17 Nov 2026; `SETS.rime`, archers, icy blue):** the second set, built around Frost for the frost path and the glacier. Rimewalker's Cowl, Mantle, Grasp, Treads, Arbalest (a crossbow, where the Huntsman's has the bow) and Shard (a necklace).
  - 2 pieces: +15% Frost Damage and +15% Frost Resistance
  - 4 pieces: your Chill slows 25% more, and +1 to Frost skills
  - 6 pieces: +25% Frost Damage, and Frost Damage ignores 15% of enemy Frost Resistance

  All six together: +40% Frost Damage, +15% Frost Resistance, +25% Chill strength, +1 Frost skills and 15% Frost penetration. Each set has its own chance (`SET_CHANCE`, 30%; `setsOf` in `genItem`). A leather armour or necklace Unique found by an archer is a Huntsman's piece 30% of the time, a Rimewalker's 30%, and a plain Unique 40%. The bow is a Huntsman's 30% of the time, and the crossbow a Rimewalker's 30%. The Huntsman's pieces drop as often as before the second set; plain archer Uniques of those bases are rarer (40% instead of 70%).
- **The Bitter Remedy (17 Nov 2026; `LEGENDARIES.remedy`, the belt's Legendary, both classes):** "Your potions work 40% faster, and drinking one shakes off Chill and keeps it off you for 4 s."
  - **Bonuses:** fixed +1–2 to maximum Healing Potions and +12–20 to maximum Life. Its two random affixes come from the belt's own list (Mana Potions, Stamina Regeneration).
  - **How it works:** in `Sim.drink`, the potion's restore rate is ×1.4. Any Chill is removed (a small green puff, the `unchill` fx), and `chillProof` keeps new Chill off for 4 s.
  - **Drops:** it drops like any random Legendary; for an archer it is 1 in 8 of them.
- **The Ouroboros (19 Nov 2026; the user: "add a legendary ring"; `LEGENDARIES.ouroboros` and `OURO` in `shared/items.js`, the ring's Legendary, both classes):** "Every 150 mana you spend on skills wakes the serpent: for 4 s your skills cost no mana, and your Life and Mana per Hit are doubled."
  - **Bonuses:** fixed Life per Hit (2–4 at item level 1; 8–15 at level 20) and Mana per Hit (2–3; 5–8 at level 20), the ring's own Life and Mana, and two random affixes from the ring's list.
  - **How it works:** `Sim.fire` adds each skill's mana cost to `p.ouroMp`; at 150 it empties and the player gets the `ouro` buff for 4 s (`Sim.serpent`). While it lasts, `fire` charges nothing and `cast` doesn't turn a skill down for want of mana, so nothing builds toward the next one, and `damage` gives Life and Mana per Hit twice over. Basic attacks cost nothing, so only skills count. Taking the ring off ends the free skills at once.
  - **Feel:** an archer firing Power Shot (8 mana) wakes it every 19 shots, about every 17 s at level 17; an 11-mana main skill every 14 shots. Burst from it: a green aura and ring of light round the player, the "magic" sound and "The Ouroboros wakes: skills cost no mana". The HUD's buff row shows the serpent ring counting down, and the skill buttons don't grey out for mana while it's awake.
  - **Tested (archer, level 17):** in the simulation, shots cost 8 mana and a hit gave 4 mana and 5 life; on the 19th shot it woke, shots then cost 0 even at 0 mana and a hit gave 8 and 10. In the test browser the notice, the aura and the HUD countdown all showed. `npm run perf`: town 1.83 ms, fighting 2.80 ms a frame, every budget passed (the run before it, on the same scene without the ring: 1.75 / 2.58; today's runs have spread 1.75–1.83 and 2.58–3.02).
  - **Drops:** like any random Legendary, for either class: about 1 in 9 of an archer's Legendaries, 1 in 10 of a warrior's.
- **Item quality (14 Nov 2026; `itemQuality`, `affixRange` in `shared/items.js`):** every affix shows the most it could have rolled on that item, e.g. "+10% Critical Strike Chance (max 15)", gold when it's at the top.
  - **Quality %** is the average over the item's affixes of where each value sits in its range: 0% is the lowest it could roll, 100% the highest. Affixes that can only be one value, like "+1 to Fire skills", don't count. Since 18 Nov 2026 each affix slot the item's rarity still has free (`openAffixSlots`: room for another random affix, if its type has any left to roll) counts as a 0% roll, so only a full item can be 100%; the tooltip says "1 empty affix slot · a Graftstone fills one". Oswin rerolls only items with an affix that has a range (`canReroll`), so an item whose quality comes only from empty slots isn't offered a reroll that would change nothing.
  - **Display:** quality shows in the tooltip, with ▲/▼ against what you wear while comparing, and as a badge on every slot. Colours: grey below 50%, white, green from 80%, gold from 95%, orange "Perfect" at 100%. The bag can be sorted by quality.
  - **Comparing (16 Nov 2026, Dark fantasy):** hovering an item shows its own stats only. Clicking a bag item opens a small menu with **Compare with current**: the item and what you wear in that slot appear side by side (the worn slot glows), with an "If you equip this" list of what changes (green gained, red lost; damage as the average hit). It stays until a click elsewhere or Esc. In the shop, clicking gear opens the same menu with **Buy for N gold** first (potions are still bought with one click). Classic and High fantasy still compare on hover.
  - **Ranges:** items keep their ranges since they dropped (`rng`). Older items have them worked out from their level and rarity.
  - **The forge never changes quality:** it's measured on the rolls as they dropped, and a forged necklace's maximums grow with its bonuses.

- **Stash (17 Nov 2026; `STASH`, `STASH_SIZE`, `STASH_TAB_COST`, `cleanStash` in `shared/items.js` and `shared/world.js`; `Sim` stash ops; `server/stashes.js`):** an iron-bound chest in your house (`STASH.zone: 'home'`; it blocks the nav grid). Click it like a vendor: the vendor window opens as the stash (wider, `stash-w`) with your bag beside it, and the Stats side panel tucks away. It works anywhere in your house; outside it says "Your stash is in your house, by the market square".
  - **Shared:** an account's stash is shared by all its characters (owner `a:<user>`); a guest character has its own (`g:<save key>`); offline play keeps one in the browser (`rh-stash`). Characters of one account online at once share the same object in memory, so both see every change. A guest character claimed into an account brings its stash along: its items and the tabs it bought (`mergeStash` in `server.js`).
  - **Tabs:** 48 cells each (8 × 6). The first is free; more cost 250, 1,000, 3,000, 8,000 and 20,000 gold, up to 6. The buy button asks twice ("Buy for 250?").
  - **Moving things:** drag between the stash and the bag (or straight onto what you wear), or right-click: in the bag it goes to the open tab (stones top up their stacks first), in the stash it comes to the bag. Crafting stones work on items in the stash. Potions stay on the belt; quest items aren't in the bag anyway.
  - **Server:** only in your house. Ops `move` (with `{c:'st', t, i}` places), `deposit`, `withdraw` and `stashTab` in `Sim.invOp` (the tab is `tab` in the message: `t` is the message's type). Every change bumps the stash's `ver`, and `privateFor` sends the whole stash to each of its characters again.
  - **Saving:** `data/stashes/<sha256(owner)>.json`. A change saves the stash and the character in the same tick, so an item can't end up in both after a crash. Stashes are also saved every 15 s and on shutdown, and leave memory when the owner's last character logs off. The `stash` event carries no owner, because events go to every client and a guest's owner contains their save key.

- **Loot filter (17 Nov 2026; Help panel, "Loot", remembered in the browser):** All / Hide Normal / Unique+. Gear below the choice lies on the ground unseen: no label, no model, no drop sound or sparkle (`lootShown` in `src/main.js`; the server marks gear drops with `g`). Gold, potions, materials, stones and quest items always show. **Hold Alt** to see everything. Default: All.

- **Testing:** on a test server, `{t:'dev', c:'item', r, base, lvl, set}` makes an item (`set: 1` keeps rolling until it's a set piece); `{t:'dev', c:'stones', k, n}` gives n crafting stones of kind k (wyrd, graft, hollow, crown, seal).
