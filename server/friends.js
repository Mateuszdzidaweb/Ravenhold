// Friends (docs/design/social.md): for accounts only (a guest has no lasting name). The list is saved on both accounts
// (server/accounts.js) once a request is accepted; requests themselves are only between players online. Each friend
// shows online or not, as which character, in which channel, with Join: it takes you to their channel past the cap of
// 32 (never past the hard ceiling), on the usual rules for changing channel (server/players/change-channel.js).
const REQ_S = 60;
const MAX = 50;
const EVERY_S = 3;

export function createFriends({ accounts, channels, switchChannel }) {
  const reqs = new Map(); // asked player id -> { from: ws, at }
  const lastSent = new WeakMap();
  let t = 0;
  // kept in memory (the refresh every EVERY_S s mustn't read account files): lists of the accounts online, and what
  // each friend last played as; both filled from the account files when first needed, and kept in step on changes
  const lists = new Map();
  const seen = new Map();
  const friendsOf = u => {
    if (!lists.has(u)) lists.set(u, accounts.friendsOf(u));
    return lists.get(u);
  };
  const seenOf = u => {
    if (!seen.has(u)) seen.set(u, accounts.seenAs(u));
    return seen.get(u);
  };
  const remember = (ws, p) => {
    const s = { name: p.name, cls: p.cls, lv: p.level };
    seen.set(ws.account, s);
    accounts.setSeen(ws.account, s);
  };
  const send = (ws, o) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const note = (ws, msg) => send(ws, { t: 'fnote', msg });
  const allWs = () => channels.list.flatMap(ch => [...ch.clients]);
  const playerOf = ws => ws.ch?.sim.ents.get(ws.playerId) || null;
  const wsOfUser = u => allWs().find(w => w.account === u) || null;
  const nameOf = ws => playerOf(ws)?.name || '';

  function list(ws) {
    // [{ user, name, cls, lv, ch, on }]
    return friendsOf(ws.account)
      .map(u => {
        const w = wsOfUser(u);
        const p = w && playerOf(w);
        if (p) return { user: u, name: p.name, cls: p.cls, lv: p.level, ch: w.ch.n, on: 1 };
        const s = seenOf(u);
        return { user: u, name: s?.name || u, cls: s?.cls || '', lv: s?.lv || 0, ch: 0, on: 0 };
      })
      .sort((a, b) => b.on - a.on || a.name.localeCompare(b.name));
  }
  function push(ws, force) {
    // the list, when it changed
    if (!ws.account) return;
    const L = list(ws);
    const j = JSON.stringify(L);
    if (!force && lastSent.get(ws) === j) return;
    lastSent.set(ws, j);
    send(ws, { t: 'friends', list: L });
  }

  return {
    joined(ws) {
      // after hello: remember the character (what friends see while you're away) and send the list
      if (!ws.account) return send(ws, { t: 'friends', list: null });
      const p = playerOf(ws);
      if (p) remember(ws, p);
      push(ws, true);
      for (const u of friendsOf(ws.account)) {
        const w = wsOfUser(u);
        if (w) push(w);
      }
    },
    left(ws) {
      reqs.delete(ws.playerId);
      if (!ws.account) return;
      const p = playerOf(ws);
      if (p) remember(ws, p);
      // (seen stays: small)
      if (!allWs().some(w => w !== ws && w.account === ws.account)) lists.delete(ws.account);
    },
    handle(ws, m) {
      if (!ws.account) return note(ws, 'Friends are for accounts: log in to keep a friends list');
      if (m.op === 'add') {
        const n = String(m.name || '')
          .trim()
          .toLowerCase();
        const to = n && allWs().find(w => w !== ws && nameOf(w).toLowerCase() === n);
        if (!to) return note(ws, 'No one by that name is online');
        if (!to.account) return note(ws, `${nameOf(to)} is playing as a guest and can't keep friends`);
        if (to.account === ws.account) return note(ws, 'That is one of your own characters');
        if (friendsOf(ws.account).includes(to.account)) {
          return note(ws, `${nameOf(to)} is already your friend`);
        }
        reqs.set(to.playerId, { from: ws, at: Date.now() });
        send(to, { t: 'freq', from: nameOf(ws), s: REQ_S });
        note(ws, `Friend request sent to ${nameOf(to)}`);
        return;
      }
      if (m.op === 'accept' || m.op === 'decline') {
        const req = reqs.get(ws.playerId);
        reqs.delete(ws.playerId);
        if (!req || req.from.readyState !== 1 || !req.from.account) {
          return note(ws, 'That request has lapsed');
        }
        if (m.op === 'decline') return note(req.from, `${nameOf(ws)} declined your friend request`);
        const why = accounts.befriend(ws.account, req.from.account, MAX);
        if (why === 'full') return note(ws, `A friends list holds ${MAX}`);
        lists.delete(ws.account);
        lists.delete(req.from.account);
        for (const w of [ws, req.from]) {
          note(w, `You and ${nameOf(w === ws ? req.from : ws)} are now friends`);
          push(w, true);
        }
        return;
      }
      if (m.op === 'remove') {
        const u = String(m.user || '').toLowerCase();
        if (!friendsOf(ws.account).includes(u)) return;
        accounts.unfriend(ws.account, u);
        lists.delete(ws.account);
        lists.delete(u);
        push(ws, true);
        const w = wsOfUser(u);
        if (w) push(w, true);
        return;
      }
      if (m.op === 'join') {
        const u = String(m.user || '').toLowerCase();
        const w = friendsOf(ws.account).includes(u) && wsOfUser(u);
        if (!w) return note(ws, 'They are not online');
        if (w.ch === ws.ch) return note(ws, `You are already in channel ${w.ch.n}`);
        const why = switchChannel(ws, w.ch, true);
        if (why) note(ws, why);
      }
    },
    tick() {
      // every second: requests lapse; every EVERY_S s the lists that changed (levels, channels, who's on)
      const now = Date.now();
      for (const [k, r] of reqs) {
        if (now - r.at > REQ_S * 1000) reqs.delete(k);
      }
      if (++t % EVERY_S) return;
      for (const ws of allWs()) {
        if (ws.account) push(ws);
      }
    },
  };
}
