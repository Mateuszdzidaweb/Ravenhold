# Ravenhold design: Crafting

Salvage and forging materials, rerolling, crafting stones, affix tiers and how affixes scale. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

- **Salvage and forging materials (15 Nov 2026; `MATS`, `salvageYield`, `forgeMats` in `shared/items.js`; `Sim.invOp` 'salvage' / 'salvageAll', `Sim.matDrops`).** To make players grind for their upgrades.
  - **Materials:** **Iron Scrap** and the rare **Golden Stone**, kept as counts (not in the bag) and shown with your gold under the bag, the shop and the forge. Saved with the character.
  - **Salvage** (a third tab at Oswin's, beside Shop and Forge): your bag's gear, each with what it gives; click one to break it down (Unique and Legendary ask for a second click), or "Salvage all Normal and Rare" (also two clicks). Equipped gear is never touched. Yields at item level 1 (+1/15 a level, +2 per forge level on it): Normal 2, Rare 4, Unique 8 Iron Scrap and a 35% chance of a Golden Stone, Legendary 14 and one Golden Stone plus a 35% chance of a second.
  - **The Salvage tab, redone (17 Nov 2026, from the user's design concept; Dark fantasy, `renderSalvageDark` in `src/ui/game-ui.js`):** wide like the Forge tab.
    - **Left:** "Choose equipment": rarity filters (All, Normal, Rare, Unique, Legendary), a note that equipped items are excluded, and the bag's gear as cards (picture, name in its rarity's colour, quality %). Click to select (a gold tick); **Select Normal & Rare** and **Clear selection** below.
    - **Right:** the workshop picture with up to three of the chosen items flowing into a pile of scrap, then the **Salvage preview**: how many items are selected, Iron Scrap (exact, "Guaranteed") and Golden Stones (certain ones, plus "a 35% chance of one" or "up to N more"). A red warning bar says they'll be destroyed.
    - **Salvaging:** **Salvage N items** turns into "Confirm: destroy N items" for 4 s, and a second click does it. The result shows under the button.
    - **Server:** the server takes `{op: 'salvageList', list: [[bag index, uid], ...]}` (`salvagePicks` in `shared/sim/items.js`). An item is salvaged only if it's still in that cell, once, so a bag that changed meanwhile can't cost the wrong item.
    - **Other themes:** they keep the old tab.
  - **Forging now costs materials too:** Iron Scrap for every item, (3 + 3 × forge level) × (1 + item level / 30): at item level 20, 5 for +1 and 45 for +9. Unique items also need Golden Stones, 1 for +1 to +3, 2 for +4 to +6, 3 for +7 to +9; Legendary one more. Normal and Rare need no stones. The forge card shows each cost with what you have, in red when short.
  - **Drops** (more scrap at higher levels, × (1 + level / 30)): bosses 15-25 Iron Scrap, a Golden Stone and half the time another; guardians 8-12 and a 30% chance of a stone; Rift Stones 4-8 and a 15% chance; iron-bound chests 3-6 and a 10% chance; wooden chests 2-4 Iron Scrap six times in ten. On the ground: a few bits of metal, or a glowing gold crystal in a beam.
- **Rerolling at Oswin (the Forge tab):** "Reroll values" gives every affix a new random value within its range. The affixes stay the same, and quality can go up or down. The cost rises with item level, rarity and quality (×4 at 100%), so a perfect item is dear to chase.
- **Crafting stones (17 Nov 2026; `STONES`, `STONE_DROP`, `genStone` and the stone functions in `shared/items.js`, `Sim.useStone`):** five stones that change an item's affixes, where Oswin's reroll only changes their values.

  | Stone | What it does | Colour | Share of drops |
  |---|---|---|---|
  | **Wyrdstone** | Rolls all the item's affixes anew, as if it had just dropped | violet | 50% |
  | **Graftstone** | Adds one random affix, if the item has room: Normal 1, Rare 3, Unique 4, Legendary 2 besides its own | green | 20% |
  | **Hollowstone** | Takes one random affix off | pale steel | 20% |
  | **Crownstone** | Normal → Rare (new Rare name, base stats ×1.05, affixes filled to 2–3). On a Rare, a 1 in 4 chance of Unique (name with its bonus, base ×1.15, filled to 3–4); otherwise the stone crumbles | orange | 6% |
  | **Sealstone** | Keeps the one affix you choose (a picker opens when you drop it) and rolls the others anew | teal | 4% |

  - **Rules:** only an item's random affixes are touched: a Legendary's own fixed bonuses and a Unique's name bonus stay (a Wyrdstone rolls the name bonus again). A stone that can't work on an item isn't used up (Graft on a full item, Crown on a Unique, Legendary or set piece). New affixes roll at the item's rarity (Unique ×1.25, Legendary ×1.5).
  - **In the bag:** real bag items (`slot: 'stone'`, `base` = the kind), stacked up to **250** a cell, each kind on its own. Picked-up stones fill your stacks of that kind first; drag a stack onto another of its kind to join them. They can't be sold, equipped, salvaged or forged; the Potions filter shows them. Each cell is tinted the stone's colour.
  - **Using one:** drag the stack onto an item, in the bag or worn. While you drag, only the items it can work on glow, in its colour (`stoneFits`).
  - **Or by clicking (18 Nov 2026, Dark fantasy; `stoneMenu` / `startAim` in `src/ui/game-ui.js`):** click the stack in the bag for its menu: **Use on an item** (greyed out as "Nothing it can work on" when nothing in the bag or worn fits) and **Drop on the ground** (asks once). After Use, the stone rides beside the pointer with "Click an item to use the … on it · Esc or right-click to cancel", and the same items glow as when dragging. Clicking one of them uses one stone on it (a Sealstone first asks which affix to keep), exactly as dropping it there. Esc, right-click or a click anywhere else puts it back without using anything; that click doesn't equip, open a menu or walk the hero. It's one stone per Use; for several in a row, click again (or drag). While you choose, the stone's own cell keeps a brighter ring, a small "In use" tag and a gently pulsing stone. When a stone is used, by clicking or dragging, the item it works on flashes in the stone's colour for 0.9 s (`hitAt`; the flash carries on across the bag's redraws). The log says what happened: "Graftstone: Ember Ward gains +12 to maximum Life. (19 left)".
  - **Where they drop** (`STONE_DROP`, the kind picked by the shares above): a Rift Stone 2–3, a guardian 1–2, a boss 3–4, a creature 1.5% (an elite 7%) one (about halved on 18 Nov 2026 at the user's word, from 3–5, 3–4, 5–8, 3% and 15%: about 20 stones per 1,000 kills instead of 41). On the ground: a dark pebble glowing in the stone's colour, in a beam of it, with its name in that colour.
  - **Pictures:** `public/img/items/<kind>stone.png` (160 px): a dark stone with a glowing rune (a branching stave, a sprouting branch, an open ring, a crown, a sealed diamond), painted in code by `tools/paint-stones.py`.
  - **Not done:** splitting a stack; no vendor sells them.
- **Affix tiers and uneven scaling (17 Nov 2026; `affixTier`, `TIER_COL` in `shared/items.js`):** every affix line shows its tier before it, **T1 to T5**. The tier is where the number sits in the range it could have rolled on that item (its level and rarity), in five equal bands: T1 is the top fifth, T5 the bottom. It is the same measure as quality, per affix (`affixQuality`), so items from before have tiers too; affixes that can only be one number (+1 to Fire skills) have none.
  - **Where it shows:** the tooltip (a small coloured tag: T1 orange, T2 gold, T3 green, T4 pale, T5 grey), the Sealstone picker ("Keep which affix?" lists each with its tier), and the stones' log lines: "Graftstone: X gains T2 +12 to maximum Life", "Wyrdstone: X rolls 3 new affixes (T1 T3 T4)".
  - **Uneven scaling:** growth per item level (`g`) changed. Existing items keep their numbers and ranges.

    | Affix | Old growth | New growth | Level 30 range |
    |---|---|---|---|
    | Life | 0.22 | 0.26 | 51–102 (was 44–89) |
    | Armour | 0.2 | 0.24 | 24–64 |
    | Attack Speed | 0.015 | 0.01 | 4–9% |
    | Critical Strike Chance | 0.03 | 0.02 | 2–5% |
    | Critical Strike Multiplier | 0.03 | 0.02 | 13–28% (was 15–34%) |

    A high-level item's worth is in its defences, and a low-level one can still roll speed and crit. `npm run check:rift` passed 4/4 in town at levels 5, 10 and 15 and in the cave, and 3/4 on the glacier.
