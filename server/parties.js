// Parties (docs/design/social.md): up to PARTY.max players who play together. They live here, across the channels
// (server/channels.js), not in any one world: what a party changes inside a world (shared experience and quest kills,
// no hurting each other) is shared/sim/party.js, which asks partyOf(id).
// - Who is in one, and how they come and go: parties/roster.js.
// - Asking someone in: parties/invitations.js.
// - Party chat and map pings: parties/talk.js.
import { createInvitations } from './parties/invitations.js';
import { createRoster, sendNote } from './parties/roster.js';
import { createTalk } from './parties/talk.js';
import { getPlayer } from './players/people.js';

// `moveToChannel(ws, channel)` and `canMove(ws)`: players/change-channel.js.
export function createParties({ channels, moveToChannel, canMove }) {
  const roster = createRoster({ channels, moveToChannel, canMove });
  const invitations = createInvitations({ channels, roster });
  const talk = createTalk({ roster });

  const actions = {
    invite: invitations.invite,
    accept: invitations.accept,
    decline: invitations.decline,
    leave: asMember(leave),
    kick: asLeader(kick),
    lead: asLeader(giveLead),
  };

  function asMember(action) {
    return (ws, message) => {
      const party = roster.partyWith(ws);
      if (party) action(party, ws, message);
    };
  }

  // For what a leader does to another member, who may be away: then only their name finds them.
  function asLeader(action) {
    return asMember((party, ws, { id, name }) => {
      if (party.lead.ws !== ws) {
        sendNote(ws, 'Only the party leader can do that');
        return;
      }
      const member = party.members.find(one => one.ws?.playerId === id || (!one.ws && one.name === name));
      if (member && member !== party.lead) action(party, member);
    });
  }

  function leave(party, ws) {
    invitations.withdrawFrom(ws);
    roster.leave(party, ws);
  }

  function kick(party, member) {
    if (member.ws) invitations.withdrawFrom(member.ws);
    sendNote(member.ws, 'You were removed from the party');
    roster.drop(party, member, `${member.name} was removed from the party`);
  }

  function giveLead(party, member) {
    if (member.ws) roster.setLead(party, member);
  }

  return {
    handle(ws, message) {
      if (!getPlayer(ws)) return;
      if (message.t === 'pchat') talk.chat(ws, message);
      else if (message.t === 'ping') talk.ping(ws, message);
      else if (Object.hasOwn(actions, message.op)) actions[message.op](ws, message);
    },
    // The ids of everyone in this player's party who is online, or null.
    partyOf(playerId) {
      const party = roster.partyOfPlayer(playerId);
      return party && roster.listOnline(party).map(({ ws }) => ws.playerId);
    },
    channelFor: roster.channelFor,
    joined: roster.comeBack,
    left(ws) {
      invitations.forget(ws);
      roster.goAway(ws);
    },
    moved: roster.followTo,
    // Once a second.
    tick() {
      invitations.dropLapsed();
      roster.tick();
    },
  };
}
