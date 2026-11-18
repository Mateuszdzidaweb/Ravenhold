# Ravenhold design: User interface

The HUD, windows, tooltips, the chat and log, and the players' Item Guide. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 2.10 User interface
Blackened iron with worn gilt. Fonts: **Cinzel** for headings and names, **Alegreya Sans** for body text. The layout follows the three UI mockups (bottom bar, Character window, Skills window). Classic and High fantasy keep the original HUD.
- **The front door (14 Nov 2026; `src/ui/landing.js`, `landing.css`):** one painting behind every page: Meshy's sharp repaint of the mock-ups' harbour at dusk (`tools/meshy-image.mjs`, `public/img/harbour_1x/2x.webp`), mirrored so the open water, the ship and the castle sit under the headline and the lit houses under the card. It drifts slowly, embers rise and mist rolls along the quay (all still with reduced motion). A top bar (crest, The World / How to Play / News, Log in or Create account), a large headline with "N adventurers in Ravenhold right now", and a frosted card with gilt corners. **Welcome back** (log in: username, password with a show/hide eye, Remember me, Forgot password?, Try as guest), **Create your account** (username, optional email that is only stored, password and confirmation with hints, Terms and Privacy to tick), the one-time **recovery code** page and the **password reset**. Once in (account or guest), the **dashboard**: "Welcome back, <name>" over the rooftops, the character card with a live 3D figure (the same `preview.js` figure as the Character window, wearing their gear), gold, Life/Mana/XP bars and six tiles (Damage, Armour, Crit, Strength, Dexterity, Intelligence) from the server's view of the save (`POST /api/summary`, `Sim.preview`), a **Return to Ravenhold** card with where they are, a character picker and PLAY GAME, **Your time in Ravenhold** (total, this week, last session and a seven-day bar chart from the playtime the server now keeps in every save: `play` in `Sim.serialize`), and the **Current Quest** with a journal pop-up. The **Characters** page lists them as cards (select, delete, + New character), the **new-character** page shows the live figure while you pick a class and a look, and the **Account** page holds the password change, the recovery code and "log out everywhere". Guests see a bar inviting them to make an account; the footer keeps the Classic / Dark / High fantasy switch. The PLAY button waits until the models are loaded.
- **Bottom bar** (one framed panel):
  - **Left:** menu buttons with icons and keys: Character (I), Skills (K), Passives (P), PvP (O). Red badges show unspent points, and PvP glows red when it's on.
  - **Centre:** curved life (red) and mana (blue) bars with a gilt crest between them. Below them is the hotbar: LMB attack, RMB and 1–4 skills, then Q and E potions with counts and Space roll, with cooldown sweeps. At the bottom are the level and an XP bar with "XP current / needed".
  - **Right:** the current target (name, level, life bar) and active buffs with seconds left.
  - **Low life:** below 30% life, the life bar pulses red.
