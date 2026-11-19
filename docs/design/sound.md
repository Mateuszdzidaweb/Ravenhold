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
- **Level-up and quest fanfares (redone again late on 18 Nov 2026; the user: a better level-up sound, and a quest sound that fits the game; `MADE` in `src/audio/sound.js`):** both are synthesized from new parts: **brass** (three polyBLEP saws a few cents apart, a filter that opens as the note swells, a late vibrato), a **choir** singing "ah" (four saws through the vowel's three formants), a **kettle drum**, a church **bell** (two copies a hair apart so it beats), and a **hall** (a small Freeverb) round everything.
  - **Level-up** (about 3.6 s plus a 1.6 s tail): the drum, a low boom and a soft crash, then a brass choir swelling on D major (D, A, D, F#, with the top A lifting in 0.4 s later), the choir above it, the bell from 0.4 s and a few sparkles.
  - **Quest done** (about 2.3 s plus a tail; it was a bright four-note chime): a horn's pick-up on A, then a soft drum, the bell and the brass and choir settling on D major.
  - **No clicks:** every part's last 25 ms now fades out (`mix`), so a bell or drum cut off before it has died away doesn't click (the earlier level-up sound clicked where its bells and sparkles ended), and the silent end is trimmed.
  - **Cost:** built once when sound is unlocked, one at a time with a pause between: 137 ms for the level-up and 60 ms for the quest sound in Chrome (the earlier level-up took about 95 ms). 0.9 MB of samples together. Recordings would sound richer still: CC0 fanfares would need a download (not done).
- **Volume:** Sound and Music sliders in the Help line (H), remembered in the browser.
- **Format:** Ogg Vorbis, which Chrome, Edge and Firefox play. Older Safari versions may not.

### NPC voices (18 Nov 2026; `src/audio/voice.js`, Dark fantasy)
Every line a quest giver says in the dialogue box is spoken, one line at a time. A new line, Continue, Farewell, the ×, Esc or walking away stops the one before.
- **Now: the browser's own speech** (`speechSynthesis`). Each NPC has a cast entry (`CAST`): man or woman, a pitch and a pace (old Wend and Brother Aldous slow and low, Tamsin quick, Jory young). Voices are picked from the browser's English ones, British and Irish first, natural voices before robotic ones (Apple's novelty, Eloquence and MacInTalk voices only if nothing else is installed). The n-th man of the cast takes the n-th male voice, wrapping round. On the Mac used for testing: Wend, Hesk, Corin and Jory get Daniel and Aldous, Fenn and Bram Rishi (each at their own pitch); Hale Moira, Tamsin Karen, Ysolde Tessa, Orla Samantha. It sounds different on every computer.
- **Later: recorded lines.** `node tools/voice-lines.mjs` lists every line (idle words, offers, turn-ins, in-progress lines, talk steps: 235 lines, about 20,000 characters) with a stable id in `assets/voice/lines.json`. A recorded line goes in `public/audio/voice/<npc>/<id>.mp3`, listed in `public/audio/voice/index.json` as `"<npc>:<id>": "<npc>/<id>.mp3"`; the game plays it instead of the built-in speech, so lines can be recorded NPC by NPC. Estimate (18 Nov 2026): about 72 Higgsfield credits for everything with its ElevenLabs voices (0.45 credits a 125-character line); the account had none, so nothing is recorded yet.
- **Settings:** a Voices switch and slider under Volume and Music (volume = Sound × Voices), kept in this browser.
