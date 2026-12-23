// What party members tell each other: party chat (/p in the chat box) and map pings (Alt-click, src/game/pings.js).
import { cleanText } from '../../shared/clean-text.js';
import { getPlayer, sendTo } from '../players/people.js';
import { createRecentLimit } from '../players/recent-limit.js';
import { sendNote } from './roster.js';

const LONGEST_MESSAGE = 200;

const roundPosition = value => +value.toFixed(1);

export function createTalk({ roster }) {
  const mayChat = createRecentLimit({ most: 5, seconds: 5 });
  const mayPing = createRecentLimit({ most: 5, seconds: 5 });

  // To every member, in any channel.
  function chat(ws, message) {
    const text = cleanText(message.text).slice(0, LONGEST_MESSAGE);
    if (!text) return;
    const party = roster.partyWith(ws);
    if (!party) {
      sendNote(ws, 'You are not in a party');
      return;
    }
    if (!mayChat(ws)) {
      sendNote(ws, 'You are sending messages too fast');
      return;
    }
    const { name } = getPlayer(ws);
    for (const member of roster.listOnline(party)) {
      sendTo(member.ws, { t: 'pchat', id: ws.playerId, from: name, text });
    }
  }

  // To the members in the same zone, the one who pinged too.
  function ping(ws, message) {
    const x = +message.x;
    const z = +message.z;
    const party = roster.partyWith(ws);
    if (!party || !Number.isFinite(x) || !Number.isFinite(z) || !mayPing(ws)) return;
    const { name, zone } = getPlayer(ws);
    const sent = { t: 'ping', id: ws.playerId, name, x: roundPosition(x), z: roundPosition(z) };
    for (const member of roster.listOnline(party)) {
      if (getPlayer(member.ws)?.zone === zone) sendTo(member.ws, sent);
    }
  }

  return { chat, ping };
}
