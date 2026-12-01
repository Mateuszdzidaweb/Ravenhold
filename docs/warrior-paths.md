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
- **Two-handed weapons and the shield (28 Nov 2026, the user: the warrior should wear one-handed weapons and a shield, and two-handed weapons too):** a one-handed sword goes with a shield, a greatsword or a war maul takes both hands; equipping either way round moves the other to the bag (`invOp` in `shared/sim/items.js`). With a two-hander the left fist closes on the haft: whenever the left hand comes within 0.5 m of the grip (0.8 m fades it out), the weapon turns in the right fist so its haft runs from one hand to the other (`twoHandHold`, `TWO_HAND` in `src/render/meshy-warrior.js`). Three more library clips for two-handers (`assets/manifest.month1.json`; 9 credits): `two` (#4 Attack, an overhead two-handed cut), `reap` (#99 Reaping Swing, a two-handed sweep) and `judge` (#102 Sword Judgment, a leaping strike). With a greatsword his plain blows alternate the cut and the sweep, with a maul the hammer swing and the cut; Heavy Strike is the leaping strike, Cleave the sweep and Execute the cut. A sword and shield keep the one-handed slashes. `public/models/player_warrior.glb` 2,020 KB (was 1,861 KB).
- **His own gear, made with Meshy (28 Nov 2026, the user: nice models for what the warrior wears, sword, helmet and so on):** one look for every tier, Dark fantasy only, used in his hands, on the ground as loot and in the inventory:
  - Weapons and shield (`tools/blender_meshy_items.py`: `sword1_m0`, `sword2_m0`, `hammer_m0`, `shield_m0` in `public/models/items`, 4,000-6,000 triangles, textures 512 px, about 270 KB each, `MESHY_TIERS` in `src/render/item-models.js`): an arming sword, a greatsword, a war maul with an iron-banded haft, a heater shield with a boss and a raven.
  - Armour (`npm run warrior-armour`: the archer's fitting pipeline, `tools/blender_archer_armour.py`, run with `BODY=warrior` on the `warriorArmour` list → `public/models/warrior/<slot>_r0.glb`): a riveted nasal helm, a leather-and-iron cuirass with a gorget, shoulder caps and tassets, half-gauntlets (the Meshy fingers cut off; his own fists show) and tall riveted boots, each placed from his measurements, shrunk onto him and skinned to his skeleton, so they bend with him. He wears his piece in every slot at every rarity and tier: the premium pass shows the rarity's glow and the tier's wear or polish on it; the shared Blender sets remain for a slot with no piece. His chest, hair and shins stop drawing under them, as before.
  - Inventory pictures: renders of the same models (`npm run warrior-icons`, `public/models/items/icons/warrior/`, and the weapons' icons from `tools/blender_meshy_items.py`), through `MESHY_LOOK` in `shared/item-icons.js`, which the client fills in Dark fantasy.
  - 9 shapes (one cuirass made again: the first came out as a whole armoured bust with a helm and arms) and 8 textures: 260 credits, 269 with the three clips; balance 412 → 143 (`assets/meshy-month1.md`).

## 6. Round of 30 Nov 2026 (the user: gems to test, livelier moves, slower attacks, a buff bar)

- **Every gem for testing:** on a dev server, open the game with `?kit=gems` (or send the dev command `gemkit`): every gem in play that fits a skill of your class, at every grade in play, plus a stack of Gem Socket I and of Gem Socket II, one per skill of your class. For a warrior: Beacon and his ten (Sunder, Concussion, Aftershock, Rally, Wide Arc, Shockwave, Cyclone, Headsman, Trample, Counter). `gemFits` now holds the arrow and reaction gems to the archer's skills (a Multiply did nothing on a sword but could be socketed into Heavy Strike).
- **Slower swings:** `CLASSES.warrior.apsMul` 0.8: his weapons swing a fifth slower than their base (a Rusty Sword 1.3 → 1.05 a second), gear and passives on top as before. Damage per hit unchanged, so his plain-attack damage per second is a fifth lower.
- **Wind-ups:** Heavy Strike and Execute land 0.4 s after the click, Shield Bash 0.3 s, Ground Slam 0.45 s (`windup` in `ACTIVE`; 0.25 s before), so the figure draws back before the blow; the effects in `skill-fx.js` land with them.
- **The moves** (`MOVES` in `src/render/meshy-warrior.js`): each is a run of clip pieces cut round the blow measured on the model (the right hand's fastest moment), and each blow brings a hit-stop (the clips all but still for 0.04–0.14 s) and a lunge forward (up to 0.55 m, visual only). Plain attacks are a three-blow combo (slash, backslash, a heavy finisher; two cuts and a reaping finisher with a greatsword; the hammer swing with a maul), starting over after 1.4 s. Heavy Strike draws back and chops; Shield Bash steps in and drives the shield; Ground Slam rises and drives down; Leap Slam springs and lands in a slam; Whirlwind is one spin per hit (Cyclone adds spins); Execute is the upward cut; War Cry and Berserker Rage pound the chest then raise the sword and shout; Shield Wall and Unbreakable brace behind the shield; Riposte braces then cuts back; Shield Charge runs and hits with the shield on arrival.
- **Ten more Meshy clips (bought 1 Dec 2026, the user's go-ahead; 30 credits, 213 left):** a triple combo (#105, plain attacks: blows at 0.57, 1.20, 1.77 s), a double combo (#92, Cleave's two sweeps), a charged axe chop (#237, Heavy Strike), a thrust-slash (#240, Execute), a jump attack (#86, Leap Slam's spring and landing), a double blade spin (#91, Whirlwind's hits) and a 360° spin jump (#397, its finale), an angry stomp (#255, Unbreakable), shouting in fury (#51, War Cry and Berserker Rage), and a sword-and-shield alert stance (#580: a few frames of it, rocking gently, whenever he stands still in a fight). The clips that carry him across the floor have their hips held in place (the game moves him).
- **No more jumps (1 Dec 2026, the user: Cleave looked like teleporting):** measured frame by frame, Cleave threw his body 1.2 m off his spot and snapped back 51 cm in one frame; Execute 76 cm, Berserker Rage, Shield Bash and the two-handed attacks less. Two causes: the clips' travel was held at each clip's own first frame (a metre off in the combos and the thrust), and the moves were blended by fading a heavy weight, so the whole change came in the last frame or two. Now every clip but the walk, the run and the idle is held over his standing spot, moves crossfade by their share of the pose (`fadeTo` in meshy-warrior.js), and the lunges are small (12-22 cm). After: no move moves his hips more than 5.5 cm between two frames. Whirlwind's fast turns are the spin clip's own.
- **The blade lands with the damage (1 Dec 2026, the user: the damage showed before the sword hit):** each move's blow had been timed by the right hand's fastest moment, which comes 0.2-0.8 s before the blade crosses in front of him (in the triple combo the blade was still behind him when the hit landed). The sword tip was measured round his body, clip by clip, with each weapon in hand, and every move retimed to the moment the blade or the maul's head sweeps past in front: plain swings now reach an enemy ahead 0.25 s in (the server's hit: 0.26), Execute 0.4, Riposte 0.45, Cleave 0.27, Heavy Strike 0.4, for a sword and a greatsword alike. Heavy Strike is the charged slash again (the axe chop's blow went to the side).
