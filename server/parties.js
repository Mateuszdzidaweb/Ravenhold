// Parties (docs/design/social.md): up to PARTY.max players who play together. They live here, across the channels
// (server/channels.js), not in any one world: what a party changes inside a world (shared experience and quest kills,
// no hurting each other) is shared/sim/party.js, which asks partyOf(id).
// - Invite someone (by id from the Social window, or by name); they have INVITE_S seconds to accept.
// - A party always plays in one channel: accepting takes you to the leader's, past the channel cap if need be (never
//   past the hard ceiling); a member who changes channel takes the rest along. Someone in a dungeon or a fight follows
//   as soon as they're out of it.
// - A member who drops out keeps their place for AWAY_S seconds (a reconnect puts them back, in the party's channel).
// - The leader can remove a member; when the leader goes, the next member leads. A party of one is no party.
import { PARTY } from '../shared/sim/party.js';

// control characters, zero-width marks and bidi overrides (as the world chat strips them, shared/sim/client-input.js)
const BAD_CHARS = new RegExp(
  '[' +
    [
      [0, 31],
      [127, 127],
      [0x200b, 0x200f],
      [0x2028, 0x202e],
    ]
      .map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b))
      .join('') +
    ']',
  'g',
);

const INVITE_S = 30;
const AWAY_S = 120;
const CHAT = { len: 200, per: 5, max: 5 };