- **Top left:** a "Ravenhold" plaque with a castle icon (it shows the zone name) and a **Help [H]** pill that shows or hides the controls line.
- **Top right:** a square minimap in a gilt-cornered frame, with a north marker (the map is turned 45° with the camera, so north is at the top-right corner) and a magnifier that zooms the map ×1.8. The quest tracker sits in its own framed panel below.
- **Character window (I)** (one page, no tabs; the top redone on 18 Nov 2026 from the user's concept):
  - **Header:** a round class emblem (bow or sword), the name and "Level n · Class".
  - **Character / Equipment:** the live 3D figure ("Drag to rotate"; it redraws at most 20 times a second unless it's turning), with no frame: a warm glow behind it fading into the window, standing on a small disc of cobblestones that fades out at its edge (drawn once on a 256 px canvas, `createPreview(..., { stage: 'cobble' })`; the front door's figure keeps its plinth), with the slots named around it: Hood, Bow (Crossbow when one is worn), Gloves and Boots on the left; Necklace, Armour, Belt and, for warriors only, Shield on the right (warriors see Helmet, Weapon and Gauntlets). A worn item's slot is edged in its rarity colour.
  - **Character stats:** a bar under the figure that opens or closes the Stats side panel on the window's left edge (Offence, Defence / Utility, Attributes, Elements, set and Legendary bonuses); the panel's own Stats tab does the same. Open or closed is remembered in this browser (`rh-cwside`). Beside Oswin's wide forge the panel tucks away until you open it again.
  - **The Stats panel's look (18 Nov 2026, from the user's design concept; `statsSheet` and `statTip` in `src/ui/game-ui.js`):** a "Character Stats" title with gilt rules, "Level n · Class" under it, and a × that closes it.
    - **Cards:** Life (red, with a bar), Stamina (green, with a bar and "+n / sec") and Armour.
    - **Boxes:** Offence (damage, attacks a second, attack speed, critical chance, critical damage, move speed), Defence & Utility (block, frost and fire resistance, item rarity, gold found, potion belt), Attributes (each with what it gives you now) and Elemental Bonuses (the four elements in their colours, then penetration, skill levels, ignite, chill, poison stacks, arcs and status duration when you have them).
    - **Set & Legendary:** each Legendary you wear with its picture, name and effect, and a **View full effect** button that pins the item's whole tooltip; each set with how many pieces you wear and its bonuses (reached ones in green). With neither, a line says what goes there.
    - **Hover:** every number explains what it does and where it comes from; Armour also says how much it takes off a hit from a creature of your level (`armourDR`).
    - **Width:** two columns (640 px) when there's room left of the Character window, one column (350 px, the cards without icons) when there isn't; checked on each redraw, while the window is dragged and when the browser window changes size. The panel scrolls when it's taller than the window.
    - **Cost:** it is only built while the Character window is open, and the page is touched only when a number changed.
  - **Inventory** (as before): the bag's space, gold, Iron Scrap and Golden Stones in its header (each with a tooltip), the bag tools and the bag. Clicking a bag item opens its menu (Equip, Compare, Drop); clicking a crafting stone opens Use on an item and Drop (crafting.md). Right-click equips, sells or stashes as before.
  - **Bag tools:** filters (all, weapons, body armour, helmets, gloves, boots, shields, necklaces, belts, potions), a search box, and sort by bag order, type, rarity, level or quality. Sorting only changes the display, and items keep their real bag slot, so drag and drop works the same.
- **Skills window (K for Skills, P for Passive Tree):**
  - **Header:** a red crest, three tabs (**Skills**, **Passive Tree**, **Loadout**), and pills for unspent skill and passive points.
  - **Left sidebar:** Class / Weapon. Your class is selected, and you can look at the other class's skills (view only).
  - **Skills tab:** six skill cards in a 3 × 2 grid (painted icon tile, name, Rank n/10, unlock level or next rank, description, Upgrade button showing your points) next to a compact passive tree with a colour legend.
  - **Passive Tree tab:** the full tree. Every link and node is drawn in its branch colour (Might red, Fortitude amber, Agility green, Precision blue, Fortune lime, Arcana violet), dim until allocated; the centre glows gold.
  - **Loadout tab:** three saved hotbars (RMB and 1–4). Switching saves the current bar into the active loadout and puts the chosen one on the bar. They're kept per character in this browser.
  - **Footer:** a "Drag to hotbar" hint and Loadout 1 / 2 / 3 buttons.
