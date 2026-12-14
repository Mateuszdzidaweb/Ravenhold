# Ravenhold design: Multiplayer and technology

Architecture, accounts and saves, rendering and the performance budget (PERFORMANCE.md has the details). Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

## 5. Multiplayer and technology

### 5.1 Architecture
- **Client:** Three.js on WebGL2 (`src/`). Renders the world, smooths movement between server updates, and sends only what the player wants to do (move, attack, skill, use a door, chat).
- **Server:** Node with `ws` (`server.js`). Runs the authoritative simulation 20 times a second and sends the full state to every client.
- **Shared code:** `shared/` holds the map data, collision, 8-direction pathfinding with path smoothing, and the game rules. It runs on the server, and in the browser as an offline fallback when no server is reachable.
- **Zones** keep players apart, and each zone has its own navigation grid.

### 5.1b Channels (14 Dec 2026)
- **Why:** a load test (`PERFORMANCE.md`) showed the server copes with 100 players on one map, but a crowded map is heavy for players' computers and leaves too few creatures to go round. The user: "channels of 32 players… friends and party groups should be together".
- **What a channel is** (`server/channels.js`): a copy of the world, with its own creatures, chests, loot and dungeon copies. Every channel is its own `Sim`, all run by the one server process; `gameTick` ticks each and sends each its own updates.
- **Not per channel:**
  - The stashes: one Map shared by every Sim, so an account's characters in two channels can never each hold a copy.
  - Player ids.
  - The time of day: a new channel starts at channel 1's.
  - Map-editor saves reach every channel.
- **Joining:** a new player goes to the fullest channel with room (`CHANNEL.cap`, 32), so the world feels busy. A party can take a channel past 32, up to `CHANNEL.hard` (40). When every channel is full, a new one opens with the lowest free number. One left empty for 5 minutes closes; channel 1 always stays.
- **Changing channel:** from the Social window (G). Only in Ravenhold or the wilds, alive, out of a fight, and not within 10 s of the last change; never into a full channel. The server saves the character, takes it out of one world and puts it into the other at the same spot (`moveToChannel`), so a bounty's hunted creature and an escort start again as after a reconnect. The client clears the old world behind a "Changing channel" loading screen.
- **What the client is told:** each update carries its channel (`ch`) and, once a second, every open channel with how many are in it (`chs`). The top right reads "multiplayer · channel 2 · 28 online".
- **Tested** (`$P/chtest.mjs`, 12 checks):
  - 70 bots fill channels of 32, 32 and 6, and nobody in one channel sees another channel's players.
  - A switch keeps gold, level and bag.
  - Switching is refused when the channel is full, at once again, in a fight and in a dungeon.
  - An empty channel closes, and a new one takes its number.

