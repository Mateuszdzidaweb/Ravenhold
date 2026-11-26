# Warrior skill tree: Bulwark and Fury

26 Nov 2026, the user: "two skill paths, one a tank who raises defence and life, the other a damage warrior with attack and movement speed, each with a buff; and skill gems for the warrior's skills". The warrior's tree works like the archer's ([archer-paths.md](archer-paths.md)): **Heavy Strike** is his root; at each tree level (2, 5, 8, 11, 15, 20) he chooses one of two skills, a **Bulwark** one or a **Fury** one, and takes it at rank 1; ranks go to 5. Two picks of a way give its **mastery**, three its level-20 skill. The tree resets in town for gold, like the archer's. `WAYS`, `pathEls`, `ROOT_SKILL` in `shared/skills.js`; the Skills window draws it with two columns (`renderPaths` in `src/ui/game-ui.js`).

## 1. The tree

| Level | Bulwark (life, armour, stuns) | Fury (damage, speed, reach) |
|---|---|---|
| root | Heavy Strike: one enemy, 160% | |
| 2 | **Shield Bash**: one enemy, 130%, stunned 1 s (6 s cooldown) | **Cleave**: everything in front, 110% |
| 5 | **Ground Slam**: everything around, 140%, staggered 0.6 s (4 s) | **Leap Slam**: leap 9 m, 120% where you land (5 s) |
| 8 | **Shield Wall**: 8 s, +50% armour and +20% life (18 s) | **War Cry**: 8 s, +20% damage, +15% attack speed, +15% movement speed (18 s) |
| 11 | **Riposte**: 6 s, every blow on you is answered for 60% weapon damage (15 s) | **Whirlwind**: three spins, 75% each (2 s) |
| 15 | **Shield Charge**: dash at an enemy up to 9 m, 150% and a 1.2 s stun; enemies run through take half (8 s) | **Execute**: one enemy, 180%, double under 35% life; a kill with it ends its cooldown (8 s) |
| 20 | **Unbreakable**: 8 s, 40% less damage taken and 4% life back a second (30 s) | **Berserker Rage**: 10 s, +50% damage, +30% attack speed, +20% movement speed, hits heal 15% (30 s) |

Masteries (two picks; `MASTERY` in `shared/skills.js`, stats always on): **Iron Constitution** (Bulwark) +10% life and +15% armour; **Battle Fury** (Fury) +10% damage and +8% attack speed. The buffs' numbers grow with rank (`per`), and percent bonuses add to the mastery's and the gear's.

## 2. How the new pieces work

- **Stuns** (`Sim.stun` in `shared/sim/combat.js`): a stunned creature neither moves nor swings (`state: 'stunned'`, `tickEnemy`), like frozen without the ice; stars circle its head (status flag 128). A boss takes half the stun, an elite at most 1 s, and after one a creature is immune for 3 s (`TALENT.stun`). A stun on a player is a short chill. Skills carry `stun` seconds; a single hit applies it as it lands (`hitQ`), a Ground Slam with its first hit, a Leap Slam's landing with a Shockwave gem, a Shield Charge on arrival.
- **Shield Wall** raises `armorPct` and `lifePct` as a buff; the extra life comes with it (`fire`, kind buff) and goes when it ends (`recalc` clamps).
- **Riposte** is a buff stat, `thorns`: in `damage`, a creature's blow on the warrior strikes it back for that share of his weapon damage (`'riposte'` as the source, the `riposte` event draws it). Never against players.
- **Shield Charge** (kind `charge`, aimed at an enemy, `skillRange` = its 9 m): a leap along the line to just short of the target, 0.12–0.5 s; on arrival `chargeLand` hits the target and stuns it, and everything within 1.3 m of the run takes `share` of the hit.
- **Unbreakable**: `dr` (% less damage taken, in `damage`) and `regenPct` (% of life a second, `tickPlayer`).
- **Execute**: double damage against an enemy under the line; a kill with it clears its cooldown (the kill block; the `fx` event `reset`).
- **Berserker Rage** leeches like Leeching Venom (`leech` on the buff).
- The warrior's ways are no element: `damage` treats `bulwark` and `fury` sources as plain; his masteries have no imbue.

