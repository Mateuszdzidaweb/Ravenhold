# Archer skill tree: Fire, Lightning, Poison, Frost

How an archer grows in Ravenhold. **Built:** the tree, all 24 tree skills, the
mastery bonuses, the save migration, a paid reset, a balance pass and the deep
wilds for levels 8–20 (`shared/skills.js`, `shared/sim.js`, `shared/world.js`,
the Skill Tree tab in `src/ui/game-ui/skill-tree.js`, effects in `src/render/effects.js`
and `src/main.js`; tools in `tools/balance.mjs` and `tools/check-skills.mjs`).

## 1. How it works

- **Power Shot** is every archer's starting skill (level 1).
- **The rest come from the tree.** At levels **2, 5, 8, 11, 15 and 20** the
  player unlocks **one of four skills: Fire, Lightning, Poison or Frost**. The
  levels must be taken in order.
- **A chosen skill starts at rank 1, for free.** Every level gives one skill
  point, which raises a skill's rank up to **rank 5**: rank *n* needs the tree
  level + (*n* − 1). Each archer rank is worth 9/4 of a warrior rank, so rank 5
  matches the old rank 10. (Warriors keep 10 ranks.) Skill points can't buy a
  skill that wasn't chosen in the tree. By level 20 an archer has 19 points for
  7 skills that could take 28, so ranking up is a choice too.
- **Mastery:** choosing **2** skills of one element gives every arrow that
  element's chance effect (see §3). Mixed builds can master two elements.
- **Level 20** skills need **3** earlier skills of the same element.
- **New skills go on the hotbar** automatically if there's a free slot.
- **The Skill Tree tab** (Skills window, K) draws the tree: Power Shot at the
  root, splitting into four element branches that grow down through the six
  tree levels, with thin dashed links showing you can cross to a neighbouring
  element. Your own path through the tree glows in each pick's colour. Open
  choices pulse; click one to unlock it. Owned skills show their rank as pips,
  and a gold + when a point can go into them; click to raise the rank. The
  Skills tab still lists your unlocked skills for ranking up and dragging to
  the hotbar. A red badge on the Skills button
  counts unspent skill points plus tree choices waiting.
- **Old saves:** an archer saved before the tree keeps Power Shot; every other
  skill is refunded as skill points (all its ranks), and the player chooses in
  the tree again. Ranks above 5 are refunded too. Saves now carry `tree: 1`.
- **Resetting the tree:** the Skill Tree tab has a **Reset tree** button (click
  twice to confirm). It costs 20 gold per level and works only inside the town
  walls. Every rank above the free first one comes back as skill points; Power
  Shot keeps its ranks. (The passive tree still has no reset.)

The archer's old skills were reworked into the tree, keeping their ids so
their animations carry over: Explosive Arrow (Fire, level 2; level 5 since 24 Nov 2026, swapped with Incendiary Shot), Multishot →
Forked Volley (Lightning, 5), Rain of Arrows → Toxic Rain (Poison, 5),
Barrage → Hail Barrage (Frost, 5). Focus is gone.

**Every level offers four different kinds of skill,** so builds really differ:
at level 8 a movement skill, a turret, a cloud and a trap; at level 11 a damage
buff, a debuff, a healing buff and a defence buff; at level 15 a delayed
impact, a drifting orb, a spreading poison and an escape burst. Each skill has
its own icon. Across the tree each element gets an attack, a crowd skill, a
utility skill, a support skill and a finisher. Tree skills that were replaced
(Burning Ground, Glacial Arrow, Storm Focus, Envenom, Chain Lightning) are
refunded on load.

## 2. What each element is for

| Element | Plays like | Strong against | Weaker against |
|---|---|---|---|
| 🔥 **Fire** | Bursts, areas and burning; lines of fire through packs | Packs of enemies | A single enemy that keeps moving |
| ⚡ **Lightning** | Bolts that jump between enemies; fast shooting | Groups; fighting with others | One very tough enemy alone |
| ☠️ **Poison** | Damage that stacks up, then bursts | Tough enemies, long fights | Quick fights |
| ❄️ **Frost** | Slowing and freezing; the safest element | Dangerous melee enemies; playing alone | Raw damage |

