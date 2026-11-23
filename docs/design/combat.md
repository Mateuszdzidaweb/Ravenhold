# Ravenhold design: Gameplay and combat

The core loop, controls, classes, attributes, active skills, the passive tree and resistances. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

## 4. Gameplay

### 4.1 Core loop
Take work in town → walk out of the gate → fight → earn experience and level up → return and claim the reward → rest, trade and socialise in town.

### 4.2 Controls
| Input | Action |
|---|---|
| Left click | Move, basic attack, use a door, talk to an NPC or vendor, pick up loot (click its label). Hold to keep walking |
| Right click | Use the skill on the right-click slot |
| 1–5 | Use the skill on that slot (5 added 18 Nov 2026) |
| Q / E | Healing potion / mana potion |
| Mouse wheel | Zoom. Hold it and drag to turn the camera (sideways, all the way round) and tilt it (up and down, 41°–74°); double-click it for the usual view. Outdoors only; the cursor turns into two arrows while you drag (Dark fantasy, 18 Nov 2026) |
| Space | Dodge roll towards the cursor (about 3.8 m; you can't be hit while rolling; 1.1 s cooldown; costs 40 stamina). Works standing, walking, running or fighting; the dive-roll always plays on the whole body (18 Nov 2026: from a run only the arms moved, so it didn't look like a roll) |
| I (or C) | Character and inventory |
| K | Active skill tree |
| P | Passive tree |
| Esc | Close windows; with none open, the menu (Resume, Settings, Back to dashboard, Log out; Dark fantasy) |
| N | Day / dusk |
| Enter | Chat |
| Mouse wheel | Zoom |

**Stamina (13 Nov 2026):** rolling costs stamina, so it can't be done all the time (`STAMINA` in `shared/skills.js`).
- **Numbers:** 100 stamina; a roll costs 40; it refills at 12 a second, starting 0.6 s after the last roll. That's about three quick rolls, then one every three seconds or so.
- **On screen:** a thin gold bar above the middle of the bottom bar. When there isn't enough for a roll it turns red with a red glow (and the Space slot greys). A refused roll flashes it brighter in place (it used to shake, which in the new centred bar made it jump) and says "Too winded to roll".
- **Items:** two bonuses can roll on them: **+maximum Stamina** (boots, body armour, necklaces; 8–16 at item level 1, up to about 91 on the best Legendary) and **Stamina regeneration** (boots, necklaces, helmets; 1–3 a second, up to about 11).
- **Character sheet:** shows stamina and its regeneration.

### 4.3 Classes and combat (server-authoritative)
The rules live in `shared/sim.js`, `shared/skills.js` and `shared/items.js`.

| | Warrior | Archer |
|---|---|---|
| Life (+ per level) | 120 (+14) | 90 (+10) |
| Mana (+ per level) | 60 (+5) | 80 (+7) |
| Base armour | 6 | 3 |
| Weapons | One-handed sword (+ shield), two-handed sword, two-handed hammer | Bow, crossbow |
| Starting kit | Rusty Sword, Buckler, Padded Jack, Heavy Strike | Short Bow, Padded Tunic (archer leather), Power Shot |

Until 18 Nov 2026 every new character was given the warrior's Padded Jack, which an archer can't wear. On loading, a character still wearing that untouched starting piece gets its own class's instead, and any other gear its class can't wear moves to the bag if there's room (`restore` in `shared/sim/players.js`).

- **Attack speed and reach come from the weapon.** Bows and crossbows fire real arrows; damage lands when the arrow arrives.
- **Armour** reduces incoming damage by `armour / (armour + 50 + 12 × attacker level)`, capped at 75%.
- **Shields** give a chance to block melee hits completely.
- **Critical hits:** 5% base chance, ×150% damage.
- **Regeneration:** life 1/s (+2/s after 5 s without taking damage); mana 4/s.
- **Levelling:** experience needed is `100 × level^1.25`. Each level gives +1 skill point, +1 passive point, full life and mana, and new stock at the smith.
- **PvP:** opt in with the PvP button. Only players who have both opted in can hurt each other, and only outside the town walls.

### 4.3a Attributes (14 Nov 2026; `ATTR` and `computeStats` in `shared/skills.js`)

**Mana regeneration (15 Nov 2026):** halved, the user found mana came back too quickly. Base 1.5 mana a second (was 2.8); the gear bonus "Regenerate X Mana per second" rolls 0.3-0.8 at item level 1, +0.06 a level (was 0.5-1.5, +0.12); items already rolled keep their numbers. With ordinary rare gear an archer now gets about 1.8 a second at level 1 and 2.7 at level 20 (3.3 and 5.2 before).
Strength, Dexterity and Intelligence. Each class starts with some and gains more every level automatically (warrior Str 15 +1.5, Dex 8 +0.5, Int 5 +0.3; archer Str 8 +0.5, Dex 15 +1.5, Int 10 +1; halved on 14 Nov 2026 after a level-42 archer came out far too strong).
- **Sources:** gear (+X Strength / Dexterity / Intelligence on most slots, and "+X to all Attributes" on necklaces, rarely) and the passive tree. The passive tree's attribute nodes give +2 (Strength on Might and Fortitude, Dexterity on Agility and Precision, Intelligence on Fortune and Arcana).

