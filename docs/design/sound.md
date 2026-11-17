# Ravenhold design: Sound

Sound effects, music and how they are made and played. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 2.11 Sound (13 Nov 2026; `src/audio/sound.js`, files in `public/sfx/`)
Real recordings, all **CC0** from opengameart.org. Sources and authors are in `public/sfx/CREDITS.md`. `tools/blender_sfx.py` trims, levels and compresses them (about 3.6 MB in all). The first version, made entirely in code, sounded cheap and was replaced the same day.
- **Starting:** sound starts on the first click or key, because browsers allow nothing before. Effects are fetched and decoded then, in about 0.1 s locally. Everything pauses while the tab is hidden.
- **Combat:** sword swings, chop-like hits with a metal ring on crits, sword clashes for blocks, a real bow shot followed by an arrow's whistle (redone 14 Nov 2026; the first was a wooden creak), cloth for rolls.
  - Skills: fire whooshes, crystal chimes for frost, slime for poison, a spell for magic and portals, rubble and a deep thump for slams and landings.
  - Creatures: wolves growl like real dogs, bears and the Hollow King roar, cultists grunt, troll cries for war cries.
  - Deaths (redone 14 Nov 2026, the first ones weren't liked): men give a death grunt; wolves a dog's whine or creature cry; bears and the Hollow King a deep death roar (the King's slower and louder). There's no body-fall thud any more.
- **Your footsteps:** recorded steps, bright ones on cobbles, wood and rock, dull ones on grass.
- **World and UI:** coins, item drops, gem chimes for rare and better, potion bubbles, a lock for refusals, book pages for windows, a latch click for buttons, the anvil (or breaking stone) at the forge, gulls over the town.
- **Ambience by place and hour:**
  - town: birds by day, crickets at night, light wind
  - wilds: stronger wind, birds or crickets, a far-off howl at night
  - cave: a dark cavern bed
  - tavern: a crackling fire

  The cave has a long echo, the tavern a short one and the open air a little.
- **Music:** a medieval inn tune in town and the tavern, an ambient forest piece in the wilds, dungeon ambience in the cave, louder with drums under the Hollow King.
- **Still made in code (no fitting recording):** the level-up and quest fanfares, the boss drums, the deep thump under slams and the lightning crack.
- **Volume:** Sound and Music sliders in the Help line (H), remembered in the browser.
- **Format:** Ogg Vorbis, which Chrome, Edge and Firefox play. Older Safari versions may not.
