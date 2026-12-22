// The keys while the chat line is open, and where the text goes:
//   /p words        your party
//   /w Name words   one player, in private
//   /r words        whoever last sent you a private message
//   anything else   everyone, or the player whose Message button opened the line
import { chatUI } from '../../ui/chat.js';
import { getLastWhisperer } from '../server/social.js';

const TO_PARTY = /^\/p(?:arty)?\s+(.+)/i;
const TO_PLAYER = /^\/(?:w|whisper|msg|tell)\s+(.+)/i;
const REPLY = /^\/r(?:eply)?\s+(.+)/i;

let game; // src/main.js's shared state
let chatInput;

export function initChatLine(sharedState) {
  game = sharedState;
  chatInput = document.getElementById('chatin');
}

export function isChatLineFocused() {
  return document.activeElement === chatInput;
}

export function onChatLineKey(event) {
  if (event.key === 'Enter') sendTyped(chatInput.value.trim());
  if (event.key === 'Enter' || event.key === 'Escape') chatUI.close();
}

function sendTyped(text) {
  if (!text) return;
  const recipient = chatUI.target();
  if (recipient) {
    whisperTo(recipient, text);
    return;
  }
  const [, partyText] = TO_PARTY.exec(text) || [];
  const [, nameAndText] = TO_PLAYER.exec(text) || [];
  const [, replyText] = REPLY.exec(text) || [];
  if (partyText) game.net?.send({ t: 'pchat', text: partyText });
  else if (nameAndText) game.net?.send({ t: 'whisper', line: nameAndText });
  else if (replyText) reply(replyText);
  else game.net?.send({ t: 'chat', text });
}

function reply(text) {
  const lastWhisperer = getLastWhisperer();
  if (lastWhisperer) whisperTo(lastWhisperer, text);
  else game.notice('Nobody has sent you a private message yet');
}

function whisperTo({ id, name }, text) {
  game.net?.send({ t: 'whisper', id, name, text });
}