| Attribute | Per point |
|---|---|
| Strength | +0.4% armour; +0.2% damage with melee weapons |
| Dexterity | +0.2% damage with bows and crossbows; +0.04% attack speed; +0.02% crit chance |
| Intelligence | +0.25% Fire, Lightning, Poison and Frost damage; +1 maximum mana; +0.02 mana per second |

- **Balance (plain gear):** attributes add about +10% damage per second at level 20 and +16–19% at level 40, plus +7% (level 20) and +12% (level 40) elemental damage for an archer. Warriors get +17% / +29% armour. Attribute affixes roll 2–5 (+7% per item level) and "all Attributes" 1–3.
- **The rebalance of 14 Nov 2026, measured on a level-42 archer with Emberheart:**
  - Dexterity 164 → 104
  - attack speed +58.6% → +39.6% (1.82 → 1.60 attacks a second)
  - fire +89% → +70%
  - basic damage per second −23%, fire skills about −31%

  Other changes in the same pass:
  - Agility passives: 1.5% attack speed (the Fleetfoot notable 6%)
  - attack speed affixes: 3–7% (+1.5% per item level)
  - elemental damage affixes: 6–12% (+2% per item level)

  Items that dropped before keep their rolls.
- **Item rarity and gold found affixes (lowered 14 Nov 2026):** item rarity rolls 3–7% and gold found 5–12%, each growing +1.5% per item level (they were 6–14% and 10–25%, +3% per item level). They also come up less often (weight 0.6). On a level-29 Rare, that's 4–10% rarity and 7–17% gold (it was 11–26% and 18–46%). Items that dropped before keep their rolls.
- **Character sheet:** an Attributes box shows each attribute and what it gives you now.

### 4.4 Active skills