- **UI size:** in the Help panel (H), choose **Small**, **Medium** (default) or **Large**. It scales the bottom bar, minimap, quest panel and title plaque.
- **Graphics (16 Nov 2026):** in the Help panel (H), choose **High**, **Balanced** (default) or **Battery saver**; kept in this browser (`GFX` in `src/main.js`).
  - **High:** how the game was before: 60 frames a second, up to 3.2 million pixels (1.5×), ambient occlusion every frame, edge smoothing.
  - **Balanced:** up to 2.2 million pixels (1.25×), ambient occlusion worked out every other frame (the last frame's is laid on again in between). It drops to 30 frames a second while it's calm: a window open (bag, skills, map, journal), or the hero standing still for 1.5 s with no creature within 20 m and no input. Any click, key, wheel or mouse move, or the hero moving, brings 60 back at once.
  - **Battery saver:** 30 frames a second, up to 1.4 million pixels (1×), no ambient occlusion or edge smoothing. At 1672×941 on Medium, the bar takes about 137 px of height and the minimap about 187 px. The setting is remembered in this browser (`rh-uisize`).
- **All windows** can be dragged by their title bar and remember where they were left. The Skills window opens anchored above the bottom bar.
- **Keys:** O toggles PvP (post-effects moved to Shift+F) and H toggles help. Typing in a text field (inventory search) never triggers hotkeys.
- **In the world:** nameplates on dark plates, health bars only when damaged, hovered or targeted, floating damage numbers, and a red rotating ring under the current target.
- **Cursors:** a sword over enemies, a door over doors, and an NPC cursor over people and other things you can use.
- **Windows** (Character, Skills, vendors) remember their position (`localStorage` `rh-winpos`); double-click the title bar to reset.

---

- **Item Guide (17 Nov 2026; `/guide`: `guide.html`, `src/guide/guide.js`, `guide.css`):** a page for players on what every item does. Linked from the Help panel ("Item guide ↗", Dark fantasy only) and from How to Play on the front page, and it opens in a new tab so the game keeps running.
  - **Sections:**
    - Basics: rarity, item level, class, quality, Item Rarity.
    - Gear types: a card per type with its pictures, base stats, names by level and the affixes it can roll.
    - Affixes: a table with the level-1 and level-30 ranges and which types roll each, plus a finder.
    - Crafting stones.
    - Potions: bottle sizes and the belt.
    - Materials, the forge and salvage: including the chance of each forge step.
    - Legendaries, Uniques and sets: every Legendary's effect and bonuses, the Unique name bonuses and the Huntsman's Garb.
    - Tips: loot filter, bag, quest items.
  - **Always current:** every number and list is read from the game's own rules (`shared/items.js`, `shared/maps/affixes.json`, `ATTR`, `ENEMY` for the boss names). Changes to items, affixes or stones show up there without editing the page. Only the short descriptions of each gear type and stone, and the chip names (`AFF_SHORT`), are written in the page.
  - **No cost to the game:** it is a separate page and doesn't run inside the game. It is public (not a dev page) and is built by `vite build` beside the dashboard.

- **Chat (17 Nov 2026; `m.t === 'chat'` and `CHAT` in `shared/sim.js`; `chatUI` and the `chat` event in `src/main.js`; Dark fantasy styling in `style.css`):** players talk to everyone online.
  - **Typing:** Enter, or the "Enter to chat" bar under the log, opens the typing line. Enter sends, and Esc or clicking away closes it.
  - **The log:** while you chat, it becomes a panel with its last 80 lines (scroll up for more) and **All / Chat** tabs; Chat shows only what players said. Closed, it shows its last few lines as before. Your own name is gold, other players' green. A player somewhere else shows where they are after their line ("· The Drowned Raven — Tavern"); someone in a dungeon or their house shows "elsewhere".
  - **Speech bubbles:** a parchment bubble with a tail sits just above the speaker's name, for players in the same place as you. Yours is a warmer gold. It stays 4 s plus a little per character (up to 9 s), then fades.
  - **Server:** up to 160 characters, control and invisible characters removed, whitespace collapsed. At most 5 messages per 8 s each; more get "You are sending messages too fast". A soft click plays when someone else speaks.
  - **Other themes:** Classic and High fantasy keep the plain log and bubbles; the server rules apply to them too.
- **Chat log fix (17 Nov 2026):** log lines with the `loot` class (picked-up gold, Oswin's forge, reroll and salvage, crafting stones) were taking the ground labels' `.loot` style and drawn off screen; `#chatlog div.loot` now resets it.
