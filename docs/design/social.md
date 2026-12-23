# Ravenhold design: Playing together

The user (14 Dec 2026): "channels of 32 players… friends and party groups should be together, so we allow more than 32 to fit the party group", and chose to build parties too. Channels themselves are in `tech.md` (5.1b).

## Parties (14 Dec 2026)
- **Who:** up to 4 players (`PARTY.max`, `shared/sim/party.js`). Parties live in the server across the channels (`server/parties.js`, its parts in `server/parties/`), not in any one world. They aren't saved: a party ends when its members log off.
- **Inviting:**
  - From the Social window (G): its **Party** tab lists the players near you with an Invite button, or takes a character's name (they can be in any channel).
  - The invited player gets an "X invites you to their party" box with Accept and Decline. It lapses after 30 s, or when the sender leaves the party, is removed or joins another (`npm run check:parties`).
  - Only the leader invites. A player already in a party can't be invited.
- **The leader** (crown) can remove a member or hand over the lead. When the leader leaves, the next member leads. A party down to one breaks up.
- **Always one channel:**
  - Accepting takes you to the leader's channel, past its cap of 32 if need be, up to 40.
  - When a member changes channel, the others come along.
  - Someone in a dungeon or a fight follows as soon as they're out of it.
- **Dropping out:** a member who disconnects keeps their place for 2 minutes. Coming back with the same character puts them back in the party, in its channel; the rest see "X is back".
- **In the world** (`shared/sim/party.js`):
  - **Experience:** every kill is shared with the members within 40 m in the same place, each getting `xp × (1 + 0.2 × (n − 1)) / n`, so two get 60% each, three 47%, four 40%. Each member's share then follows the gap between the creature's level and theirs (`xpFor`, `docs/design/enemies.md`). Wild creatures keep their zone levels, so the members fight the same creature whoever hits first.
  - **Quest kills** ("kill 5 wolves") count for everyone near.
  - **No friendly fire:** members can't hurt each other, even with PvP on. The Beacon gem's buff already covers anyone you can't hurt, so it reaches the party.
  - **Stays the killer's:** the kill count, bounty contracts, and the killer's perks. Loot is personal since 15 Dec 2026 (below): each member near has their own roll.
- **Party frames:** on the left, a third of the way down, under any open window. Each shows name, level, a crown for the leader and a health bar, marked "far away", "fallen", "away" or "channel N".
- **Party chat:** `/p words` (or `/party`) in the chat line, to every member in any channel, shown as "[Party] Name:" in blue.
- **Tested:**
  - Bots (`$P/ptest.mjs`, 15 checks): invite by name, joining past 32, sharing with the member near but not one 80 m away, no hurt with PvP on, party chat to the party only, the leader's channel change bringing all three, only the leader inviting, removing, a reconnect back into the party, and a party of two breaking up.
  - Two test browsers: invite from the Social window, Accept, frames on both, `/p`, and the second player's experience rising from the first one's kills (0 → 120).

## Party dungeons (14 Dec 2026)
- **One copy for the party:** a member going into a dungeon joins the copy another member already has of it (`findPartyCopy`, `joinCopy` in `shared/sim/dungeons/copies.js`). Otherwise a new copy is made.
- **Level:** a new copy is at the level of the party's highest member in that channel.
- **Tougher with each member:** every creature still standing gets 60% more life as each member comes in (×1.6 for two, ×2.2 for three, ×2.8 for four). It isn't lowered when someone leaves.
- **Told to everyone in it:** the boss waking and falling, the way out, gates, braziers, guardians and Frost Runes. Each member gets the boss's quest credit and their own first-clear reward. A Frost Rune can be picked up by anyone in the copy.
- **The copy lasts while any member is in it** (`exitCopy`): walking out, logging off or a closed town portal only takes that member out. A member who falls while others are still inside wakes at the copy's start, as at the glacier's checkpoint.
- **Tested (bots, `$P/s3test.mjs`):** the second member joins the first's copy, creature life 118 → 189, a copy opened by a level-1 member made at the level-13 member's level, a fall with a member inside waking at the start, both told of the boss and the way out, and the copy going on when the other logs off.