### 5.1a Accounts and saved characters
- **Accounts** (`server/accounts.js`): a username (3–16 letters, numbers or _) and a password (at least 8 characters). Up to 8 characters per account, playable from any browser or device. The landing pages (§2.10) have **Log in**, **Create account** and **Try as guest**; an optional email can be given at sign-up (stored only, nothing is sent).
- **Passwords** are hashed with scrypt and a random salt per account; the password itself is never stored or logged. Logins compare in constant time, an unknown username takes as long as a wrong password, and 8 failed attempts from one address lock it out for 10 minutes.
- **Account screen** (the "Account" link once logged in): change password (needs the current one; logs out every other device), make a new recovery code (needs the password; the old code stops working), and log out on all devices.
- **Forgot password:** there is no email, so each account gets a **recovery code** (20 characters, shown as `XXXXX-XXXXX-XXXXX-XXXXX`, without look-alike letters). It is shown once when the account is created, with Copy and "I've saved it", and stored only as a scrypt hash. "Forgot password?" takes the username, the code (any case, dashes or spaces optional) and a new password. The code works once: using it logs out every device and shows a fresh code to save. Wrong codes count toward the same 8-attempt lockout as passwords. Accounts made before this have no code until they make one on the Account screen.
- **Sessions:** logging in gives the browser a random token (kept in `localStorage` `rh-session`) that lasts 30 days. The server only stores its hash (`data/sessions.json`), so logins survive a server restart. **Log out** ends the session on the server.
- **Character keys never leave the server** for account characters: the browser only sees a public character id. The game connection sends the token plus the character id (or a new character's name, class and look), and the server checks that the character belongs to that account.
- **Guests:** "Try as guest" works as before: the browser keeps a secret key per character (`rh-chars`) and the server keeps the character. On logging in, the game offers to move this browser's guest characters into the account; once moved, the guest key no longer works on its own.
- **Deleting** an account character (✕, with a confirmation) removes it and its save for good; it is refused while that character is in the game.
- **Files:** `data/accounts/<username>.json` (salt, hash, list of characters), `data/saves/<hash of key>.json` (one per character), `data/sessions.json`. All writes go to a temp file first, then rename. `DATA_DIR` moves the whole folder.
- **What a save keeps:** name, class, look, level, experience, gold, kills, finished quests, bag, equipment, skill ranks, skill bar, passive tree, unspent points and the smith's current stock, and **where you were** (zone, spot and facing; since 13 Nov 2026).
  - **Coming back:** you return to the same place. In the dungeon you return just outside the cave mouth, because its copy ends when you leave. If you quit while dead, you return to the town square.
  - **If the map changed:** a saved spot that's no longer walkable moves to the nearest open ground, or the town square if there's none. Saves from before this start at the town square.
  - **Not kept:** life and mana (full on login), buffs, cooldowns and loot on the ground.
- **When it saves:** on creation, every 15 s, on level-up, on finishing a quest, on disconnect, and for everyone online when the server is stopped (Ctrl+C / SIGTERM).
- **Loading checks the file:** levels, gold and points are clamped, unknown skills and passive nodes are dropped, and skills from the other class are ignored (`Sim.restore`).
- **One window per character:** opening the same character again saves and closes the older window ("opened in another window").
- **No server** (static hosting or offline): only guest play, saved in the browser (`rh-save:<key>`) every 10 s, on level-up and when the page closes.
- **Not yet:** email (and reset by email), deleting a whole account. Use HTTPS when hosting publicly, because the password is sent to the server as typed.

### 5.2 Rendering pipeline
WebGL2, sRGB output, ACES tone mapping, soft shadow filtering, rendering resolution capped at 1.5× (high-DPI screens). Post-processing goes through `EffectComposer`. Geometry is merged per material per building to keep draw calls low. Grass and flowers use instancing; trees and buildings are separate groups only where they need to fade.

### 5.3 Performance budget (1280×720, mid-range laptop)
The full budgets, rules and the `npm run perf` check are in `PERFORMANCE.md`.

| Item | Budget |
|---|---|
| Frame rate | 60 target, never below 45 |
| Draw calls | < 600 |
| Triangles on screen | < 2.5 M (grass is the biggest share) |
| Dynamic point lights | < 12 per zone |
| Shadow casters | sun (4096 px) + one point light indoors |
| Load to playable | < 4 s on broadband |

Measured on an M4 Pro (13 Nov 2026), GPU time per frame at 1440×900 in town: **18.2 ms before, 10.2 ms after** an optimisation pass (5.6 ms on frames that skip the shadow redraw):
- **Frame pacing** (`frame()` in `src/main.js`): at most 60 frames a second (120 Hz screens drew 120), 20 while the window isn't in focus.
- **Sun shadow** redrawn every other frame (`shadowMap.autoUpdate = false`), and fitted to what the camera shows (`fitSunShadow`): a 2048 px map over about 30 × 24 m instead of 4096 px over 68 × 68 m.
- **Ambient occlusion** at half resolution, and a light quarter-resolution bloom (`BloomLite` in `src/render/post.js`) added inside the grade pass instead of three's UnrealBloomPass.
- **Render size** capped at about 3.2 million pixels (was 4.2), 2.3 million on Retina screens on High (6 Dec 2026).
- **Leak fixed:** finished effects (arrows, glows, tracers) now free all their geometry and materials.
- **Don't** set a canvas `filter` before drawing many shapes: Chrome re-runs it per shape on the GPU. That crashed the GPU on load (world.js ground masks, the world map); draw the shapes, then blur once.

---