**The archer's Skill Tree window (15 Nov 2026, from the user's concept; `renderPaths` in `src/ui/game-ui.js`, styles `.st2-*` in `src/ui/style.css`).** The Skill Tree tab takes the whole Skills window: "Archer Skill Tree" with Power Shot at the root, its lines running to four element banners (Fire, Lightning, Poison, Frost; each shows "n / 6 Learned", or "Mastered" once two are chosen), then a row per tree level (Lv 2, 5, 8, 11, 15, 20) with each element's skill: its icon in a frame, its name and rank (n / 5). Learned skills glow in their element's colour and are joined by a glowing line from pick to pick; skills you can learn now pulse; the rest carry a padlock; a skill you can raise has a gold +. Clicking a skill shows it in the panel on the right: a big icon, its element and tier (Basic, Adept, Expert, Veteran, Master, Ultimate), rank, what it does, one button (Learn it / Raise to the next rank / Mastered / why not yet), its requirements ticked or crossed (level, a pick at each earlier level, three of its element for the level-20 skill, the level and skill point for the next rank), the element's mastery, and the paid reset. Footer: Learned / Available / Locked, Zoom - and +, Reset view. The tree fits the window by default (the window sits above the hotbar, so on a 900 px tall screen it shows at about 75%); zoom changes that. A learned skill's icon can be dragged to the hotbar. The rules are unchanged. **Painted skill icons (15 Nov 2026, the user's art):** `public/img/skills/<id>.webp` (cropped to the painting, 256 px, transparent, about 30 KB each), shown wherever a skill's icon sits in the interface (the tree, its detail panel, the hotbar, the skill cards, loadouts, buffs, drag ghosts) by `skillIcon` in `src/ui/game-ui.js`; a skill without one keeps its drawn icon (`SKILL_ART` lists those with one).

- **The archer's level-2 skills are its standard shots (14 Nov 2026):** Explosive Arrow, Lightning Arrow, Venom Shot and Ice Shot have no cooldown and fire at attack speed like a basic attack, paid for in mana. They keep their full damage (115–155% of weapon damage at rank 1, 218–283% at rank 5). Lowering it was tried the same day and reverted: a strong character's damage came from its Legendary bow.
One point per level. Each skill has 10 ranks; rank *n* needs the skill's level requirement + (*n* − 1). Learned skills are dragged onto the right-click and 1–5 slots.

| Warrior | Lvl | Kind | Archer | Lvl | Kind |
|---|---|---|---|---|---|
| Heavy Strike | 1 | Single target, 160% | Power Shot | 1 | Single target, 170% |
| Cleave | 1 | Arc in front, 110% | Multishot | 1 | 5-arrow fan, 70% each |
| Ground Slam | 3 | Circle around you, 4.2 m, 140% | Explosive Arrow | 3 | Area at a point, 3 m, 130% |
| Leap Slam | 6 | Jump up to 9 m, area on landing | Rain of Arrows | 6 | Area at a point, 4.5 m, 3 waves |
| War Cry | 10 | Buff: +20% damage, +30 armour for 6 s | Focus | 10 | Buff: +25% attack speed, +10% crit for 6 s |
| Whirlwind | 15 | Spin, 3 hits around you | Barrage | 15 | 8 rapid arrows at one target |

Percentages are of weapon damage at rank 1; every rank adds roughly 6–15%.

### 4.4a Gem sockets and skill gems (20 Nov 2026; `shared/gems.js`, `Sim.gemOp` in `shared/sim/items.js`, the hooks in `shared/sim/combat.js`)
Taken from Path of Exile 2's support gems (the user's request): items that go into a skill and change what it does, meant to be a big part of a build.
- **Sockets:** a skill holds up to two gems. **Gem Socket I** (a bag item, stacks to 50) opens a learned skill's first socket, **Gem Socket II** its second (it needs the first). Used in the Skills window: click a locked socket under the skill. Sockets belong to the skill id and stay when the tree is reset.
- **Gems:** bag items, one a cell, in three grades (I, II, III: about 1x, 1.5x, 2x the effect; the area's level decides which drops, `gemGrade`, a grade up from guardians and bosses). Click an empty socket in the Skills window and pick a gem from the bag; click a socketed gem to take it out (free, back to the bag). Each kind once per skill; the same kind may sit in different skills. Gems of a reset skill go back to the bag. Sold for 120 / 400 / 1,200 gold; never salvaged.
- **The twelve** (grade I / II / III): **Brutality** +30/45/60% damage, 15% more mana · **Haste** cooldown −30/40/50%, a no-cooldown skill cast 12/16/20% faster · **Thrift** 40/55/70% less mana, 10% less damage · **Reach** area and reach +35/50/70% · **Multiply** +1/+1/+2 arrow, leap, wave or zap; a single shot fires a second arrow for 50/65/80% · **Lingering** its statuses last +50/75/100%, its zones and buffs +30/45/60% · **Executioner** +40/60/80% damage below 35% life · **Ambush** +35/50/70% damage at full life · **Siphon** each hit heals 1.5/2/3% of max life (a third from bosses and guardians) · **Overcharge** every 4th/3rd/2nd cast deals double · **Echo** 25/37/50% chance to cast again for free 0.35 s later · **Frenzy** each cast +4/5/6% attack speed for 4 s, five stacks.
- **How they apply:** `gemMods` folds a skill's gems into one modifier object, cached as `p.G[s]` in `recalc`; `fire` reads it (damage, mana, cooldown and cast speed, projectiles, Overcharge's counter, Echo's queue `p.echoQ` run by `tickEcho`, the Frenzy buff), `damage` (Executioner, Ambush, Siphon by the hit's source skill), `imbue` (Lingering's duration factor), `spawnZone` (radius, duration, the orb's zaps). The client computes the same mods for the skill tooltips.
- **Drops** (`GEM_DROP`, `gemDrops`): creatures a gem 0.6% (elites 3%), a Gem Socket I 0.4% (2%), a II from elites 0.8%; wooden chests gem 4%, socket I 3%; iron chests 10%, 8%, II 2%; Rift Stones gem 35%, socket I 40%, II 10%; guardians gem 60% (a grade up), I 50%, II 20%; bosses a gem always (a grade up) and a second 35%, a Socket I always, a II 50%.
- **Checks:** `npm run check:gems` (the rules, every gem measured, save and reset, the test stock); the balance bot takes `--gems=brutality:3,echo:2`.
- **Transform gems (21 Nov 2026, the user: the first twelve "don't actually change the build that much"; from Path of Exile 2's support gems):** eight more gems that change how a skill is delivered, what its hits do and what it looks like. A gem is general and read through the skill it sits in (the user: gems shouldn't be split by element; the same gem does different things on different skills), and some only work on certain skills (`kinds`, `needEl`, `gemFits`: the picker greys the rest, `gemOp` refuses them, `restore` puts a gem that no longer fits in the bag). The skill tooltip and the picker say what a gem does on that skill (`descFor`, `gemDescFor`). **Lightning Arrow's leaps and Ice Shot's crystal moved into gems:** Lightning Arrow is a single bolt now (`kind: 'single'`, mult 1.0 → 1.15; with Chain III the bot has it where it was), Ice Shot keeps its shards (with Charge III ≈ the old Ice Shot).
  - **Shape gems** (`fam: 'shape'`, one per skill; skills that fire one arrow at an enemy, kinds single and cone, Ice Shot's shards still bursting at the target; `shapedShot` in combat.js): **Pierce** the arrow flies on through everything in its line, 9/11/13 m, each for the full hit (`pierceLine`); **Rain** the arrow comes down as three waves of arrows over 2.5 m round the target, 35/40/45% of the hit each, from 0.5 s after the shot (ground waves in `p.delayed`; 45/50/55% until the bot showed it beat Salvo on one enemy); **Salvo** three quick arrows 0.15 s apart, 45/50/55% each, 25% more mana.
  - **Strike gems** (`fam: 'strike'`, any number; arrow and area skills, not zones, buffs, the orb or the vault): they trigger from the skill's direct hits only (`prime` and the cast's number on the hits `fire` queues and on a ground wave's first hit; `Sim.strikeGems` from the hit loop in `shared/sim.js`), never from another gem's hits. **Chain** the cast's first hit leaps to up to 2/3/4 more enemies within 5 m, each leap 85% of the one before (a Multiply gem adds a leap; a bolt on a lightning skill, a streak in the element's colour otherwise: the `arc` event's `el`); **Charge** 20/30/40% of hits plant a charge on the enemy that bursts 0.8 s later in the skill's element: 80% of the hit within 3.4 m plus its status (frost freezes 1.5 s, fire ignites, lightning Shocks twice, poison two stacks; `CHARGE`, `CHARGE_IMB`; the burst is a delayed ground hit with the skill as its source, so the skill's own statuses come too; the `charge` event with `el`), one a cast, planted on whichever of the cast's hits lands first; **Blast** every hit bursts 40/50/60% of the hit within 2/2.5/3 m in the skill's element (the `blast` event).
  - **General gems that read the skill** (any skill, no family): **Potency** (`needEl`: skills with an element) makes the skill's own status stronger, by its element (`POTENCY`, an extra `imbue` table in `procs`): lightning skills Shock (one stack more) and arc on 15/22/30%; frost skills freeze a chilled enemy 15/22/30% (`frzChilled`); fire skills' burns are 50/75/100% hotter (`hotter`: the burn just lit, its damage up); poison skills leave one more stack. **Tempo** (`TEMPO`): on a skill with a cooldown, every other skill you cast shortens it by 0.5/0.75/1 s (`tempoCd`, in `fire`); on a skill without one, each cast in a row within 2 s deals 4/6/8% more, up to 5 times (`tempoRamp`, `p.tempo[s]`). (Four element gems that turned a skill into fire, frost, lightning or poison existed for a few hours the same day; saves holding them get a Potency gem, and a saved Crystal becomes a Charge: `GEM_RENAMES`, `migrateGem` in `restore` and `cleanStash`.)
  - **Balance (the bot, level 10, skilled, typical / good gear: packs, elite):** bare Lightning Arrow 15 / 10 s, 14 / 11 s; with Chain III 6 / 5, 12 / 8 (the old Lightning Arrow: 6 / 6, 14 / 9); Pierce III 12 / 9, 12 / 9; Rain III (at 55%) 10 / 10, 10 / 8; Salvo III 14 / 8, 9 / 7; Blast III 11 / 6, 12 / 10; Ember III 12 / 10, 12 / 10. Ice Shot 9 / 7, 8 / 6; with Crystal III 8 / 7, 7 / 5 (the old: 9 / 7, 7 / 5).
- **Signature gems (21 Nov 2026, the user: "would it be better to make the gems skill-specific?"): six gems that each fit one skill** (`skills: { id: name }` in `GEMS`, `gemFits` takes the skill; `fam: 'sig'`, one per skill; the picker greys them on every other skill with "Storm Rod only", `gemOp` refuses them: "A Tether Gem fits Storm Rod only"). They do what no general rule could, and give the zone skills, the vault and the nova (which no shape or strike gem fits) a transform gem of their own. They drop less often (`w` 3 each). Their numbers: `TETHER`, `SHOWER`, `COMET`, `VORTEX`, `MIASMA` in `shared/gems.js`.
  - **Tether** (Storm Rod): a cast plants two rods, the second 6 m back towards the archer (`fire`'s zone branch; `spawnZone` keeps two, so a cast's pair replaces the last), and on the newer rod's pulse a line of lightning crackles between them (rods up to 14 m apart): 40/55/70% of a strike to every enemy within 0.9 m of the line (`Sim.tether`, the `tether` event). **Mantle** (Blizzard): the Blizzard opens on the archer, wherever they aimed (`cast` fires it at once, no throw), and moves with them (`follow` on the zone, `tickZones`; the `zone` event's `fo`, the client's `posOf`); enemies in it freeze after 2.4/2.0/1.6 s instead of 3 (`freezeAfter` on the zone). **Shower** (Meteor Arrow): the meteor comes down as 3/4/5 smaller ones (65% of the radius), the first on the spot and the rest on a 1.5 m ring round it, 0.12 s apart, 50/45/40% of the hit each (so an enemy at the spot takes 150/180/200%, one at the rim one or two of them); only the first leaves burning ground and works the Strike gems (`groundAoe` in `fire`; `ev.pts` for the client). **Comet** (Flame Vault): the landing bursts: 80/100/120% weapon damage (at the vault's rank) to everything within 3 m, with the vault's ignite (`p.leap.src/imb/el`, the landing in `sim.js`; the `land` event's `r`). **Vortex** (Frost Nova): before the burst, every enemy within 7/8/9 m is dragged to 1.4 m from the archer over 0.3 s (`Sim.vortex` sets `e.pull`, `tickEnemy` slides them; not bosses, nor things that stand still, nor players, nor onto rock), and the nova hits all of them 0.3 s later than usual (the `vortex` event). **Miasma** (Gas Arrow): an enemy that dies inside the cloud bursts into a new cloud where it stood: 60/80/100% of the poison, three quarters the radius, 3 s; up to two from each cloud, two clouds deep (`Sim.miasma` from `damage` on a kill; a gas `boom`).
  - **Balance (the bot, skilled, typical / good gear: packs, elite), each skill as the main one, bare and with its gem at III:** Storm Rod (level 10) 43 / 59 s, 39 / 49 s, with Tether III 13 / 21, 10 / 16 (a pair of rods makes the rod a main skill worth the name; with one rod at a time the gem did nothing, since the rod expires before its cooldown lets a second out, which is why a cast plants both); Flame Vault (10) 22 / 29, 20 / 19, with Comet III 16 / 20, 14 / 16 (16 / 18, 12 / 15 at 160%, so trimmed to 120%); Gas Arrow (10) 19 / 33, 14 / 25, with Miasma III 21 / 35, 12 / 23 (a flavour gem: its clouds come from deaths inside the cloud); Meteor Arrow (16) 17 / 23, 16 / 21, with Shower III 16 / 25, 16 / 18 (a sidegrade: wider, staggered; 19 / 25, 15 / 18 at 36%); Frost Nova (16) 19 / 19, 12 / 14, with Vortex III 15 / 16, 13 / 14; Blizzard (20) 12 / 16, 12 / 10, with Mantle III 13 / 15, 11 / 13 (14 / 18, 13 / 15 at 1.8 s: the storm round the archer waits for the pack to come, so it freezes sooner to make up).
