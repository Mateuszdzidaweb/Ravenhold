# Passive tree v4: proposal (built 10 Dec 2026)

**Built** with the second mock-up's look (one medallion in the middle) and the user's four tweaks; what was built is in `docs/design/combat.md` §4.5, the code in `shared/passive-tree.js`. In-game screenshot: `docs/passive-tree-v4-ingame.png`.

10 Dec 2026. The user: "look at the Passive Tree section [of a Path of Exile 2 build guide] … I want to achieve something similar. Take into consideration current game skills, character mechanics … redesign our Passive Tree. Before you build, let me approve it."

## What the example does, and what we take from it

| In the example (Path of Exile 2) | Ours today (v3) | Proposal |
|---|---|---|
| One huge **web**: nodes in little wheels and diamonds, joined by curved paths, with many ways between any two places | Six straight spokes from the centre, each a spine with clusters on it; only two bridges between spokes | **Take it.** A web of about 380 nodes laid out as regions, with crossroads ("hubs") where 3–5 paths meet, so there are many routes |
| Each class **starts in a different place** (its attribute's side), shown as a big round **class portrait** with paths leaving it | Both classes start at one centre point | **Take it.** The warrior starts in Strength country, the archer in Dexterity country, both in a portrait medallion. Either can walk anywhere. |
| **Three attribute regions** (Strength, Dexterity, Intelligence) with mixed regions between them | Six branches named after stats | **Take it.** Three main regions and three mixed ones (see the regions table) |
| **Notable clusters**: a ring of small nodes leading to a named notable, often with a glow behind it | Five notables per spoke | **Take it.** About 40 notable clusters, each with a theme, 3–5 small nodes and one notable |
| **Keystones** that change the rules | 6 keystones (trade-offs) | **Keep, and add 4** that use our mechanics (stuns, rolls, mana; see Keystones) |
| **Attribute nodes** where you choose Str, Dex or Int | Fixed +2 to the branch's attribute | **Take it.** Attribute nodes ask which of the three you want (+3), changeable on a respec |
| Tree **planner**: hover shows the path to a node and its cost; allocated path glows gold | Hover tooltip; allocate with a button | **Take it.** Hover any node to see the shortest route lit and "costs N points" |
| Passive points from **quests** as well as levels | One a level | **Take it, small:** four boss quests give +1 passive point each (Old Bear, Hollow Deep, the ridge battle, the Glacier) |
| **Weapon-set** passives (two sets of 20–24 points) | — | **Leave out.** We have no weapon swap; it would need one first. |
| **Jewel sockets** in the tree | — | **Leave out for now.** We'd need a jewel item. It could come later as sockets that take a gem. |
| **Ascendancy** (a small second tree from trials) | The archer's elements and the warrior's ways already play this part | **Leave as it is**, but the tree has regions that feed each element and each way |
| Refund single points for gold | No passive respec | **Take it.** Refund any node you can remove without cutting your path off, for gold (rising with level), in town |

## The layout

```
                         ┌───────────── INTELLIGENCE ─────────────┐
                         │ mana, cooldowns, the four elements,     │
                         │ statuses (ignite, chill, poison, shock) │
                         └─────────────────────────────────────────┘
          INT / STR  ◄── hubs ──►                    ◄── hubs ──►  DEX / INT
   resistances, life & mana,            (Fortune: loot & gold        elemental arrows, chain,
   Quake slams, warding                  clusters in the middle)      pierce, status on hit
                         ┌──────────┐                ┌──────────┐
                         │ WARRIOR  │ ◄── hubs ───►  │  ARCHER  │
                         │ portrait │                │ portrait │
                         └──────────┘                └──────────┘
        ┌──── STRENGTH ────┐        STR / DEX          ┌──── DEXTERITY ────┐
        │ life, armour,    │   Fury: melee speed       │ bows, attack speed,│
        │ shields & block, │   and crits, leaps,       │ crits, evasion,    │
        │ stuns, thorns    │   bleeding foes, rolls    │ rolls & stamina    │
        └──────────────────┘                           └────────────────────┘
```

(A drawn sketch is in the conversation. The real map keeps today's look: dark background, gold curved links, nodes in their region's colour, dim until taken.)

- **Size:** about 380 nodes (253 now): 230 small, 40 notables, 60 attribute nodes, 14 playstyle nodes, 10 keystones, and some hubs. One point a level plus four from quests, so a level-40 character has about 43: roughly an eighth of the tree. You have to choose.
- **Each class starts** at the edge of its own medallion. Six paths leave it (PoE has six as well), so even the first point is a choice.
- **Hubs** are plain small nodes where many paths cross. The two class medallions are 4–5 hubs apart, so a warrior can walk to the archer's crit and speed clusters, but it costs points.

## Regions, and what feeds which skill

| Region | Colour | Themes (notable clusters) | Who it suits |
|---|---|---|---|
| **Strength** | red | life, armour, shields & block, stun on hit, thorns, Last Stand | warrior, **Bulwark** way |
| **Str / Dex** | orange | melee attack speed, melee crits, leap and charge damage, roll recovery | warrior, **Fury** way |
| **Int / Str** | violet-red | resistances, life & mana together, slam area and damage, warding | warrior, **Quake** way |
| **Dexterity** | green | bow & crossbow damage, attack speed, crits, evasion, stamina & rolls, movement | archer, all elements |
| **Dex / Int** | teal | pierce, chain & ricochet, elemental arrows, status chance on hit | archer, **Lightning** and **Poison** |
| **Intelligence** | blue | mana & regeneration, cooldown recovery, skill cost; one cluster per element: **Fire** (ignite), **Lightning** (shock, arcs), **Poison** (stacks), **Frost** (chill, freeze) | archer's element skills |
| **Fortune** (centre) | gold | item rarity, gold found, potions | everyone |

About 40 notables, for example (strengths in line with v3's scale):
- **Strength:** Iron Hide (+25 Life, +12 Armour), Shield Wall Drill (+4% block, +10% armour while holding a shield), Concussive Blows (10% chance to stun on hit for 0.5 s), Unyielding (+6% life, stuns on you 25% shorter).
- **Str / Dex:** Battle Rhythm (+6% attack speed with melee weapons), Cleaving Edge (+15% melee crit multiplier), Pounce (+20% damage with leaps and charges).
- **Dexterity:** Quickdraw (+5% attack speed with bows), Deadeye (+3% crit, +15% crit multiplier), Light Step (+4% movement, +15 stamina), Tumbler (rolls cost 20% less stamina).
- **Dex / Int:** Splinter Arrows (+10% chance to pierce), Forked Path (+1 lightning arc), Venom Tips (10% chance to poison on hit).
- **Intelligence:** Kindling (+10% fire damage, ignites last 20% longer), Static Field (+10% lightning damage, +1 arc), Creeping Rot (+10% poison damage, +1 poison stack), Hoarfrost (+10% frost damage, chill 15% stronger), Clear Mind (skills recharge 6% faster).
- **Fortune:** Treasure Hunter (+9% rarity, +15% gold), Thrifty Pockets (+1 healing potion on the belt).

## Playstyle nodes (14: today's 12 kept, 2 new)

Today's twelve stay, each moved to the region that fits it: Bloodthirst, Shrapnel, Last Stand, Thorns, Twin Shot, Evasion, Piercing Shots, Ricochet, Lucky Strike, Thrifty, Quickened Mind and Spellweaver.

Two new ones use the enemy skills added this week:

| Node | Region | What it does |
|---|---|---|
| **Steadfast** | Strength | Stuns and freezes from creatures last 40% shorter |
| **Second Wind** | Dexterity | A roll that dodges an enemy skill's area gives back 25 stamina |

## Keystones (10: today's 6 kept, 4 new)

Kept: Berserker's Oath, Unbreakable, Blur, Assassin's Mark, Fate's Favour, Archmage (each moved to its region's far edge).

| New keystone | Region | Gives | Costs |
|---|---|---|---|
| **Immovable** | Strength | You can't be stunned, frozen or knocked back | You can't roll |
| **Blood Magic** | Int / Str | Skills cost Life instead of Mana, and 20% less | Your maximum mana is 0 (mana potions heal instead) |
| **Deadly Momentum** | Dexterity | +15% attack speed while moving | −10% attack speed while standing still |
| **Elemental Conduit** | Intelligence | Your status effects (ignite, chill, poison, shock) are 50% stronger | Your hits can't be critical |

## The window

The Passive Tree tab keeps its three columns, search, zoom, fit and full screen. What changes:
- **The map:** the web with the two class medallions. Allocated paths glow gold (like the example), notables have a soft glow behind them, and keystones are big framed hexagons.
- **Hover planning:** hovering any node lights the shortest route from your tree and shows "N points". Clicking "Allocate" on a far node takes the whole route if you have the points.
- **Left column:** the branch filters become region filters, plus a Strength / Dexterity / Intelligence counter.
- **Right panel:** the same, plus a **Refund** button: the gold cost, in town, only if nothing beyond the node depends on it.
- **The medallions:** a portrait of each class. I'd render it from our own hero models in the game's lighting, so no paid credits.

## Balance

- Small nodes stay at v3's size (+1.2% damage, +5 life, +0.6% attack speed, +0.5% crit…). A level-N character ends up about as strong as today; the change is in choice, not power.
- Keystones and playstyle nodes keep v3's numbers and caps.
- I'll check it with the same kind of headless runs as for the enemy skills: a level-10 and a level-30 archer and warrior on typical paths, against today's tree, aiming for damage and life within about ±10%.

## Saves, cost, rollout

- **Saves:** `TREE_VERSION` 4. Every character gets all their passive points back to spend again, with a one-off notice, as on the v3 rebuild.
- **Performance:** the map is drawn once into an image when the tab opens (≈ 60 ms for 380 nodes; 40 ms today) and adds about 0.1 ms a frame while the tab is open, nothing when it's closed. The stats are worked out when you allocate, not every frame. `npm run perf` before and after.
- **Build order (after approval):**
  1. Generate the web's layout and data in `shared/skills.js`.
  2. Stats, the new keystones and playstyle nodes, and refunds in the simulation.
  3. Quest points.
  4. The map and window in `src/ui/game-ui.js`.
  5. The medallion portraits.
  6. Balance runs, perf, docs (`docs/design/combat.md` §4.5).

## Questions for you

1. **Class starts:** two medallions, as in the example, or one shared centre as now?
2. **Refunds:** gold per point (Path of Exile's way), or a free full reset once, then gold?
3. **The four new keystones:** keep them all, or change any?
4. **Size:** about 380 nodes (about an eighth taken by level 40), or smaller (about 300, about a sixth)?
