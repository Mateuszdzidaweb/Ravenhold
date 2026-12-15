# Ravenhold design: Playing together

The user (14 Dec 2026): "channels of 32 players… friends and party groups should be together, so we allow more than 32 to fit the party group", and chose to build parties too. Channels themselves are in `tech.md` (5.1b).

## Parties (14 Dec 2026)
- **Who:** up to 4 players (`PARTY.max`, `shared/sim/party.js`). Parties live in the server across the channels (`server/parties.js`), not in any one world. They aren't saved: a party ends when its members log off.
- **Inviting:**
  - From the Social window (G): its **Party** tab lists the players near you with an Invite button, or takes a character's name (they can be in any channel).
  - The invited player gets an "X invites you to their party" box with Accept and Decline. It lapses after 30 s.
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
  - **Stays the killer's:** the kill count, bounty contracts, the killer's perks and the loot (loot is free for all, as before).
- **Party frames:** on the left, a third of the way down, under any open window. Each shows name, level, a crown for the leader and a health bar, marked "far away", "fallen", "away" or "channel N".
- **Party chat:** `/p words` (or `/party`) in the chat line, to every member in any channel, shown as "[Party] Name:" in blue.
- **Tested:**
  - Bots (`$P/ptest.mjs`, 15 checks): invite by name, joining past 32, sharing with the member near but not one 80 m away, no hurt with PvP on, party chat to the party only, the leader's channel change bringing all three, only the leader inviting, removing, a reconnect back into the party, and a party of two breaking up.
  - Two test browsers: invite from the Social window, Accept, frames on both, `/p`, and the second player's experience rising from the first one's kills (0 → 120).

## Party dungeons (14 Dec 2026)
- **One copy for the party:** a member going into a dungeon joins the copy another member already has of it (`partyCopy`, `joinCopy` in `shared/sim/dungeons.js`). Otherwise a new copy is made.
- **Level:** a new copy is at the level of the party's highest member in that channel.
- **Tougher with each member:** every creature still standing gets 60% more life as each member comes in (×1.6 for two, ×2.2 for three, ×2.8 for four). It isn't lowered when someone leaves.
- **Told to everyone in it:** the boss waking and falling, the way out, gates, braziers, guardians and Frost Runes. Each member gets the boss's quest credit and their own first-clear reward. A Frost Rune can be picked up by anyone in the copy.
- **The copy lasts while any member is in it** (`exitCopy`): walking out, logging off or a closed town portal only takes that member out. A member who falls while others are still inside wakes at the copy's start, as at the glacier's checkpoint.
- **Tested (bots, `$P/s3test.mjs`):** the second member joins the first's copy, creature life 118 → 189, a copy opened by a level-1 member made at the level-13 member's level, a fall with a member inside waking at the start, both told of the boss and the way out, and the copy going on when the other logs off.

## Friends (14 Dec 2026)
- **For accounts only:** a guest has no lasting name, and the Friends tab asks them to log in.
- **The list is saved on both accounts** (`friends`, lower-case usernames, at most 50; `server/accounts.js`), always both ways. Removing takes it off both.
- **Adding:** type an online character's name in the Friends tab. They get "X would like to be your friend" with Accept and Decline, which lapses after 60 s.
- **The list** (`server/friends.js`) shows each friend's character, class, level and channel, or "offline, last seen as a level N warrior". It's refreshed every 3 s when something changed, from memory, not the account files.
- **Join** takes you to a friend's channel, past the cap of 32 (never past 40), on the usual rules for changing channel. Your party comes along. **Invite** asks them into your party.
- **Tested:** bots (`$P/s3test.mjs`: a request, both lists with channels, Join into a full channel, the list following, offline with the last name, kept on the account, removing) and two test browsers (adding from the Friends tab, Accept, Invite from it, then a shared Hollow Deep copy).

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
The user: "trade… it will open a window which will be in half and those 2 players can exchange items." The trade itself is in `shared/sim/trade.js` and the window is `renderTrade` in `src/ui/game-ui.js`.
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
  - Both characters are saved straight away (the `traded` event, `server.js`), so a crash can't leave an item in two bags. Each player gets a line in the log: "You traded with X: you received 2 items and 250 gold".
- **The trade ends** when either player cancels (Cancel, ×, Esc), leaves, falls, changes zone or channel, or walks more than 20 m away. Both are told why.
- **Tested:**
  - **The simulation alone** (`$P/tradesim.mjs`, 18 checks): the swap and the gold; Accept refused just after a change, and a change taking acceptances back; an item gone from the bag dropping out of the offer; gold capped; a full bag refusing; walking apart, leaving and potions.
  - **Two players in the test browser** (`$P/trui.mjs`, 13 checks): the bar at the top; the request; both windows; right-click and drag into the offer, plus gold; a potion refused; both accepting; items and gold swapped; Cancel closing it for both. No script errors.
