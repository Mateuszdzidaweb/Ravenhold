// Private messages (docs/design/social.md). Here in the server, across the channels (server/channels.js), like party
// chat: a private message reaches the player wherever they are. {t:'whisper', ...} comes in one of two ways:
// - { id, name, text }: to one player, from the Message button or /r (a reply). The id finds them; if they've come back
//   since (a new id), their name does, when only one player online has it.
// - { line }: "/w Name words" typed in the chat. Names can have spaces, so the longest name of a player online that the
//   line starts with (then a space) is who it's for; the rest is the message.
// Both players get it in their log: the one it's for as "[From X]", the sender as "[To X]".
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

// at most `max` messages in `per` seconds
export const WHISPER = { len: 200, per: 5, max: 6 };

export function createWhispers({ channels }) {
  const send = (ws, o) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const note = (ws, msg) => send(ws, { t: 'wnote', msg });
  const playerOf = ws => ws.ch?.sim.ents.get(ws.playerId) || null;
  const online = () => channels.list.flatMap(ch => [...ch.clients]).filter(w => playerOf(w));
  const clean = s =>
    String(s || '')
      .replace(BAD_CHARS, '')
      .replace(/\s+/g, ' ')
      .trim();
  const named = n => {
    const k = n.toLowerCase();
    return online().filter(w => playerOf(w).name.toLowerCase() === k);
  };
  return {
    handle(ws, m) {
      const me = playerOf(ws);
      if (!me) return;
      let to = null;
      let text = '';
      let who = '';
      if (typeof m.line === 'string') {
        const L = clean(m.line);
        const low = L.toLowerCase();
        let best = '';
        for (const w of online()) {
          const name = playerOf(w).name;
          if (name.length > best.length && low.startsWith(name.toLowerCase() + ' ')) best = name;
        }
        if (!best) {
          return note(ws, L ? `Nobody online is called "${L.split(' ')[0]}"` : 'Write "/w Name message"');
        }
        const all = named(best);
        if (all.length > 1) {
          return note(ws, `${all.length} players are called ${best}: click the one you mean and choose Message`);
        }
        to = all[0];
        who = best;
        text = L.slice(best.length + 1);
      } else {
        who = clean(m.name).slice(0, 18);
        text = clean(m.text);
        to = online().find(w => w.playerId === m.id) || null;
        if (!to && who) {
          const all = named(who);
          if (all.length === 1) to = all[0];
        }
        if (!to) return note(ws, `${who || 'They'} ${who ? 'is' : 'are'} not online`);
      }
      text = text.slice(0, WHISPER.len);
      if (!text) return note(ws, 'Type a message to send');
      if (to === ws) return note(ws, 'That is you');
      const now = Date.now();
      const T = (ws.whT ||= []);
      while (T.length && T[0] < now - WHISPER.per * 1000) {
        T.shift();
      }
      if (T.length >= WHISPER.max) return note(ws, 'You are sending messages too fast');
      T.push(now);
      const toName = playerOf(to).name;
      send(to, { t: 'whisper', dir: 'in', id: ws.playerId, name: me.name, text });
      send(ws, { t: 'whisper', dir: 'out', id: to.playerId, name: toName, text });
    },
  };
}