## 3. Gems (`shared/gems.js`, `cls: 'warrior'`)

One signature gem for each skill, dropping for warriors only (`pickGem(cls)`, `gemsFor`; archers find theirs); Beacon fits his buffs too.

| Gem | Skill | Grades I / II / III |
|---|---|---|
| Sunder | Heavy Strike | hits crack the armour: 25 / 35 / 45% less for 4 s (`sunder` status, flag 256) |
| Concussion | Shield Bash | the stun 50 / 75 / 100% longer, and everything within 2 m stunned half as long |
| Aftershock | Ground Slam | a second tremor 0.7 s later for 40 / 50 / 60% |
| Rally | the buffs | 25 / 40 / 50% longer |
| Wide Arc | Cleave | all round, 10 / 17 / 25% wider |
| Shockwave | Leap Slam | the landing stuns 0.5 / 0.7 / 0.9 s |
| Cyclone | Whirlwind | 1 / 2 / 3 more spins, 30% more mana |
| Headsman | Execute | the line at 45 / 50 / 55%; a kill gives 10 / 15 / 20 mana |
| Trample | Shield Charge | enemies run through take the full hit, stunned 0.5 / 0.75 / 1 s |
| Counter | Riposte | the riposte stuns 0.5 / 0.7 / 0.9 s |

Icons: `tools/paint-gems.py`, `public/img/items/gem_<id>.png`.

## 4. Checks and saves

`npm run check:warrior` (`tools/check-warrior.mjs`) plays it all through the Sim: the order and class rules, each skill, the stuns, the buffs' numbers, Execute, the charge, every gem, class-aware drops, a save, and an old warrior save (skills learned the old way are refunded as points, Heavy Strike kept: `restore` in `shared/sim/players.js`). `npm run check:skills` casts both classes' trees.

## 5. The figure (Meshy, 26 Nov 2026)

The Dark fantasy warrior is a Meshy model, `public/models/player_warrior.glb` (`player_warrior` in `assets/manifest.month1.json`: a broad bearded fighter in a gambeson with riveted shoulder plates, hands empty; the shape was shown untextured first; 20 + 10 + 5 + 25 × 3 = 110 credits in all), with Meshy's skeleton and 25 library clips: idle, walk, run, a right-hand slash, a left slash, a charged slash, a charged upward slash, a hammer swing, a ground slam, a jump-and-slam, an axe spin, a shield push, a block, a sword shout, a chest-pound taunt, a forward charge, a hit, a death, drinking, picking up, talking, a fist pump, two fidgets and the dodge roll. `src/render/meshy-warrior.js` drives it through the same interface as the code-built figure, like the archer's `meshy-hero.js` (whose hand fitting, look passes and helpers it shares):
- **Moves:** plain attacks alternate the two slashes (a hammer swings the hammer clip); the skills play their own pieces (`SEG`: Heavy Strike the charged slash, Shield Bash the push, Ground Slam the slam, Leap Slam the spring then the landing, Whirlwind the spin, Shield Wall and Unbreakable the block, War Cry and Berserker Rage the shout, Riposte the taunt, Shield Charge the charge, Execute the upward slash); upper body only while he walks, so the legs keep stepping. Fidgets when he stands about, the hit flash, the death clip.
- **Gear:** the sword or hammer sits in his closed right hand along the fingers' row (`gripPose`, the hand frame read off the mesh as the archer's bow is), the shield on the left hand with its face out of the back of the hand (`shieldPose`); both from the item models. Worn armour is the shared Blender sets fitted to his skeleton (`meshy-armour.js`), and his own chest, hair and shins stop drawing under a body piece, a helm and boots (the zones), so his cuirass can't poke through a jack.
- Until the model has loaded, the code-built figure (`src/render/hero.js`) plays its nearest moves.
