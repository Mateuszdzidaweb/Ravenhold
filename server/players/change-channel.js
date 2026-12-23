// Moving a player to another channel (server/channels.js).
import { CHANNEL } from '../channels.js';

const FIGHT_DISTANCE = 30; // metres: a creature farther off, walking back to its spot, doesn't count

// Why this player can't change channel now, or null when they can.
function whyStuck(ws) {
  const sim = ws.ch?.sim;
  const player = sim?.ents.get(ws.playerId);
  if (!player) return 'Not now';
  if (player.zone !== 'town' || player.dg) return 'You can change channel only in Ravenhold or the wilds';
  if (player.hp <= 0) return 'Not while you are dead';
  for (const creature of sim.ents.values()) {
    if (isFighting(creature, player)) return 'Not in the middle of a fight';
  }
  return null;
}

function isFighting(creature, player) {
  return (
    creature.aggro === player.id &&
    creature.hp > 0 &&
    creature.zone === player.zone &&
    Math.hypot(creature.x - player.x, creature.z - player.z) < FIGHT_DISTANCE
  );
}

export const canMove = ws => !whyStuck(ws);

// Saved, out of this world, and into the other at the same spot. A bounty's hunted creature and an escort start again
// there, as after a reconnect. The client clears what it had, behind a loading screen.
export function moveToChannel(ws, to) {
  const from = ws.ch;
  const id = ws.playerId;
  const player = from?.sim.ents.get(id);
  if (!player || from === to) return false;
  const save = from.sim.serialize(player);
  from.sim.removePlayer(id);
  from.clients.delete(ws);
  ws.known = null; // the other world's creatures, players and chests are all new to them
  ws.ch = to;
  to.clients.add(ws);
  const moved = to.sim.addPlayer(id, player.name, player.look, player.cls, save);
  if (ws.stashOwner) to.sim.attachStash(moved, ws.stashOwner, null); // already in memory
  ws.send(JSON.stringify({ t: 'channel', n: to.n }));
  console.log(`~ ${id} "${player.name}" channel ${from.n} -> ${to.n}`);
  return true;
}

// The player's own choice (the Social window's Join, or a friend's). A party goes together, so it needs room for all of
// them, up to the hard ceiling; joining a friend (`joinsFriend`) may go past the cap too. Returns why not, or null.
export function createChannelSwitch({ channels, parties }) {
  return function switchChannel(ws, to, joinsFriend = false) {
    if (!to || to === ws.ch) return null;
    const reason = whyStuck(ws);
    if (reason) return reason;
    if (Date.now() - (ws.changedChannelAt || 0) < CHANNEL.switchCd * 1000) return 'You changed channel a moment ago';
    const partySize = parties.partyOf(ws.playerId)?.length || 1;
    const mayPassCap = partySize > 1 || joinsFriend;
    const hasRoom = mayPassCap ? to.clients.size + partySize <= CHANNEL.hard : channels.room(to);
    if (!hasRoom) return `Channel ${to.n} is full`;
    ws.changedChannelAt = Date.now();
    moveToChannel(ws, to);
    parties.moved(ws);
    return null;
  };
}