export function createParties({ channels, moveToChannel, canMove }) {
  // party id -> { id, lead: member, members: [member] }; member: { key, id, name, ws (null while away), awayAt }
  const parties = new Map();
  const byPlayer = new Map(); // player id -> party (online members only)
  const invites = new Map(); // invited player id -> { from: ws, at, party (or null: a new one) }
  let nextId = 1;
  const send = (ws, o) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const note = (ws, msg) => send(ws, { t: 'pnote', msg });
  const keyOf = ws => ws.saveKey || ws.playerId; // who a member is across a reconnect
  const playerOf = ws => ws.ch?.sim.ents.get(ws.playerId) || null;
  const online = P => P.members.filter(member => member.ws);
  const chOf = P => (P.lead.ws || online(P)[0]?.ws)?.ch || null; // the party's channel: its leader's
  const allWs = () => channels.list.flatMap(ch => [...ch.clients]);

  function state(P) {
    // what each member is told: everyone in it, where, and who leads
    const members = P.members.map(member => {
      const p = member.ws && playerOf(member.ws);
      return {
        id: member.ws ? member.ws.playerId : null,
        name: member.name,
        cls: p?.cls || member.cls,
        lv: p?.level || member.lv,
        ch: member.ws?.ch?.n || 0,
        away: !member.ws,
      };
    });
    for (const m of online(P)) {
      send(m.ws, { t: 'party', p: { lead: P.lead.ws?.playerId || null, members } });
    }
  }
  function disband(P, why) {
    for (const m of online(P)) {
      byPlayer.delete(m.ws.playerId);
      send(m.ws, { t: 'party', p: null });
      if (why) note(m.ws, why);
    }
    parties.delete(P.id);
  }
  function drop(P, m, why) {
    // a member leaves (or is removed, or was away too long)
    P.members.splice(P.members.indexOf(m), 1);
    if (m.ws) {
      byPlayer.delete(m.ws.playerId);
      send(m.ws, { t: 'party', p: null });
      m.ws.pendingCh = null;
    }
    if (P.members.length < 2 || !online(P).length) return disband(P, 'Your party has broken up');
    if (P.lead === m) P.lead = online(P)[0] || P.members[0];
    for (const o of online(P)) {
      if (why) note(o.ws, why);
    }
    state(P);
  }
  // to the party's channel: at once if they can move (and there's room, past the cap), else as soon as they can (tick)
  function gather(P, ws) {
    const to = chOf(P);
    if (!to || ws.ch === to) {
      ws.pendingCh = null;
      return;
    }
    if (canMove(ws) && channels.room(to, true)) {
      ws.pendingCh = null;
      moveToChannel(ws, to);
    } else {
      ws.pendingCh = to.n;
    }
  }

  const api = {
    partyOf(id) {
      const P = byPlayer.get(id);
      return P ? online(P).map(m => m.ws.playerId) : null;
    },
    // a reconnecting member: their party's channel (players/join.js puts them there instead of the usual pick)
    channelFor(ws) {
      const k = keyOf(ws);
      for (const party of parties.values()) {
        const member = party.members.find(x => x.key === k && !x.ws);
        if (member) {
          const ch = chOf(party);
          return ch && channels.room(ch, true) ? ch : null;
        }
      }
      return null;
    },
    joined(ws) {
      // after hello: back into their party if they were away
      const k = keyOf(ws);
      for (const party of parties.values()) {
        const member = party.members.find(x => x.key === k && !x.ws);
        if (!member) continue;
        member.ws = ws;
        member.awayAt = 0;
        byPlayer.set(ws.playerId, party);
        if (!party.lead.ws) party.lead = member;
        for (const o of online(party)) {
          if (o !== member) note(o.ws, `${member.name} is back`);
        }
        state(party);
        gather(party, ws);
        return;
      }
    },
    left(ws) {
      // disconnected: keep the place for AWAY_S
      const P = byPlayer.get(ws.playerId);
      byPlayer.delete(ws.playerId);
      invites.delete(ws.playerId);
      if (!P) return;
      const member = P.members.find(x => x.ws === ws);
      if (!member) return;
      member.ws = null;
      member.awayAt = Date.now();
      // everyone away: it waits (or goes in tick)
      if (!online(P).length) return;
      if (P.lead === member) P.lead = online(P)[0];
      for (const o of online(P)) {
        note(o.ws, `${member.name} has gone (their place is kept for two minutes)`);
      }
      state(P);
    },
    // a member changed channel (players/change-channel.js, after the move): the others follow
    moved(ws) {
      const P = byPlayer.get(ws.playerId);
      if (!P) return;
      for (const m of online(P)) {
        if (m.ws !== ws) gather(P, m.ws);
      }
      state(P);
    },
    inParty: ws => byPlayer.has(ws.playerId),
    handle(ws, m) {
      const me = playerOf(ws);
      if (!me) return;
      const P = byPlayer.get(ws.playerId);
      if (m.t === 'pchat') {
        // party chat (/p in the chat box): to every member, in any channel
        const text = String(m.text || '')
          .replace(BAD_CHARS, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, CHAT.len);
        if (!text) return;
        if (!P) return note(ws, 'You are not in a party');
        const now = Date.now();
        const T = (ws.pchatT ||= []);
        while (T.length && T[0] < now - CHAT.per * 1000) {
          T.shift();
        }
        if (T.length >= CHAT.max) return note(ws, 'You are sending messages too fast');
        T.push(now);
        for (const o of online(P)) {
          send(o.ws, { t: 'pchat', id: ws.playerId, from: me.name, text });
        }
        return;
      }
      if (m.t === 'ping') {
        // a map ping (Alt-click; src/game/pings.js): to the members in the same zone, the pinger too
        const x = +m.x;
        const z = +m.z;
        if (!P || !Number.isFinite(x) || !Number.isFinite(z)) return;
        const now = Date.now();
        const T = (ws.pingT ||= []);
        while (T.length && T[0] < now - 5000) {
          T.shift();
        }
        if (T.length >= 5) return;
        T.push(now);
        for (const o of online(P)) {
          const q = playerOf(o.ws);
          if (q && q.zone === me.zone) {
            send(o.ws, { t: 'ping', id: ws.playerId, name: me.name, x: +x.toFixed(1), z: +z.toFixed(1) });
          }
        }
        return;
      }
      const op = m.op;
      if (op === 'invite') {
        let target;
        if (typeof m.id === 'string') {
          target = allWs().find(c => c.playerId === m.id);
        } else if (typeof m.name === 'string') {
          target = allWs().find(c => playerOf(c)?.name.toLowerCase() === m.name.trim().toLowerCase());
        } else {
          target = null;
        }
        const tp = target && playerOf(target);
        if (!tp) return note(ws, 'There is no one by that name in Ravenhold');
        if (target === ws) return;
        if (P && P.lead.ws !== ws) return note(ws, 'Only the party leader can invite');
        if (P && P.members.length >= PARTY.max) return note(ws, `A party holds ${PARTY.max} at most`);
        if (byPlayer.has(target.playerId)) return note(ws, `${tp.name} is already in a party`);
        const inv = invites.get(target.playerId);
        if (inv && Date.now() - inv.at < INVITE_S * 1000) {
          return note(ws, `${tp.name} is still answering an invitation`);
        }
        invites.set(target.playerId, { from: ws, at: Date.now(), party: P || null });
        send(target, { t: 'pinvite', from: me.name, id: ws.playerId, s: INVITE_S });
        note(ws, `You invited ${tp.name}`);
        return;
      }
      if (op === 'accept' || op === 'decline') {
        const inv = invites.get(ws.playerId);
        invites.delete(ws.playerId);
        if (!inv || Date.now() - inv.at > INVITE_S * 1000 || inv.from.readyState !== 1) {
          return note(ws, 'That invitation has lapsed');
        }
        const from = playerOf(inv.from);
        if (!from) return;
        if (op === 'decline') return note(inv.from, `${me.name} declined`);
        if (P) return note(ws, 'Leave your party first');
        let Q = inv.party && parties.has(inv.party.id) ? inv.party : byPlayer.get(inv.from.playerId) || null;
        if (Q && Q.members.length >= PARTY.max) return note(ws, 'That party is full');
        if (!Q) {
          const lead = { key: keyOf(inv.from), ws: inv.from, name: from.name, cls: from.cls, lv: from.level };
          Q = { id: nextId++, lead, members: [lead] };
          parties.set(Q.id, Q);
          byPlayer.set(inv.from.playerId, Q);
        }
        const mm = { key: keyOf(ws), ws, name: me.name, cls: me.cls, lv: me.level };
        Q.members.push(mm);
        byPlayer.set(ws.playerId, Q);
        for (const o of online(Q)) {
          note(o.ws, o === mm ? `You joined ${Q.lead.name}'s party` : `${me.name} joined the party`);
        }
        state(Q);
        gather(Q, ws);
        if (ws.pendingCh) {
          note(ws, `You'll join your party in channel ${ws.pendingCh} once you're out of the dungeon or the fight`);
        }
        return;
      }
      if (!P) return;
      const mine = P.members.find(x => x.ws === ws);
      if (op === 'leave') return drop(P, mine, `${me.name} left the party`);
      if (op === 'kick' || op === 'lead') {
        if (P.lead !== mine) return note(ws, 'Only the party leader can do that');
        const member = P.members.find(x => x.ws?.playerId === m.id || (x.name === m.name && !x.ws));
        if (!member || member === mine) return;
        if (op === 'kick') {
          if (member.ws) note(member.ws, 'You were removed from the party');
          return drop(P, member, `${member.name} was removed from the party`);
        }
        if (!member.ws) return;
        P.lead = member;
        for (const o of online(P)) {
          note(o.ws, `${member.name} now leads the party`);
        }
        state(P);
      }
    },
    // once a second: invitations lapse, the long-away lose their place, and anyone waiting to follow their party moves
    // when they can
    tick() {
      const now = Date.now();
      for (const [id, inv] of invites) {
        if (now - inv.at > INVITE_S * 1000) invites.delete(id);
      }
      for (const party of [...parties.values()]) {
        for (const member of [...party.members]) {
          if (!member.ws && now - member.awayAt > AWAY_S * 1000) {
            if (!parties.has(party.id)) break;
            drop(party, member, `${member.name} has left the party`);
          }
        }
        if (!parties.has(party.id)) continue;
        if (!online(party).length && party.members.every(member => now - member.awayAt > AWAY_S * 1000)) {
          parties.delete(party.id);
          continue;
        }
        for (const m of online(party)) {
          if (m.ws.pendingCh) gather(party, m.ws);
        }
        // levels and channels shown in the Social window, now and then
        if (now % 5000 < 1000) state(party);
      }
    },
  };
  return api;
}
