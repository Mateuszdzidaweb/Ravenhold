# Sound credits

Every recording here is **CC0** (public domain): free to use, change and sell, with no credit required. They're credited anyway.
The files were trimmed, levelled, made mono (effects and ambience) and re-encoded by `tools/blender_sfx.py`, which maps each
game sound to its source clips. To rebuild, download the sources below, unpack the `.zip`/`.7z` files into `x_<name>/` folders
beside them (two download folders were used, joined with `:`), and run:

    blender -b -P tools/blender_sfx.py -- <first folder>:<second folder> public/sfx

| Source (opengameart.org) | Author | Used for |
|---|---|---|
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) (`80-CC0-RPG-SFX_0.zip`) | rubberduck | swings, hits, crits, fire, frost and magic spells, poison, rubble, roars, coins, items, gems, locks, anvil, stones |
| [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) (`80-CC0-creature-SFX_0.zip`) | rubberduck | the wolf howl, roars, grunts, troll war cries, potion bubbles |
| [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) (`sword_-_starninjas_1.zip`, `sword_clash_-_starninjas_0.zip`) | StarNinjas | sword swings, blocks |
| [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) (`RPGsounds_Kenney.zip`) | Kenney (kenney.nl) | footsteps, cloth (rolls), chop (hits), book pages, latch click, metal pot (anvil) |
| [AMB Morning Sounds (Perfect Loop)](https://opengameart.org/content/amb-morning-sounds-perfect-loop) (`amb_morning_0.ogg`) | | birds by day |
| [windy ambient noise](https://opengameart.org/content/windy-ambient-noise) (`windy_ambiance_0.ogg`) | | wind |
| [Crickets Ambient Noise - loopable](https://opengameart.org/content/crickets-ambient-noise-loopable) (`crickets_1.mp3`) | | crickets at night |
| [Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects) (`Seagull Ambient 1.wav`) | | gulls over the town |
| [Fire Crackling](https://opengameart.org/content/fire-crackling) (`fire-1_0.ogg`) | | the tavern's fire |
| [Dark Cavern Ambient](https://opengameart.org/node/131394) (`dark_cavern_ambient_002.ogg`) | Paul Wortmann | the cave's ambience |
| [Loopable Dungeon Ambience](https://opengameart.org/content/loopable-dungeon-ambience) (`dungeon_ambient_1_0.ogg`) | | music in the cave |
| [Medieval: The Old Tower Inn](https://opengameart.org/content/medieval-the-old-tower-inn) (`The_Old_Tower_Inn.mp3`) | RandomMind | music in town and the tavern |
| [Cathedral in the forest (ambient loop)](https://opengameart.org/content/cathedral-in-the-forest-ambient-loop) (`forest_2_0.ogg`) | | music in the wilds |
| [Battle Sound Effects](https://opengameart.org/content/battle-sound-effects) (`battle_sound_effects_0.zip`, used under its CC0 option) | | the bow shot |
| [Fantasy Sound Effects (Tinysized SFX)](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx) (`tinysized.zip`) | | the arrow's whistle |
| [Dog Snarl Grunt Grumble](https://opengameart.org/content/dog-snarl-grunt-grumble) (`dog_0.7z`) | | wolves' growls, a wolf's death |
| [Monster Sound Effects Pack](https://opengameart.org/content/monster-sound-effects-pack) (`monster_sfx_pack.zip`) | Ogrebane | bears' and the Hollow King's deaths, a wolf's death |
| [grunts of male death and pain](https://opengameart.org/content/grunts-male-death-and-pain) (`death pain grunts.wav`) | | the death cries of bandits, cultists, brutes and players |
| [Ice spells](https://opengameart.org/content/ice-spells) (`icespells.zip`) | bart | the Frost skills' cast (`icecast`) and a cold snap (`freeze`) |
| [Freeze Spell](https://opengameart.org/content/freeze-spell-0) (`freeze.wav`) | artisticdude | something freezing solid (`freeze`) |
| [Ice breaking/shattering](https://opengameart.org/content/ice-breakingshattering) (`IceShatters_0.zip`) | IgnasD | ice shattering (`shatter`), a long crack (`icecrack`) |
| [windy ambient noise](https://opengameart.org/content/windy-ambient-noise) (`windy_ambiance_0.ogg`, a 6.5 s slice) | | the Blizzard's wind (`gale`) |
| (downloaded, not used yet) [Monster Sound Pack, Volume 1](https://opengameart.org/content/monster-sound-pack-volume-1) (`monster-sounds-volume-2.zip`) | | |

Still made in code (`src/audio/sound.js`, `MADE`): the level-up and quest fanfares, the boss drums, a deep thump under slams, and the lightning crack.
