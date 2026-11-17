// The chat and the log under it (split out of src/main.js 17 Nov 2026): log() adds a line (system, loot, quest or a
// player's words); chatUI opens and closes the typing line. Sending and the speech bubbles are in src/main.js and
// src/game/events.js ('chat'); the server's rules in shared/sim.js (CHAT).
import { THEME } from '../theme.js';

const $ = id => document.getElementById(id);
const DARK = THEME.id === 'dark';
// the log under the chat (17 Nov 2026, Dark fantasy): 80 lines kept, scrollable while you're chatting; elsewhere the last 9
export function log(html, cls = '') { const L = $('chatlog'), atEnd = L.scrollTop + L.clientHeight >= L.scrollHeight - 4, d = document.createElement('div'); d.className = cls; d.innerHTML = html; L.appendChild(d);
  while (L.children.length > (DARK ? 80 : 9)) L.firstChild.remove(); if (atEnd) L.scrollTop = L.scrollHeight; }
// chat (17 Nov 2026): Enter (or the bar under the log) opens the line; Dark fantasy adds All / Chat tabs and a scrollable log
export const chatUI = (() => {
  const inp = $('chatin'), L = $('chatlog');
  if (DARK) {
    inp.placeholder = 'Say something to everyone…  (Enter to send, Esc to close)'; inp.maxLength = 160;
    const bar = document.createElement('div'); bar.id = 'chatbar'; bar.innerHTML = '<span class="k">Enter</span> to chat'; document.body.appendChild(bar);
    const tabs = document.createElement('div'); tabs.id = 'chattabs'; tabs.innerHTML = '<button data-f="all" class="sel">All</button><button data-f="chat">Chat</button>'; document.body.appendChild(tabs);
    bar.onclick = () => open();
    tabs.addEventListener('pointerdown', e => e.preventDefault());   // keep the typing line focused
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { tabs.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); document.body.classList.toggle('chat-only', b.dataset.f === 'chat'); L.scrollTop = L.scrollHeight; });
    inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 0));
  }
  function open() { inp.style.display = 'block'; inp.focus(); document.body.classList.add('chat-open'); L.scrollTop = L.scrollHeight; }
  function close() { inp.value = ''; inp.style.display = 'none'; if (document.activeElement === inp) inp.blur(); document.body.classList.remove('chat-open'); L.scrollTop = L.scrollHeight; }
  return { open, close };
})();
