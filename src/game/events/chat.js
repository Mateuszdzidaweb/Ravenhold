// What players say, and who is open to PvP.
import { ZONES } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { game, isHere } from './shared.js';

const SHORTEST_BUBBLE = 4; // seconds a speech bubble stays up, longer for longer text
const LONGEST_BUBBLE = 9;
const READING_TIME = 0.06; // seconds a character

export const chatEvents = { chat, pvp: changePvp };

// everyone reads it in the log; those in the same place also see it over the speaker's head
function chat(event, entity, isMine) {
  const speaker = game.esc(entity?.d.n || 'Someone');
  const className = isMine ? 'me' : '';
  game.log(`<b class="${className}">${speaker}:</b> ${game.esc(event.text)}${speakerPlace(entity)}`, 'chat');
  if (isHere(entity)) showBubble(entity, event.text, isMine);
  if (!isMine && game.DARK) game.snd.ui('click', { gain: 0.35, rate: 1.6 });
}

// where the speaker is, if not here
function speakerPlace(entity) {
  if (!entity || isHere(entity)) return '';
  return ` <i class="where">· ${game.esc(zoneName(entity.zone))}</i>`;
}

function zoneName(zone) {
  if (zone === 'away') return 'elsewhere';
  return THEME.zones?.[zone] || ZONES[zone]?.name || 'elsewhere';
}

function showBubble(entity, text, isMine) {
  entity.bubble?.el.remove();
  const element = document.createElement('div');
  element.className = 'bubble' + (isMine ? ' me' : '');
  element.textContent = text;
  game.labels.appendChild(element);
  entity.bubble = { el: element, t: Math.min(LONGEST_BUBBLE, SHORTEST_BUBBLE + text.length * READING_TIME) };
}

function changePvp(event, entity) {
  if (!entity) return;
  game.log(`${game.esc(entity.d.n)} ${event.on ? 'is now open to PvP' : 'left PvP'}.`, 'sys');
}
