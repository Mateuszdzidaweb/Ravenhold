// Asking someone into a party: by their id (from the Social window) or by name. One invitation at a time for each
// player. It lapses (once declined, the same player can't ask again for a while), and it goes with the one who sent it: when they leave their party or join another, it's withdrawn.
import { PARTY } from '../../shared/sim/party.js';
import { getPlayer, listConnections, sendTo } from '../players/people.js';
import { createRefusals } from '../players/refusals.js';
import { sendNote } from './roster.js';

const LIFETIME_S = 30;

const isLapsed = ({ at }) => Date.now() - at > LIFETIME_S * 1000;

export function createInvitations({ channels, roster }) {
  const refusals = createRefusals();
  const invitations = new Map(); // invited player's id -> { from: ws, at }

  function invite(ws, { id, name }) {
    const target = findTarget({ id, name });
    if (target === ws) return;
    const party = roster.partyWith(ws);
    const refusal = whyNotInvited(ws, party, target);
    if (refusal) {
      sendNote(ws, refusal);
      return;
    }
    invitations.set(target.playerId, { from: ws, at: Date.now() });
    sendTo(target, { t: 'pinvite', from: getPlayer(ws).name, id: ws.playerId, s: LIFETIME_S });
    sendNote(ws, `You invited ${getPlayer(target).name}`);
  }

  // Someone in the game, or null.
  function findTarget({ id, name }) {
    const connections = listConnections(channels).filter(getPlayer);
    if (typeof id === 'string') return connections.find(ws => ws.playerId === id) || null;
    if (typeof name !== 'string') return null;
    const wanted = name.trim().toLowerCase();
    return connections.find(ws => getPlayer(ws).name.toLowerCase() === wanted) || null;
  }

  function whyNotInvited(ws, party, target) {
    if (!target) return 'There is no one by that name in Ravenhold';
    if (party && party.lead.ws !== ws) return 'Only the party leader can invite';
    if (party && party.members.length >= PARTY.max) return `A party holds ${PARTY.max} at most`;
    const { name } = getPlayer(target);
    if (roster.partyWith(target)) return `${name} is already in a party`;
    if (refusals.isRecent(ws, target)) return `${name} has just declined`;
    const pending = invitations.get(target.playerId);
    return pending && !isLapsed(pending) ? `${name} is still answering an invitation` : null;
  }

  // The invitation this player answers, which is used up; null, and they are told, when there is none any more.
  function take(ws) {
    const invitation = invitations.get(ws.playerId);
    invitations.delete(ws.playerId);
    const isGood = invitation && !isLapsed(invitation) && invitation.from.readyState === 1;
    if (isGood) return invitation;
    sendNote(ws, 'That invitation has lapsed');
    return null;
  }

  function decline(ws) {
    const invitation = take(ws);
    if (!invitation) return;
    refusals.add(invitation.from, ws);
    sendNote(invitation.from, `${getPlayer(ws).name} declined`);
  }

  function accept(ws) {
    const invitation = take(ws);
    if (!invitation || !getPlayer(invitation.from)) return;
    if (roster.partyWith(ws)) {
      sendNote(ws, 'Leave your party first');
      return;
    }
    const party = roster.partyWith(invitation.from);
    if (party && party.members.length >= PARTY.max) {
      sendNote(ws, 'That party is full');
      return;
    }
    withdrawFrom(ws);
    roster.add(party || roster.create(invitation.from), ws);
    if (ws.pendingCh) {
      sendNote(ws, `You'll join your party in channel ${ws.pendingCh} once you're out of the dungeon or the fight`);
    }
  }

  // The invitations this player sent.
  function withdrawFrom(ws) {
    for (const [playerId, { from }] of invitations) {
      if (from === ws) invitations.delete(playerId);
    }
  }

  return {
    invite,
    accept,
    decline,
    withdrawFrom,
    forget: ws => invitations.delete(ws.playerId),
    dropLapsed() {
      refusals.dropLapsed();
      for (const [playerId, invitation] of invitations) {
        if (isLapsed(invitation)) invitations.delete(playerId);
      }
    },
  };
}