- **Testing them (21 Nov 2026):** on a `RAVENHOLD_DEV=1` server Mira the Herbalist also sells both sockets and every gem in every grade, 10 gold each, listed after her bottles (a Gems filter in her shop; `devStock`, `DEV_PRICE` in `shared/gems.js`, the buy in `Sim.invOp`, shown when the welcome message says `dev`). A real server sells none of it, and gems and sockets are never in any other shop.
- **Only the signature gems in play (22 Nov 2026, the user: "remove all gems for now or disable them and make only signature gems available"):** `GEM_FAMS_LIVE` in `shared/gems.js` (a Set of families: `'stat'` for the gems with no family, `'shape'`, `'strike'`, `'arrow'`, `'sig'`; `gemLive`, `liveGems`) says which families are in the game: for now `sig` and `arrow` (the arrow gems, next bullet). A gem of a set-aside family doesn't drop (`pickGem` weighs the live gems only), isn't in Mira's test stock (`devStock`: both sockets and the gems in play, 26 cards; 29 with Cascade, 23 Nov 2026), can't be set into a skill (`gemOp`: "Brutality Gems are set aside for now"; the picker greys it with "Set aside for now") and the guide leaves it out (its text counts the gems in play, and "Building with gems" lists each signature gem with its skill, and the arrow gems). Nothing is taken from a save: a set-aside gem already in a bag or a socket stays there (`restore` keeps it, so a full bag loses nothing) but does nothing (`gemMods` skips it; the bag tooltip says "Set aside for now, it does nothing", the socket dims it, `.gs-slot.off`, with "click to take it out"; it comes out as usual and the skill tooltip's gem line leaves it out). To bring the general gems back, add their families to the Set. `check:gems` first checks the default state (the stock, 600 drops, the refusal, a save with Brutality and Salvo socketed keeping them inert while its Tether works, taking one out), then switches every family on for the rest; the balance bot does the same when given `--gems=`. No perf run: nothing per frame changed.
- **Arrow gems (22 Nov 2026, the user: "a gem that fires an additional arrow, 2 instead of 1 or 3 instead of 2, and one that pierces through enemies, both only for skills that shoot arrows"):** Multiply and Pierce, reworked from the general gems into a family of their own, `fam: 'arrow'` (in play; a skill may hold both, `FAM_MANY`), for the skills that shoot arrows at enemies (`ARROWS`: kinds single, cone, pierce, multishot, barrage; not the skills whose arrow is a carrier for an explosion, nor zones, buffs, the orb or the vault). **Multiply** (`proj: 1, twin: 0.6/0.8/1`): one more arrow. On a single shot, Ice Shot or a piercing skill a second arrow follows the first 0.12 s behind, for the twin share of the hit (a hit queued after the cast's own, so no Strike gem fires from it; on Ice Shot it has no second shard burst; on Incendiary Shot or Phoenix Arrow it is a second line); on Forked Volley and Hail Barrage it is one more of their arrows (`G.proj` in the multishot and barrage branches of `fire`, the extra one at the twin share, aimed like the rest). It no longer adds waves, zaps or Chain leaps (those `G.proj` readers are gone). **Pierce** (`shape: 'pierce', len: 4/6/8`): every arrow of the skill flies on through its target and `len` m past it, hitting everything in its path for the full hit (`pierceLine`, `PIERCE_W` 0.9 m to either side): the line is `dist + len` long, so it always reaches its target, however far (the old Pierce's fixed 9/11/13 m line fell short of a far target). On a single shot or Ice Shot it is the shaped shot (`shapedShot`, which now also runs `attackExtras` on the target's hit); on Forked Volley and Hail Barrage (`lined` in `fire`) each arrow is a line towards its own enemy, Hail Barrage's splash dropped on them. Incendiary Shot and Phoenix Arrow pierce already, so Pierce is refused on them ("does nothing"), and a Pierce and a set-aside Rain or Salvo can't sit together (`gemOp`: "already holds a gem that changes how it shoots"). The skill event carries `shape`, `len` (how far past the target) and `twin` for the client. `check:gems`: Pierce I at a far target, both gems together (two lines), Forked Volley's third arrow and its two lines, Hail Barrage's seventh hailstone and its lines (splash off), Incendiary refusing Pierce and taking Multiply's second line, Multiply refused on a zone; deterministic by switching the skills' own statuses off while measuring (Forked Volley's arcs land at random; a Shock from one cast would raise the next).
- **Cascade (23 Nov 2026, the user: "a gem that will chain the lightning as we had before, and for Ice Shot it will blow up as we had before; one gem, and list what it will do on each skill"):** a seventh signature gem (`fam: 'sig'`, `w` 3, in play) that fits two skills, `skills: { larrow, iceshot }`, and does a different thing on each. `CASCADE` in `shared/gems.js` maps a skill id to its `mods` and its text; a gem's `mods(g, s)` and `descFor(g, A, s)` are given the skill it sits in (`gemMods(list, s)`: `recalc` and the client's tooltips pass it; without a skill the gem has no effect), and the bag description lists each skill's line ("Lightning Arrow: … Ice Shot: …"). **Lightning Arrow:** the bolt leaps on to up to 2/3/4 more enemies within 5 m, each leap 85% of the one before (the set-aside Chain gem's keys, `G.chain` and `G.chainShare`, so `Sim.strikeGems` and the `arc` events do the work; grade II is the old Lightning Arrow). **Ice Shot:** 20/30/40% of shots grow an ice crystal where they strike that bursts 0.8 s later: 80% of the hit to everything within 3.4 m, freezing it 1.5 s (the Charge gem's `G.charge`, `CHARGE`, the `charge` event; grade I is the old Ice Shot). One signature gem a skill as before, so it sits beside the arrow gems (a Multiply twin is not a prime hit and doesn't leap again); the picker greys it elsewhere with "Lightning Arrow and Ice Shot only" and `gemOp` refuses it the same way; both skills' descriptions name it; its icon is a bolt zigzagging down to a burst (`tools/paint-gems.py`). More skills: an entry in `CASCADE` and in its `skills`. **The guide (23 Nov 2026, the user: "add to our guide page all gems, what they do and to what skills they can be added"):** every gem card names the skills it fits, from the game's own rule (`gemFits` over the archer's skills, by level and element, each in its element's colour), a folded "Which gems fit each skill" list gives the other direction for the gems in play, and the set-aside gems sit in a folded list of their own with what they do at grade I and where they would fit, marked as not dropping and not settable (`src/guide/guide.js`). `check:gems`: the per-skill mods (and none without a skill), the refusal on Power Shot, 2 leaps at I and 4 at III (85% weaker each, none beyond 5 m), the crystal on Ice Shot (frost, freezing those within 3.4 m), Cascade beside Multiply, a save restoring it; Mira's test stock is 29 cards.
  - **Balance (the bot, level 10, skilled, typical / good gear: packs, elite):** bare Lightning Arrow 12 / 10 s, 10 / 10 s; with Cascade III 6 / 14, 5 / 9 (the leaps halve the pack times; an elite stands alone, so its times are the runs' spread); with Cascade III and Multiply III 5 / 6, 5 / 5. Ice Shot 8 / 8, 7 / 6; with Cascade III 7 / 6, 7 / 6. **Perf** (fresh servers, back to back, noon): frame at full speed 2.43 / 2.5 ms (town / fighting) before, 2.4 / 2.46 ms after; GPU busy at 60 fps 13.0 / 9.5 ms before, 9.3 / 12.7 ms after, each run failing the 12 ms budget in one scene and passing it by a wide margin in the other, as the same code did in the day's earlier runs: the machine after a day of tests, not the gem (nothing of it runs during the perf play, and the client's only change is the skill passed to `gemMods`); memory, leaks and errors pass.
  - **Balance (the bot, level 10, skilled, typical / good gear: packs, elite), each skill as the main one:** Lightning Arrow 15 / 17 s, 10 / 11 s; with Multiply III 8 / 7, 6 / 4 (a full second arrow: about twice as fast, as asked for; the share at I and II, 60 and 80%, is the lever if it proves too much); with Pierce III 9 / 16, 8 / 9 (packs, where the line finds a second and third wolf; an elite alone about the same); with both 7 / 7, 5 / 5. Forked Volley 10 / 10, 8 / 8; Multiply III 7 / 7, 6 / 5; Pierce III 8 / 9, 6 / 6. Hail Barrage 20 / 18, 16 / 12; Multiply III 20 / 14, 12 / 10; Pierce III 12 / 14, 11 / 11. Incendiary Shot 28 / 25, 23 / 20; Multiply III 15 / 17, 18 / 13 (no Pierce: it pierces already).
  - **Perf (noon, fresh servers, back to back):** last commit (b549aa3) town 1.8 ms / fighting 2.4 ms a frame, GPU busy 11.5 / 16.3 ms, 3223 objects; with the arrow gems 1.88 / 2.34 ms, GPU 11.9 / 16.5 ms, 3195 objects; memory 263 MB. Same within noise (no gem runs during the perf play; the client's second arrow and longer lines are the pooled arrows and streaks). Both runs failed the GPU-busy budget by the same margin that evening, the machine having run the bot, the films and two perf passes in a row (the morning's runs of the same code sat at 7–8 ms), and the after run's texture growth was 21 against a limit of 20 (the before run's 19): the machine, not the change.

### 4.5 Passive tree (reworked 14 Nov 2026, rebuilt bigger 18 Nov 2026, TREE_VERSION 3; `BRANCHES` and `PASSIVES` in `shared/skills.js`, drawn in `src/ui/game-ui.js`)
- **Why rebuilt (the user):** the passives gave too much too early, so the tree should be bigger with smaller bonuses and a slower climb, plus a few key nodes that change how a character plays (chances to pierce, to loose two arrows...).
- **Shape:** 253 nodes (151 before), one point per level. You start at the centre and can only take a node connected to one you already have. The keystones sit at radius 720 (520 before); the map frames the whole tree.
- **Branches:** six, each in its colour: Might (damage, red), Fortitude (life and armour, amber), Agility (attack and movement speed, green), Precision (critical hits, blue), Fortune (item rarity and gold found, lime) and Arcana (mana and the elements, violet).
- **Each branch:** a spine of seven small nodes (the 3rd and 6th "Greater", double strength), five clusters hanging off it on alternating sides (two smalls, a **notable**, a small beyond it, and attribute nodes), two **playstyle nodes** at the far ends of the 2nd and 4th clusters, and the **keystone** at the tip.
- **Smaller steps:** a small node gives about 40% of what it did: Might +1.2% damage (was 3), Fortitude +5 life (10), Agility +0.6% attack speed (1.5), Precision +0.5% crit (1.2), Fortune +2% rarity and +3% gold (4 / 6), Arcana +4 mana and +0.1 mana regeneration (8 / 0.3). Attribute nodes give +2 (was +5). Notables are about 60% of what they were (Brutality +7% damage and +1 damage, Iron Hide +25 life and +12 armour...), and there are five per branch.
- **Playstyle nodes (12, two per branch; gold-ringed diamonds on the map, "PLAYSTYLE" in the details panel):**

  | Node | Branch | What it does |
  |---|---|---|
  | Bloodthirst | Might | Every kill gives back 2% of your maximum life |
  | Shrapnel | Might | 15% chance a slain enemy bursts, dealing a quarter of its maximum life to enemies within 3 m (never a chain of bursts; not stones or bosses) |
  | Last Stand | Fortitude | Below 30% life you recover a quarter of it at once; once every 45 s |
  | Thorns | Fortitude | Enemies that hit you take 15% of the damage back |
  | Twin Shot | Agility | 12% chance an attack (or a single-arrow skill) looses a second arrow at another enemy within 6 m of the target (or the same one); in melee, a second blow |
  | Evasion | Agility | 7% chance to evade a creature's hit completely ("Evaded") |
  | Piercing Shots | Precision | 20% chance an arrow passes through its target to the next enemy within 8 m behind it, for 70% damage; in melee, a second enemy beside you for 50% |
  | Ricochet | Precision | 25% chance an arrow that kills flies on to the nearest enemy within 7 m |
  | Lucky Strike | Fortune | 6% chance a hit deals double damage |
  | Thrifty | Fortune | 15% chance a potion you drink is not used up |
  | Quickened Mind | Arcana | Skills recharge 10% faster |
  | Spellweaver | Arcana | Skills cost 15% less mana |

  Caps if gear ever adds to them: Twin Shot 50%, Evasion 30%, Piercing and Ricochet 75%, Lucky Strike 30%, Thrifty 50%, recharge 40%, mana cost at least half. Twin Shot and Piercing Shots work on basic attacks and single-target skills (`attackExtras` in `shared/sim/combat.js`); Bloodthirst, Shrapnel and Ricochet on kills (`killPerks`); Evasion, Thorns and Last Stand when you're hit (`damage`); Thrifty in `drink`; the skill ones in `cast` / `fire`.

  | Keystone | Branch | Gives | Costs |
  |---|---|---|---|
  | Berserker's Oath | Might | +22% damage, +7% attack speed | −25% armour |
  | Unbreakable | Fortitude | +10% life, +18% armour | −8% movement speed |
  | Blur | Agility | +10% attack speed, +8% movement speed | −10% life |
  | Assassin's Mark | Precision | +7% crit chance, +35% crit multiplier | −10% damage |
  | Fate's Favour | Fortune | +22% item rarity, +30% gold found, +2% crit | |
  | Archmage | Arcana | +14 Intelligence, +10% to every element, +35 mana | |

- **Attribute nodes (60):** small hexagons giving +2 to the branch's attribute (+5 before the rebuild), one beyond each cluster and one across the spine from it: Strength on Might and Fortitude, Dexterity on Agility and Precision, Intelligence on Fortune and Arcana.
- **Bridges:** mixed nodes join neighbouring branches at the fifth and seventh rings, so a build can spread sideways.
- **The map:** your class's weapon (a bow or a two-handed sword) in an ornamented ring at the centre, with a clover mark at each branch's gate; curved links and nodes in their branch colour, dim until taken and glowing once they are. Every node carries an icon for what it mainly gives (swords for damage, a star for crits, a bolt for attack speed, a boot for speed and stamina, a heart for life, a shield for armour, a gem for item rarity, a coin for gold, a drop for mana, a flame for the elements, a laurel for attributes); keystones are hexagons with a crest; available nodes pulse. Drag to move, wheel to zoom (0.6–3.2×), with +, − and fit buttons. The Skills tab shows the same map small. Tooltips give the node's kind, stats (penalties in red) and a keystone's description.
- **The tab's layout (after a mock-up, 14 Nov 2026):** three columns.
  - Left: the class list, then **branch filters** (a tick per branch; unticked branches fade on the map) and a **node legend** (allocated, available, locked).
  - Middle: a **search box** ("Find a passive…": nodes whose name, bonus or description don't match fade), the map with +, − and fit buttons, and a footer with the pan/zoom hint, a Reset view button and legend chips.
  - Right: the **details panel** for the node you clicked: its name in the branch colour, a large icon tile, "BRANCH · KIND", a line about it (a keystone's description), each bonus in its own box, an ALLOCATED / AVAILABLE / LOCKED pill, the cost against your points, an **Allocate point** button when it's available, how it connects to your path, and "Next from here": the unallocated nodes beyond it, clickable.
  - Clicking a node selects it (allocation is the button); hovering still shows the tooltip. Clicking the small map on the Skills tab jumps to the Passive Tree tab with that node selected. (Selection happens on pointer-up over the node the press started on: the map captures the pointer for dragging, so a node's own click never fires. A drag of more than 4 px selects nothing.)
  - **Full screen:** the ⛶ button on the map makes the whole Skills window fill the screen, with a taller map; ⤡ or closing the window (Esc) leaves it.
- **Cost:** the map is built when its tab opens (about 40 ms) and adds about 0.1 ms to a frame while it's open.
- **Old characters:** a character saved with an older tree (`tree` below 3 in the save) gets every passive point back to spend afresh (checked: a level-20 save got its 19 points back). Nodes that later vanish are refunded one by one.
- There is no paid respec of passives yet (the archer's skill tree has one).

- **Resistances: Frost, then Fire (17 Nov 2026; `frostRes`, `fireRes` in `AFFIXES`, `RES_CAP` in `shared/items.js`; `S.res` in `computeStats`; the `frost` / `fire` shares on creatures and the split in `Sim.damage`):** the first player resistances. Defence used to be only Life, Armour and Block, and nothing helped against the glacier's frost.
  - **Frost blows:** each glacier creature's blow is partly frost: its `frost` share in `ENEMY`.

    | Creature | Frost share |
    |---|---|
    | Rime Caster | 0.6 |
    | Crystal Matron | 0.5 |
    | Ice Golem, the Glacial Colossus | 0.4 |
    | Shard Golem, Bridge Warden, Frostfang Wolf | 0.3 |

    Armour reduces only the physical part. Frost Resistance reduces the frost part. A blow that was at least a third frost shows its number in icy blue over you, and the hit event carries `fp`, the frost part.
  - **Fire blows:** the Ashen Bears of the Ashen Glade (0.4), and the Hollow Deep's cultists (0.3) and the Hollow King (0.3), whose shrine keeps a fire pit and forge. Fire Resistance reduces that part. A blow that was at least a third fire shows in ember orange, and the hit event carries `bp`. The Pale cultists and the Herald stay as they were: the glacier is frost.
  - **Fire Resistance's effect:** at level 8–11 against a typical archer with no resistance, every fire creature hits within 1% of before. 30% Fire Resistance cuts damage taken by 12% (cultists) to 14% (Ashen Bears); 75% cuts it by 29–37%. `npm run check:rift` cave at level 8: 4/4 survived.
  - **Same difficulty without it:** an elemental blow is scaled by `ELEM_K`, so that with typical armour and no Frost Resistance it lands as hard as before frost existed. Typical armour is `ELEM_DR0`, a 32% reduction: what an archer in rare gear stops, measured at 0.31 for levels 8–12 and 0.32 for 15–22. A resistance therefore only ever helps.
  - **Effect against a level-17 creature:** 50% resistance cuts damage taken by 20% (Shard Golem) to 35% (Rime Caster); 75% cuts it by 30–50%.
  - **Balance check:** `npm run balance:glacier --runs=8` before and after, levels 15, 16 and 18, with no resistance on the archer:

    | Measure | Before | After |
    |---|---|---|
    | "Play well" wins | 351 | 352 |
    | Damage taken per second (sum) | 197 | 194 |
    | Potions | 24.1 | 26.6 |
    | Colossus wins (levels 15/16/18) | 5/4/6 | 4/5/7 |

    Without the scaling, the Colossus fell to 2/1/2 of 8 wins.
  - **Chill:** Frost Resistance also shortens Chill on you by the same share. Wardenstride still halves how much it slows.
  - **The affixes:** "+#% Frost Resistance" and "+#% Fire Resistance", 4–8% at level 1, +2% per level. It rolls on helmets, body armour, gloves, boots, shields and necklaces (`shared/maps/affixes.json`, editable at `/editor/affixes`), not belts. Resistance stops at **75%**. The character sheet shows both under Defence, with anything above the cap in brackets.
  - **Still to come:** Lightning and Poison would work the same way, once some creatures deal that damage. The Blighted Wolves are the natural fit for poison.