## Friends (14 Dec 2026)
- **For accounts only:** a guest has no lasting name, and the Friends tab asks them to log in.
- **The list is saved on both accounts** (`friends`, lower-case usernames, at most 50; `server/accounts/friendships.js`), always both ways. Removing takes it off both.
- **Adding:** type an online character's name in the Friends tab. They get "X would like to be your friend" with Accept and Decline, which lapses after 60 s.
- **The list** (`server/friends/friend-list.js`) shows each friend's character, class, level and channel, or "offline, last seen as a level N warrior". It's refreshed every 3 s when something changed, from memory, not the account files.
- **Join** takes you to a friend's channel, past the cap of 32 (never past 40), on the usual rules for changing channel. Your party comes along. **Invite** asks them into your party.
- **Tested:** bots (`$P/s3test.mjs`: a request, both lists with channels, Join into a full channel, the list following, offline with the last name, kept on the account, removing) and two test browsers (adding from the Friends tab, Accept, Invite from it, then a shared Hollow Deep copy).

## Personal loot (15 Dec 2026)
The user chose this from a list of ideas for playing together: in a party, whoever clicked first took the rare item. Now every drop belongs to one player (`own`). The other players are never sent it, so they don't see it, hear it land or get its sparkle, and the server refuses it to anyone else, gold walked over included.
- **Alone:** the killer gets the drops, as before, and nobody passing by can take them.
- **In a party:** each member near (within 40 m in the same zone, the experience's rule, `PARTY.share`) has their own roll, made for them: their magic find, gold find, class and level, and potions in their size.
  - **A boss or a guardian** (whose life grows with the party in a dungeon): every member gets its full loot.
  - **Anything else, and chests:** each member gets a roll with the chance their share of the experience is worth, (1 + 0.2 (n − 1)) / n. That's 60% in a party of 2 and 40% in a party of 4, so a party finds about as much more as it earns more: 1.2 rolls a kill for 2, 1.6 for 4.
- **Kills and chests** are in `shared/sim/combat/` and `openChest` (`shared/sim/chests.js`). Each member's drops land a little apart.
- **Yours too:** the first-clear reward, what you drop from your bag (trade to give something), and what didn't fit after a quest, a bounty or a gem taken out.
- **A Rift Stone** killed by a party still schedules only one more Rift Stone.
- **How it's sent:** the snapshot marks each drop with its owner (`ow`, `shared/sim/snapshots.js`). `server/updates/send-updates.js` sends a player only drops without an owner or their own, and the `drop` event carries `o` so the others' clients stay quiet.
- **Tested:**
  - **The simulation** (`$P/ploot.mjs`, 9 checks): every drop has an owner; a player near but not in the party gets nothing; both members get their own drops, about 60% of the solo amount per kill in a party of 2 (63% over 300 kills); the snapshot marks the owner; a member can't pick up another's; your own pick-up works; a dropped item stays yours; a Rift Stone schedules one more.
  - **Two players in the test browser** (`$P/plui.mjs`): from one camp, Alda saw 22 drops and Bren 24, none in common; Bren asking for one of Alda's by id was refused.
  - The loot, quests, bounty, skills, warrior, gems, enemies and rift checks pass.

## Your party on the map, and pings (15 Dec 2026)
- **Party members:**
  - **On the minimap:** a bigger green dot with a white ring, and a green arrow on the rim towards any member out of view.
  - **On the world map:** a bigger green dot with their name, and "Party" in the legend.
  - Other players stay small and blue.
- **Pings** (`src/game/pings.js`):
  - **Making one:** Alt-click the ground, or Alt-click the world map (the map stays open, and you don't walk).
  - **In the world:** a thin gold beam with a pulsing ring stands there for 6 s.
  - **On the maps:** a pulsing gold ring with who made it on the world map; on the minimap, a gold arrow on the rim when it's out of view.
  - **Who sees it:** the server sends it to the members in your zone (`server/parties/talk.js`), at most 5 every 5 s. Without a party only you see it, and you're told so once.
  - **Cost:** at most 4 pings at once; the markers are made once and reused, and nothing runs while none is showing.
- **Tested** (`$P/plui.mjs`, 10 checks with personal loot, no script errors): the party forms; Alda's Alt-click pings without walking and reaches Bren 40 m away; Bren's Alt-click on the world map keeps it open and reaches Alda; pings fade after 6 s.

## Clicking a player (15 Dec 2026)
- **A bar at the top of the screen** (`createPlayerBar`, `src/ui/social.js`) appears when you click another player who isn't a PvP foe (a foe is attacked, as before). It shows their name, level and class, and these actions:
  - **Invite to party:** only shown when you can invite (no party yet, or you lead it); "In your party" otherwise.
  - **Add friend:** sends a friend request. It shows "Friend" if they're already on your list, and guests are told friends need an account.
  - **Message:** a private message (below).
  - **Trade.**
- **It stays** until you close it (×) or the player is out of sight: far away, in another zone, or gone.

## Private messages (15 Dec 2026)
The user: "add another option when click at the player, message and this should be a private message." The server part is `server/whispers.js`, alongside party chat, so a message reaches the player in any channel.
- **Sending:**
  - **Message** in the player bar, or on an online friend in the Social window's Friends tab, opens the chat line with "To Name:" in front (pink). What you type goes to that player only, by their id, so it's the right one even when two players share a name. After sending, the chat line goes back to talking to everyone.
  - **/w Name message** (also /whisper, /msg, /tell) in the chat line. Names can have spaces, so the longest name of a player online that the line starts with is who it's for, in any case.
  - **/r message** answers the last player who sent you one.
  - The chat line's hint shows these: "/w Name: private · /r: reply · /p: party".
- **Seeing them:** both players get a pink line in the log, "[From Alda] …" for the one it's for and "[To Bren Ash] …" for the sender. They show under All and Chat, never over anyone's head, and the one it's for hears a soft click.
- **When it can't be sent:**
  - Not online: "Bren is not online". If they came back with a new id, their name finds them when only one player online has it.
  - Unknown name: "Nobody online is called "X"".
  - Two players with that name: "2 players are called X: click the one you mean and choose Message".
  - Yourself, an empty message, or more than 6 in 5 s (`WHISPER`).
- **Limits:** up to 200 characters, cleaned like the world chat (no control characters, zero-width marks or bidi overrides). They aren't saved anywhere, and the server doesn't log them.
- **Tested** (`$P/whui.mjs`, three players in the test browser, two of them called "Bren Ash"; 11 checks): Message in the bar opens "To Bren Ash:"; only the Bren clicked gets it; the sender sees "[To …]"; the line goes back to everyone after sending; /r; /w finding two of a name; /w with an unknown name; /w in any case; nothing private in the public chat. No script errors.

## Trading (15 Dec 2026)
The user: "trade… it will open a window which will be in half and those 2 players can exchange items." The trade itself is in `shared/sim/trade.js` and the window is `src/ui/game-ui/trade-window.js`.
- **Asking:**
  - **Trade** in the player bar sends a request. You must be within 12 m in the same zone, both alive, and neither of you trading already (`TRADE_RULES`).
  - They get "X would like to trade with you" with Accept and Decline (the party invite box), which lapses after 30 s.
- **The window, in two halves:**
  - **Your half (left):** 12 slots, and the gold you offer out of what you have.
  - **Their half (right):** their 12 slots, their gold, and whether they've accepted.
  - Your bag opens beside it, with the Stats panel tucked away. Items you've offered are dimmed in your bag.
- **Offering:**
  - **Add an item:** right-click it in your bag, or drag it onto your half.
  - **Take it back:** click it in your half.
  - **What can't be traded:** potions (they stay on your belt) and quest items, the same things the stash refuses.
  - **Nothing moves until the end.** Offered items stay in your bag. If one is sold, dropped or used meanwhile, it leaves the offer, and gold is capped to what you have.
- **Accepting:**
  - Both press Accept.
  - Any change to either half takes both acceptances back.
  - For 2 s after a change Accept is greyed ("Look it over…"), so nobody can swap an offer just before the other clicks.
  - When both have accepted, the exchange happens at once. The server first checks that every item is still in its owner's bag, the gold is there, and both bags have room ("X's bag has no room for the trade" otherwise, with the trade left open).
  - Both characters are saved straight away (the `traded` event, `server/saving.js`), so a crash can't leave an item in two bags. Each player gets a line in the log: "You traded with X: you received 2 items and 250 gold".
- **The trade ends** when either player cancels (Cancel, ×, Esc), leaves, falls, changes zone or channel, or walks more than 20 m away. Both are told why.
- **Tested:**
  - **The simulation alone** (`$P/tradesim.mjs`, 18 checks): the swap and the gold; Accept refused just after a change, and a change taking acceptances back; an item gone from the bag dropping out of the offer; gold capped; a full bag refusing; walking apart, leaving and potions.
  - **Two players in the test browser** (`$P/trui.mjs`, 13 checks): the bar at the top; the request; both windows; right-click and drag into the offer, plus gold; a potion refused; both accepting; items and gold swapped; Cancel closing it for both. No script errors.

## The leaderboard and your statistics (18 Dec 2026; `server/leaderboard.js`, `src/ui/standings.js`)
One window, on L or from the Esc menu, with two tabs.

- **Leaderboard:** every character on this server, by level, then by experience into the level, then the older character first. Each row: rank, name, class, path, level, and a green dot for who is playing now. The first 100 are listed; your own row is lit, or stands under the list when you are further down.
- **Path** (`mainPaths` in `shared/skills/tree.js`): the elements or ways you have mastered (two picks), the one picked most first; before any mastery, your first pick; "None yet" below level 2.
- **My statistics:** monsters killed, elites, bosses, deaths; chests opened, Rift Stones destroyed, dungeons completed; quests completed, bounties fulfilled, time played. Counted on the server (`shared/records.js`) and saved with the character. Kills, quests, bounties and time reach back to the character's start. The rest was not counted before, so older characters start at 0, except that dungeons start from their Frostfang clears.
- **In a party** your statistics count the kills you land yourself; a cleared dungeon counts for everyone in it.
- **What it costs:** the list is read at most every 30 s for the whole server, and one player gets at most one answer every 2 s. With 50,000 characters the list takes 2 ms and one player's own place 1 ms, both from the index alone. A level shows up after the next autosave (15 s) and the next reading.
- **Never sent:** save keys, their hashes, account names.
- **Checked:** `npm run check:leaderboard` (order, ties, places past 100, privacy, caching, paths, an older database) and two players in the test browser.

## Class teamwork (15 Dec 2026)
The user chose it from the list of ideas: a reason to bring a mix of classes. Nothing changes for a player on their own. The numbers are in `TEAM`, `shared/sim/party.js`.
- **War Cry rallies the party (warrior):**
  - Every party member within 15 m also gets War Cry, at half its strength and for as long.
  - A member who already has a stronger War Cry keeps theirs: their own, or one from a Beacon gem, which gives it in full.
  - It looks like a smaller Beacon: a pillar of light and a streak to each member. They're told "Bren's War Cry rallies you".
- **Power Shot marks the party's quarry (archer):**
  - In a party, Power Shot marks its target for 6 s, renewed with every shot.
  - The archer's party members (not the archer) hit it 15% harder, or 6% against a player.
  - Four red-gold motes circle over it, and a ring closes in on it when it's first marked (`fx` bit 1024, `src/render/effects.js`).
- **The skill descriptions** say what each does in a party.
- **Tested** (`$P/team.mjs`, 14 checks):
  - **War Cry:** it rallies a member 5 m away at half strength, but not one 30 m away nor a player outside the party. A member's own War Cry isn't replaced. Alone, there's no rally.
  - **Power Shot:** it marks the target. A party member gets +15% against it, but not the archer or an outsider. The snapshot carries the mark, it wears off after 6 s, and alone there's no mark.

## The Exchange and the market board (15 Dec 2026)
The user: "make one of the buildings accessible, add an NPC which will be a marketplace".
- **The building:**
  - The three-storey stone hall on the north side of the square, beside the clock tower, is now the Exchange. Its door is on the square, with a hanging sign.
  - It's in `town.json` as `portal: 'market'`, `sign: true`, with the door moved 1 m west, clear of the tower.
  - Inside is a shared room like the tavern's, with no PvP (`ZONES.market`): the broker's counter with her ledger, scales and coins, shelves, a hearth, a table of wares, crates, barrels and sacks (`MARKET_PROPS`). It's built by the same code as the farmhouse (`src/render/world/rooms/room-shell.js`) and lit the same way, so no new shaders.
  - It's warmed up a few seconds after the farmhouse, so the first visit doesn't stutter.
  - On the world map, the trader marker sits at its door, labelled "The Exchange".
- **Hesper Vane, Broker** stands behind the counter. Clicking her opens the market board (`server/market.js`, its parts in `server/market/`, saved in the database; `npm run check:market`). The board is shared by every channel.
  - **Board tab:** everything for sale. You can filter by category (Weapons, Armour, Jewellery, Other), lowest rarity and words (an item's or seller's name), sort by newest, cheapest or dearest, and page through 24 at a time. Buy asks for a Confirm first.
  - **Sell tab:** right-click an item in your bag, or drag it here, then set a price. It suggests three times what Oswin would pay, and shows what you'll receive. Potions and quest items can't be sold.
  - **Yours tab:** your listings, each with Take down, and what waits for you: the gold from sales and anything that came back. Collect puts it in your bag, as much as fits.
- **The rules (`MARKET`, `server/market/rules.js`):**
  - At most 10 listings each.
  - A listing stays up for 3 days, then comes off the board and waits with her.
  - The broker keeps 5% of each sale, a gold sink.
  - Prices run from 1 to 1,000,000,000.
  - Every action needs you within 4.5 m of her. The window closes if you walk away.
- **Selling while you're away:** a sale made while you're offline adds the gold to what waits for you, kept on the server. If you're online in any channel, you're told at once.
- **Safety:**
  - The listed item leaves your bag at once, and the board holds it.
  - Buying checks the listing still exists and its price is the one you saw, then your gold and room in your bag. Node runs one message at a time, so two buyers can't both get it.
  - Both players are saved straight away.
  - Sellers are known by a hash of their character's save key, which is never sent. Guests without a saved character can browse but not trade.
- **The new look (17 Dec 2026, the user's mockup and banner art; Dark fantasy only, `mk-dark` on `#w-market`):**
  - **Header:** the banner (`public/img/shop/market_banner.webp`, 1600 × 534, 53 KB, from the user's picture) with "The Market Board" over it and a gold rule with a diamond.
  - **Tabs:** Browse, Sell and My listings (with the count), underlined in gold when chosen; your gold on the right.
  - **Browse:** the categories as buttons with small drawn pictures (a laurel, crossed swords, a shield, a pendant, a pouch), the search with a magnifier, the rarity and sort lists, then a table: Item (the item on red cloth, its name in its rarity's colour, its level and slot), Quality (coloured by tier), Seller ("You" in green for your own), Price, and Buy (Confirm on the second click). Your own listing on the board shows Manage listing, which opens My listings. Underneath: how many listings, and the pages.
  - **My listings:** the same table with Take down. Classic and High fantasy keep the old board.
  - **Close button and dropdowns:** the close button has a drawn cross, centred in its box. The rarity and sort lists are the board's own dropdowns: a gold-edged button with a chevron, and a dark list with the chosen line marked by a diamond. The real selects stay hidden underneath and still do the filtering.
  - **Tested** in the test browser: three players, six listings, Confirm, the Sell and My listings tabs, no script errors.
- **Tested** (`$P/mkui.mjs`, two players in the test browser, 17 checks, no script errors):
  - Getting in and opening the board: Alda walks in by clicking the door and Bren follows. Clicking Hesper opens an empty board.
  - Alda sells: a right-click puts her item on the Sell tab, and it shows she'd get 475 of 500. Listing takes it out of her bag and shows it under Yours.
  - Bren buys: he sees it under Alda's name, and Buy asks to confirm. He gets the item and pays 500.
  - Alda is told it sold, and Collect gives her 475.
  - Bren buys a second item while Alda is offline, and her 114 gold waits in `market.json`.
  - A potion can't be listed, and walking away closes the board.
  - The loot, quests, bounty, skills, warrior, gems, enemies and rift checks pass. Perf: town 2.06 ms, fighting 3.25 ms, within budget.