**Looks,** kept within the dark palette: fire is warm `#ffa04a` embers and
flame with a flickering light; lightning is cold blue-white flashes that vanish
in a blink; poison is a dull, non-glowing yellow-green; frost is pale, matte
grey-white that lingers. Each skill's arrows fly in its element's colour, and
its icon carries the element's mark.

## 3. The tree

"% damage" is of weapon damage at rank 1; each rank adds the skill's `per`
(×9/4 for archers).

| Level | 🔥 Fire | ⚡ Lightning | ☠️ Poison | ❄️ Frost |
|---|---|---|---|---|
| **2** | **Incendiary Shot** *(shot)*: A burning arrow that sets its target alight. 145% weapon damage, 10 mana, no cooldown. (Swapped with Explosive Arrow on 24 Nov 2026, the user's request: at level 5 until then, a 150% arrow piercing a 12 m line on a 4 s cooldown; the piercing is a Pierce gem's now.) | **Lightning Arrow** *(bolt)*: A bolt of lightning that strikes one enemy, hard. 115% weapon damage, 10 mana, no cooldown. (Leapt on to up to three more enemies within 5 m of the last, each leap 85% of the one before, at 100% damage, until 21 Nov 2026: the leaps are the Chain gem's now. Forked into three from the target at 70% each until 20 Nov 2026.) | **Venom Shot** *(shot)*: A barbed arrow that leaves two stacks of poison. 120% weapon damage, 8 mana, no cooldown. | **Ice Shot** *(shard burst)*: Shatters on impact: shards burst out all round the target (3 m) and fly on behind it in a wide fan (90°, 7 m), each hit for 55% of the shot. Everything hit is chilled. (One shot in five grew an ice crystal where it struck, bursting 0.8 s later for 80% of the shot within 3.4 m and freezing 1.5 s, from 20 to 21 Nov 2026: that is the Charge gem's now.) 135% weapon damage, 11 mana, 2 s cooldown. (Only a 60° fan behind, 6 m, at 70% until 20 Nov 2026; the crystal added the same day.) |
| **5** | **Explosive Arrow** *(area)*: An arrow that bursts into flame where it lands, setting everything caught alight. 160% weapon damage, 14 mana, 4 s cooldown. (The level-2 shot until 24 Nov 2026: 130%, 12 mana, no cooldown; it took Incendiary Shot's place and cooldown.) | **Forked Volley** *(two arrows)*: Two charged arrows at your target; if another enemy stands close beside it (within 2.5 m of it and 20° of your aim), the second flies to that one, otherwise both hit the target. Each arrow Shocks what it hits: 4% more damage taken (from anyone) per Shock, up to 5 (20%), for 4 s from the last; and each may arc on to another enemy. 65% weapon damage per arrow, 10 mana, no cooldown. (A fan of five until 20 Nov 2026: too strong in a crowd. Shock added and the damage lowered from 85% the same day, to set it apart from Lightning Arrow: about 1.5x its damage to one enemy, half of it to a pack.) | **Toxic Rain** *(area)*: Three waves of tainted arrows fall over an area, poisoning on every wave. 60% weapon damage, 16 mana, 6 s cooldown. | **Hail Barrage** *(rapid fire)*: Six rapid frost arrows rained on your target and up to three enemies within 3 m of it (all six on a lone one), chilling them until they freeze; each hailstone splashes 35% of its damage on enemies within 1.6 m of the one it hits. 55% weapon damage per arrow, 14 mana, 3 s cooldown. (All six at one target, 45%, no splash, until 20 Nov 2026.) |
| **8** | **Flame Vault** *(movement)*: Leap up to 8 m and leave a patch of fire where you stood. Whoever follows you burns. 30% weapon damage, 16 mana, 7 s cooldown. | **Storm Rod** *(turret)*: Plants a charged arrow that strikes the nearest enemy every 0.8 s for 6 s. One rod at a time. 75% weapon damage, 20 mana, 10 s cooldown. | **Gas Arrow** *(lasting area)*: A toxic cloud for 5 s that poisons everything inside each second. Fire makes it explode. 55% weapon damage a second, 14 mana, 6 s cooldown. (40% until 24 Nov 2026: the user, too weak.) | **Frost Trap** *(trap)*: Sets a trap on the ground. The first enemy to step near it springs it, freezing everything within 3.5 m for 2.5 s and leaving the ground frozen for 4 s: whoever stands on it is chilled and cut by the ice (6% of the hit every half second). Two traps at a time. 95% weapon damage, 14 mana, 8 s cooldown. (80%, 10 s and no frozen ground until 24 Nov 2026: the user, more useful and powerful.) |
| **11** | **Kindle** *(buff)*: For 6 s, more damage, and your arrows often set enemies alight. 18 mana, 15 s cooldown. | **Conductive Mark** *(shot)*: Marks an enemy for 8 s: it takes 25% more damage from everyone, and every hit on it may arc to its neighbours. 80% weapon damage, 12 mana, 8 s cooldown. | **Leeching Venom** *(buff)*: For 8 s, half your arrows poison, and 40% of the poison damage you deal heals you. 18 mana, 15 s cooldown. | **Frost Ward** *(buff)*: For 6 s, a coat of ice: more armour, and anyone who strikes you is chilled. 18 mana, 15 s cooldown. |
| **15** | **Meteor Arrow** *(area)*: A great burning arrow that crashes down after a moment and leaves the ground on fire. 140% weapon damage, 24 mana, 12 s cooldown. (95% until 24 Nov 2026: the user, more damage.) | **Ball Lightning** *(drifting orb)*: Sends a slow ball of lightning drifting forward; it zaps up to two enemies near it four times a second. 55% weapon damage, 20 mana, 6 s cooldown. | **Contagion Shot** *(shot)*: Three stacks of poison, and the target is infected for 6 s: every 1.5 s a stack of its poison jumps to the nearest enemy within 5 m, and if it dies all its poison spreads to every enemy within 5 m. 160% weapon damage, 16 mana, 6 s cooldown. (130%, two stacks and the spread on death alone until 24 Nov 2026: the user, too weak.) | **Frost Nova** *(burst around you)*: A burst of ice around you that freezes every enemy within 4.5 m for 1.6 s. Your way out of a crowd. 100% weapon damage, 20 mana, 12 s cooldown. |
| **20** *(3 picks)* | **Phoenix Arrow** *(piercing line)*: A huge flaming arrow that pierces an 18 m line. Enemies it ignites explode when they die. 380% weapon damage, 30 mana, 12 s cooldown. | **Stormcaller** *(buff)*: For 8 s, shoot faster, and every arrow calls down lightning on its target. 30 mana, 20 s cooldown. | **Plague Swarm** *(hunting swarm)*: Looses a swarm of plague flies that hunts for 8 s: it feeds on the nearest enemy, biting twice a second (a stack of poison with every bite), and moves on to the next when it dies or after 3 s on one (another within 10 m). 55% weapon damage a bite, 26 mana, 12 s cooldown. (Toxic Bloom until 24 Nov 2026, which burst all the target's poison at once for 90% and weakened those hit: the user, too like the path's other skills. A save's Toxic Bloom becomes Plague Swarm, ranks, sockets and gems with it.) | **Blizzard** *(lasting area)*: A 5 s blizzard of ice arrows. Enemies who stay in it for 3 s freeze for 1.8 s. 30% weapon damage a tick, 30 mana, 14 s cooldown. (18% and 20 s until 20 Nov 2026.) |

Percentages are at rank 1; the numbers here are generated from `shared/skills.js` after the balance pass.

**Mastery** (2 skills of an element):

| | Mastery | Every hit… |
|---|---|---|
| 🔥 | Ember Arrows | 20% chance to ignite |
| ⚡ | Static Arrows | 20% chance to arc to a nearby enemy for 60% |
| ☠️ | Venom Arrows | 30% chance to add a poison stack |
| ❄️ | Frost Arrows | 25% chance to chill; 10% chance to freeze an already chilled enemy; your hits on chilled or frozen enemies deal 15% more damage (added 20 Nov 2026) |

**Statuses:**

- **Ignite:** burns for 60% of the hit's damage over 4 s. One per enemy; a new
  one restarts it at the hotter rate.
- **Poison:** each stack deals 40% of the hit's damage over 4 s. Up to 6 stacks
  per enemy, counting all players together.
- **Chill:** 25% slower movement and attacks for 2 s (stronger from some skills).
- **Freeze:** the enemy can't move or attack. A chilled enemy that freezes (Frost
  Arrows, Ice Shot, Hail Barrage) stays frozen 2.5 s; skills that freeze outright
  say how long (Frost Trap 2.5 s, Blizzard 1.8 s, Frost Nova 1.6 s, The Black Tide
  1.2 s). The enemy can't be frozen again for 4 s after. A frozen enemy takes
  50% more from every hit (30% before 9 Dec 2026), and one killed while frozen
  breaks like ice: shards flung all round, rime where it stood.
- **Shock** (lightning): a stack makes the enemy take 4% more damage (up to 5
  stacks, 4 s). Since 9 Dec 2026 a Shock also stuns the enemy for 0.5 s and
  charges it: the next hit on it deals 40% more and spends the charge (arcs cage
  it until then; it bursts on that hit). The stun and the charge come at most once
  per stun immunity (3.5 s), so Forked Volley's every arrow doesn't keep it
  charged; players take the stack only. Forked Volley always Shocks; Lightning
  Arrow 30%, Storm Rod 25% a strike, Ball Lightning 15% a zap, Stormcaller's
  arrows 20%, Conductive Mark 50%.
- **Gear chances** (any skill, any element; 9 Dec 2026): weapons, gloves, rings
  and necklaces can roll "chance to Freeze on Hit" (2–4% at item level 1; a 1.5 s
  freeze), "chance to Ignite on Hit", "chance to Poison on Hit" and "chance to
  Shock on Hit" (4–8% each). So a lightning archer can freeze, and a frost one
  burn.
- **Infected** (Contagion Shot): for 6 s a stack of the enemy's poison jumps to
  the nearest enemy within 5 m every 1.5 s, and all of it spreads if it dies.
  (Weak, Toxic Bloom's 20% less damage dealt, went with it on 24 Nov 2026.)
- **Burns and poison** ignore armour and can't be dodged.

**Example builds:**

- **Pure Fire, "Pyre":** Incendiary Shot → Explosive Arrow → Flame Vault →
  Kindle → Meteor Arrow → Phoenix Arrow. Burns packs down and vaults clear
  when they close in.
- **Pure Frost, "Winterbow":** Ice Shot → Hail Barrage → Frost Trap → Frost
  Ward → Frost Nova → Blizzard. The safest build: traps and novas keep
  everything at arm's length.
- **Fire and Gas:** Incendiary Shot → Explosive Arrow → Gas Arrow → Kindle →
  Ball Lightning → Phoenix Arrow. The gas clouds explode on your fire skills.
  It masters Fire and reaches Phoenix Arrow with 3 Fire skills before level 20.

## 4. Balance

### Rules for multiplayer and PvP

- Statuses are capped **per enemy**, not per player: one burn, one chill, up to
  6 poison stacks, and freeze immunity after each freeze.
- Each player has one Storm Rod at a time. Ground skills from several players
  can still overlap on the same spot; capping that is still to do.
- Against other players (PvP): burns and poison deal half damage, chill is half
  as strong, and freezes become a 1.5 s chill instead.
- Elite enemies (captains, pack leaders, the cave bear) freeze for at most
  0.6 s, and chill is half as strong on them.

### Balance pass

`npm run balance` (`tools/balance.mjs`) measures every tree skill: an archer two
levels above the skill's tree level, with a normal bow of that level, casts it
whenever cooldown and mana allow for 12 s, against one tough enemy and a pack of
four. Control (freezes, chills, weakening) is credited as damage saved. The
four skills at each level now score within about 15–20% of each other at rank
1. The pass weakened Meteor Arrow, Frost Nova, Frost Trap and Blizzard, which
were up to twice as strong as their rivals, and strengthened Ice Shot,
Incendiary Shot, Forked Volley, Storm Rod, Kindle, Ball Lightning, Contagion
Shot, Phoenix Arrow and Toxic Bloom.

Not measured, so judged by hand: survival (Frost Ward, Leeching Venom), Flame
Vault as an escape, Contagion Shot's spread on death, and Toxic Bloom in a full
poison build. Frost Trap scores a little high because the tool always lands it
under standing enemies.

**24 Nov 2026 (the user's round: Incendiary Shot and Explosive Arrow swapped,
Meteor Arrow, Gas Arrow and Contagion Shot stronger, Frost Trap stronger with
frozen ground, Plague Swarm for Toxic Bloom; scores at rank 1):** level 2
Incendiary Shot 35 (Lightning Arrow 25, Venom Shot 39, Ice Shot 71); level 5
Explosive Arrow 54 (Forked Volley 45, Toxic Rain 44, Hail Barrage 68); level 8
Gas Arrow 60 (49 before; Flame Vault 45, Storm Rod 45) and Frost Trap 126 (78
before: its pack damage 42 → 57, the rest the tool's credit for four seconds of
chill on enemies it always lands the trap under); level 15 Meteor Arrow 78 (68),
Contagion Shot 70 (55; Ball Lightning 65, Frost Nova 79); level 20 Plague Swarm
94 (Toxic Bloom 74; Phoenix Arrow 105–113, Stormcaller 100–106, Blizzard 148).

`npm run check:skills` (`tools/check-skills.mjs`) casts every archer skill
exactly as the hotbar sends it and fails if any does nothing.

## 5. The deep wilds (levels 8–20)

The town map now runs east to x = 132. Beyond the woods are new areas, with
creatures that reuse the wolf, bear and bandit models at new sizes and colours.
Some **resist one element by 25%**, never more, so every build still works:

| Area | Where | Enemies | Levels |
|---|---|---|---|
| Marauders' Road | just past the woods, on the road | Bandits and a captain | 8–12 |
| Blighted Hollow | north-east | Blighted Wolves (resist poison) | 10–13 |
| Ashen Glade | south-east | Ashen Bears (resist fire) | 13–16 |
| Frostfang Ridge | far south-east | Frostfang Wolves (resist frost) and a pack leader | 12–16 |
| The Warcamp | far north-east | Marauders, two captains and **Warlord Brannoc** (boss, resists frost) | 15–20 |
| The Old Den | far east | Stormhide Bear (elite, resists lightning) | 18–19 |

### Quests

The deep wilds are part of **Act 1, "Smoke over Ravenhold"**: 22 quests from
level 1 to 20 in `shared/quests.js`, listed with their objectives and rewards
in `docs/act1-quests.html` (`npm run quests:page`). `npm run check:quests`
plays the whole act through the game rules.

## 6. Visuals

- Element skills fly as glowing arrows with a trail in their element's style:
  rising embers, crackling sparks, falling green drips or drifting frost.
- Each element lands differently: a burst of flame and light, small forked
  bolts, a green splash, or a spray of ice.
- Casting a tree skill flares in the archer's hand. Buffs (Kindle, Leeching
  Venom, Frost Ward, Stormcaller) swirl their element around the archer while
  they last.
- Meteor Arrow drops a burning rock from the sky. Phoenix Arrow trails two wings
  of fire. Frost Nova and a sprung Frost Trap burst into a ring of ice spikes.
  Lightning arcs are brighter and glow.

## 7. Still to do

- Warriors don't have a tree yet.
- Ground skills from several players can still overlap on the same spot (only
  Storm Rod is limited to one per player).
- The deep wilds have no new models: their creatures are recoloured wolves,
  bears and bandits.

## Gem sockets (20 Nov 2026)
Every learned skill can hold up to two skill gems: twelve that tune it (Brutality, Haste, Thrift, Reach, Multiply, Lingering, Executioner, Ambush, Siphon, Overcharge, Echo, Frenzy) and, from 21 Nov 2026, ten that change it: the shapes Pierce, Rain and Salvo (one per skill, on single-arrow skills), the strikes Chain, Charge and Blast (any number, on arrow and area skills; Charge bursts in the skill's own element), and Potency and Tempo, which read the skill they sit in (Potency strengthens the skill's own status, on skills with an element; Tempo ramps a skill without a cooldown and shortens one with); three grades each; and six signature gems (21 Nov 2026) that each fit one skill and remake it: Tether (a Storm Rod cast plants two rods, lightning between them), Mantle (a Blizzard that moves with you), Shower (Meteor Arrow as several smaller meteors), Comet (Flame Vault lands in a burst of fire), Vortex (Frost Nova drags enemies in first), Miasma (enemies dying in a Gas Arrow cloud become new clouds). Two arrow gems (22 Nov 2026) fit any skill that shoots arrows at enemies, and both at once: Multiply (one more arrow: two instead of one, three instead of two, the extra one for 60/80/100% of the hit) and Pierce (every arrow flies on through its target and 4/6/8 m past it, hitting everything in its path). Four reaction gems (23 Nov 2026), one for each element, fit every skill of that element that hits enemies and play on the statuses the skills leave: Shatter (frost: hits on a chilled or frozen enemy +15/25/35%, a frozen kill bursts into chilling shards), Wildfire (fire: an enemy that dies burning passes its burn to those within 3/3.5/4 m), Overload (lightning: hits Shock, and at 5 stacks the enemy discharges 120/150/180% of the hit on everything within 3 m) and Rot (poison: +2/3/4% a stack of poison on the enemy). Four more signature gems (23 Nov 2026) fill the gaps: Cluster (Explosive Arrow bursts into 3/4/5 bomblets round the spot, 60/55/50% of the hit each), Singularity (Ball Lightning drags every enemy within 3.5/4/4.5 m along with it), Minefield (Frost Trap lays three smaller traps round the spot, each springing on its own) and Beacon (Kindle, Leeching Venom, Frost Ward or Stormcaller also covers every ally within 8/10/12 m). Three more arrow gems (23 Nov 2026): Return (the arrow flies back to you after its flight, striking its target again and everything in its way for 50/65/80%; a piercing arrow turns at the end of its line), Fuse (each hit plants a fuse worth 30/35/40% of it, up to five, which go off together a second after the last on everything within 2 m, or at once on a death) and Ballista (the cast plants a turret at your feet that fires the skill at the nearest enemy every 0.6 s for 6 s at 50/60/70%, for 1.5× the mana; one at a time). Since 23 Nov 2026 every gem is grade I (`GRADE_CAP`), and the socket picker lists only the gems that fit the skill. Since 22 Nov 2026 only the signature gems (eleven with Cascade and the gap fillers), the five arrow gems and (23 Nov) the four reaction gems are in play (`GEM_FAMS_LIVE` in `shared/gems.js`): the general gems don't drop and can't be set, and one a character still holds does nothing until they are switched back on. Lightning Arrow's leaps and Ice Shot's crystal are the Chain and Charge gems now, set aside; the Cascade gem (23 Nov 2026), a seventh signature gem that fits both skills and does a different thing on each, gives them back: on Lightning Arrow the bolt leaps on to up to 2/3/4 more enemies within 5 m, each leap 85% of the one before; on Ice Shot 20/30/40% of shots grow the bursting ice crystal (80% of the hit within 3.4 m, freezing 1.5 s); its description lists each skill's line. A Gem Socket I item opens a skill's first socket, a Gem Socket II its second; both are used in the Skills window, under the skill. Two more signature gems (24 Nov 2026): Snare (Frost Trap: the sprung trap first drags every enemy within 5/6/7 m onto it, not bosses, so the whole pack is frozen) and Downpour (Toxic Rain: six waves instead of three, each 70/80/90% of a wave, following the enemy nearest the spot); Minefield lays four mines now (2.3 m ring, 60% the size, 60/75/90% of the hit) and each springs twice, re-arming 2 s after its first blast. The rules and numbers are in `docs/design/combat.md` 4.4a.

## Poison effects (8 Dec 2026)
In Dark fantasy the poison skills draw with the warrior's particle kit: acid splashes off the hits, green smoke rolling over the ground, a dripping cloud over Toxic Rain, a lasting gas cloud and Plague Swarm's circling flies ([effects.md](design/effects.md)).

## Fire, frost and lightning effects (8 Dec 2026)
In Dark fantasy the element hits and the big skills get the warrior's particle kit on top of their own effects: embers and soot, ice chips and cold mist, or blue-white sparks where an arrow lands; soot and embers over a molten crack under Meteor Arrow; a burst of flame where Phoenix Arrow ends; cold mist rolling out of Frost Nova and Blizzard; sparks thrown off Ball Lightning's burst. The big ones punch the camera (Meteor Arrow, Frost Nova, Phoenix Arrow, Ball Lightning, Blizzard). See [effects.md](design/effects.md).

## Cast effects for the buffs and mid-tier skills (9 Dec 2026)
In Dark fantasy the warrior's particle kit also goes on Kindle (embers and sparks round him), Frost Ward (cold mist and glints, no flat ring), Stormcaller (sparks and dust where the bolt strikes him), Conductive Mark (sparks rising off the marked enemy), Flame Vault's take-off (soot and embers), Storm Rod's landing (a burst of sparks) and Frost Trap's landing (cold mist and ice chips), each with a small camera kick for your own casts. Details in `docs/design/effects.md`.
