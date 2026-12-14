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
  - **Experience:** every kill is shared with the members within 40 m in the same place, each getting `xp × (1 + 0.2 × (n − 1)) / n`, so two get 60% each, three 47%, four 40%.
  - **Quest kills** ("kill 5 wolves") count for everyone near.
  - **No friendly fire:** members can't hurt each other, even with PvP on. The Beacon gem's buff already covers anyone you can't hurt, so it reaches the party.
  - **Stays the killer's:** the kill count, bounty contracts, the killer's perks and the loot (loot is free for all, as before).
- **Party frames:** on the left, a third of the way down, under any open window. Each shows name, level, a crown for the leader and a health bar, marked "far away", "fallen", "away" or "channel N".
- **Party chat:** `/p words` (or `/party`) in the chat line, to every member in any channel, shown as "[Party] Name:" in blue.
- **Tested:**
  - Bots (`$P/ptest.mjs`, 15 checks): invite by name, joining past 32, sharing with the member near but not one 80 m away, no hurt with PvP on, party chat to the party only, the leader's channel change bringing all three, only the leader inviting, removing, a reconnect back into the party, and a party of two breaking up.
  - Two test browsers: invite from the Social window, Accept, frames on both, `/p`, and the second player's experience rising from the first one's kills (0 → 120).

## To come
- **Party dungeons:** one copy for the whole party.
- **Friends** (accounts): a saved list with who's online and in which channel, and Join.
