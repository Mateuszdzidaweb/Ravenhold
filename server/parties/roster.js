// Who is in which party, and how members come, go and stay together.
// - A party always plays in one channel, its leader's: whoever joins goes there, past the channel cap if need be (never
//   past the hard ceiling), and a member who changes channel takes the rest along. Someone in a dungeon or a fight
//   follows as soon as they're out of it.
// - A member who drops out keeps their place for a while: a reconnect puts them back, in the party's channel.
// - When the leader goes, the next member leads. A party of one is no party.
import { getPlayer, sendTo } from '../players/people.js';

const PLACE_KEPT = 120_000; // milliseconds
const REFRESH_EVERY = 5000; // milliseconds: the levels and channels the Social window shows
const TICK = 1000; // milliseconds

export const sendNote = (ws, msg) => sendTo(ws, { t: 'pnote', msg });

const listOnline = party => party.members.filter(({ ws }) => ws);
const getKey = ws => ws.saveKey || ws.playerId; // who a member is across a reconnect

function noteAll(party, msg) {
  for (const { ws } of listOnline(party)) {
    sendNote(ws, msg);
  }
}

// The party's channel, or null while everyone is away.
function getChannel(party) {
  const { ws } = party.lead.ws ? party.lead : listOnline(party)[0] || {};
  return ws?.ch || null;
}

export function createRoster({ channels, moveToChannel, canMove }) {
  // { lead: member, members: [member] }; a member: { key, name, cls, lv, ws (null while away), awaySince }
  const parties = new Set();
  const byPlayer = new Map(); // player id -> party, for the members online

  const partyWith = ws => byPlayer.get(ws.playerId) || null;

  function create(ws) {
    const lead = makeMember(ws);
    const party = { lead, members: [lead] };
    parties.add(party);
    byPlayer.set(ws.playerId, party);
    return party;
  }

  function add(party, ws) {
    const member = makeMember(ws);
    party.members.push(member);
    byPlayer.set(ws.playerId, party);
    for (const other of listOnline(party)) {
      const msg = other === member ? `You joined ${party.lead.name}'s party` : `${member.name} joined the party`;
      sendNote(other.ws, msg);
    }
    tellState(party);
    gather(party, ws);
  }

  // A member is out: they left, were removed or stayed away too long. `reason` is what the others are told.
  function drop(party, member, reason) {
    party.members.splice(party.members.indexOf(member), 1);
    if (member.ws) {
      release(member.ws);
      member.ws.pendingCh = null;
    }
    const online = listOnline(party);
    if (party.members.length < 2 || !online.length) {
      disband(party);
      return;
    }
    if (party.lead === member) party.lead = online[0];
    noteAll(party, reason);
    tellState(party);
  }

  function disband(party) {
    for (const { ws } of listOnline(party)) {
      release(ws);
      sendNote(ws, 'Your party has broken up');
    }
    parties.delete(party);
  }

  function release(ws) {
    byPlayer.delete(ws.playerId);
    sendTo(ws, { t: 'party', p: null });
  }

  function setLead(party, member) {
    party.lead = member;
    noteAll(party, `${member.name} now leads the party`);
    tellState(party);
  }

  // To the party's channel: at once if they can move and it has room, else as soon as they can (see tick).
  function gather(party, ws) {
    const channel = getChannel(party);
    ws.pendingCh = null;
    if (!channel || ws.ch === channel) return;
    if (canMove(ws) && channels.room(channel, true)) moveToChannel(ws, channel);
    else ws.pendingCh = channel.n;
  }

  // The party this connection's character has a place in, from before they dropped out.
  function findPlaceKept(ws) {
    const key = getKey(ws);
    for (const party of parties) {
      const member = party.members.find(one => !one.ws && one.key === key);
      if (member) return { party, member };
    }
    return null;
  }

  // The channel to put a player who is joining the game in, or null for the usual choice (players/join.js).
  function channelFor(ws) {
    const kept = findPlaceKept(ws);
    const channel = kept && getChannel(kept.party);
    return channel && channels.room(channel, true) ? channel : null;
  }

  function comeBack(ws) {
    const kept = findPlaceKept(ws);
    if (!kept) return;
    const { party, member } = kept;
    for (const other of listOnline(party)) {
      sendNote(other.ws, `${member.name} is back`);
    }
    member.ws = ws;
    byPlayer.set(ws.playerId, party);
    if (!party.lead.ws) party.lead = member;
    tellState(party);
    gather(party, ws);
  }

  // Disconnected.
  function goAway(ws) {
    const party = partyWith(ws);
    if (!party) return;
    byPlayer.delete(ws.playerId);
    const member = party.members.find(one => one.ws === ws);
    member.ws = null;
    member.awaySince = Date.now();
    const [next] = listOnline(party);
    if (!next) return; // everyone is away: it waits
    if (party.lead === member) party.lead = next;
    noteAll(party, `${member.name} has gone (their place is kept for two minutes)`);
    tellState(party);
  }

  // A member changed channel (players/change-channel.js): the others follow.
  function followTo(ws) {
    const party = partyWith(ws);
    if (!party) return;
    for (const member of listOnline(party)) {
      if (member.ws !== ws) gather(party, member.ws);
    }
    tellState(party);
  }

  // Once a second.
  function tick() {
    const now = Date.now();
    for (const party of [...parties]) {
      dropLongAway(party, now);
      if (!parties.has(party)) continue;
      for (const { ws } of listOnline(party)) {
        if (ws.pendingCh) gather(party, ws);
      }
      if (now % REFRESH_EVERY < TICK) tellState(party);
    }
  }

  function dropLongAway(party, now) {
    const longAway = party.members.filter(({ ws, awaySince }) => !ws && now - awaySince > PLACE_KEPT);
    for (const member of longAway) {
      if (parties.has(party)) drop(party, member, `${member.name} has left the party`);
    }
  }

  return {
    partyWith,
    partyOfPlayer: playerId => byPlayer.get(playerId) || null,
    has: party => parties.has(party),
    listOnline,
    create,
    add,
    drop,
    setLead,
    leave(party, ws) {
      const member = party.members.find(one => one.ws === ws);
      drop(party, member, `${member.name} left the party`);
    },
    channelFor,
    comeBack,
    goAway,
    followTo,
    tick,
  };
}

function makeMember(ws) {
  const { name, cls, level } = getPlayer(ws);
  return { key: getKey(ws), name, cls, lv: level, ws, awaySince: 0 };
}

// Tells each member who is in the party, where, and who leads.
function tellState(party) {
  const members = party.members.map(describeMember);
  const lead = party.lead.ws?.playerId || null;
  for (const { ws } of listOnline(party)) {
    sendTo(ws, { t: 'party', p: { lead, members } });
  }
}

function describeMember({ ws, name, cls, lv }) {
  const player = ws && getPlayer(ws);
  return {
    id: ws ? ws.playerId : null,
    name,
    cls: player?.cls || cls,
    lv: player?.level || lv,
    ch: ws?.ch?.n || 0,
    away: !ws,
  };
}
