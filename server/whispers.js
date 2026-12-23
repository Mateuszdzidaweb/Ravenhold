// Private messages (docs/design/social.md). Here in the server, across the channels (server/channels.js), like party
// chat: a private message reaches the player wherever they are. {t:'whisper', ...} comes in one of two ways:
// - { id, name, text }: to one player, from the Message button or /r (a reply). The id finds them; if they've come back
//   since (a new id), their name does, when only one player online has it.
// - { line }: "/w Name words" typed in the chat. Names can have spaces, so the longest name of a player online that the
//   line starts with (then a space) is who it's for; the rest is the message.
// Both players get it in their log: the one it's for as "[From X]", the sender as "[To X]".
import { cleanText } from '../shared/clean-text.js';
import { getPlayer, listConnections, sendTo } from './players/people.js';
import { createRecentLimit } from './players/recent-limit.js';

const LONGEST_MESSAGE = 200;
const LONGEST_NAME = 18;

const sendNote = (ws, msg) => sendTo(ws, { t: 'wnote', msg });
const getName = ws => getPlayer(ws).name;

export function createWhispers({ channels }) {
  const mayWrite = createRecentLimit({ most: 6, seconds: 5 });

  const listPlaying = () => listConnections(channels).filter(getPlayer);
  const findNamed = name => listPlaying().filter(ws => getName(ws).toLowerCase() === name.toLowerCase());

  // Both return { target, text }, or { refusal }.

  function readLine(typed) {
    const line = cleanText(typed);
    if (!line) return { refusal: 'Write "/w Name message"' };
    const name = findNameAtStart(line);
    if (!name) return { refusal: `Nobody online is called "${line.split(' ')[0]}"` };
    const targets = findNamed(name);
    if (targets.length > 1) {
      return { refusal: `${targets.length} players are called ${name}: click the one you mean and choose Message` };
    }
    return { target: targets[0], text: line.slice(name.length + 1) };
  }

  function findNameAtStart(line) {
    const start = line.toLowerCase();
    let longest = '';
    for (const ws of listPlaying()) {
      const name = getName(ws);
      if (name.length > longest.length && start.startsWith(`${name.toLowerCase()} `)) longest = name;
    }
    return longest;
  }

  function readReply(message) {
    const name = cleanText(message.name).slice(0, LONGEST_NAME);
    const target = listPlaying().find(ws => ws.playerId === message.id) || findOnlyOne(name);
    if (!target) return { refusal: name ? `${name} is not online` : 'They are not online' };
    return { target, text: cleanText(message.text) };
  }

  function findOnlyOne(name) {
    const targets = name ? findNamed(name) : [];
    return targets.length === 1 ? targets[0] : null;
  }

  function whyNotSent(ws, target, text) {
    if (!text) return 'Type a message to send';
    if (target === ws) return 'That is you';
    return mayWrite(ws) ? null : 'You are sending messages too fast';
  }

  return {
    handle(ws, message) {
      if (!getPlayer(ws)) return;
      const read = typeof message.line === 'string' ? readLine(message.line) : readReply(message);
      const { target } = read;
      const text = read.text?.slice(0, LONGEST_MESSAGE);
      const refusal = read.refusal || whyNotSent(ws, target, text);
      if (refusal) {
        sendNote(ws, refusal);
        return;
      }
      sendTo(target, { t: 'whisper', dir: 'in', id: ws.playerId, name: getName(ws), text });
      sendTo(ws, { t: 'whisper', dir: 'out', id: target.playerId, name: getName(target), text });
    },
  };
}
