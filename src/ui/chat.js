// The chat and the log under it (split out of src/main.js 17 Nov 2026): log() adds a line (system, loot, quest or a
// player's words); chatUI opens and closes the typing line. Sending and the speech bubbles are in src/main.js and
// src/game/events.js ('chat'); the server's rules in shared/sim.js (CHAT).
import { THEME } from '../theme.js';
import { toUi } from './ui-scale.js';

const $ = id => document.getElementById(id);
const DARK = THEME.id === 'dark';
// the log under the chat (17 Nov 2026, Dark fantasy): 80 lines kept, scrollable while you're chatting; elsewhere the last 9
export function log(html, cls = '') { const L = $('chatlog'), atEnd = L.scrollTop + L.clientHeight >= L.scrollHeight - 4, d = document.createElement('div'); d.className = cls; d.innerHTML = html; L.appendChild(d);
  while (L.children.length > (DARK ? 80 : 9)) L.firstChild.remove(); if (atEnd) L.scrollTop = L.scrollHeight; }
// chat (17 Nov 2026): Enter (or the bar under the log) opens the line; Dark fantasy adds All / Chat tabs and a scrollable log
export const chatUI = (() => {
  const inp = $('chatin'), L = $('chatlog');
  if (DARK) {
    inp.placeholder = 'Say something to everyone…  /w Name: private · /r: reply · /p: party'; inp.maxLength = 160;
    const bar = document.createElement('div'); bar.id = 'chatbar'; bar.innerHTML = '<span class="k">Enter</span> to chat'; document.body.appendChild(bar);
    const tabs = document.createElement('div'); tabs.id = 'chattabs'; tabs.innerHTML = '<button data-f="all" class="sel">All</button><button data-f="chat">Chat</button>'; document.body.appendChild(tabs);
    bar.onclick = () => open();
    tabs.addEventListener('pointerdown', e => e.preventDefault());   // keep the typing line focused
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { tabs.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); document.body.classList.toggle('chat-only', b.dataset.f === 'chat'); L.scrollTop = L.scrollHeight; });
    inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 0));
  }
  // a private message (15 Dec 2026; server/whispers.js): openTo({ id, name }) opens the line with "To Name:" in front, and
  // what's typed goes to that player only (target() for src/main.js); closing goes back to talking to everyone
  const chip = document.createElement('span'); chip.id = 'chatto'; document.body.appendChild(chip); let to = null;
  const ph = inp.placeholder;
  function openTo(t) { to = t; chip.textContent = `To ${t.name}:`; chip.style.display = 'block'; open();
    inp.placeholder = `A private message to ${t.name}…`; inp.style.paddingLeft = (chip.offsetWidth + 16) + 'px';
    const r = inp.getBoundingClientRect(); chip.style.left = toUi(r.left) + 10 + 'px'; chip.style.top = toUi(r.top) + (toUi(r.height) - chip.offsetHeight) / 2 + 'px'; chip.style.bottom = 'auto'; }
  function open() { inp.style.display = 'block'; inp.focus(); document.body.classList.add('chat-open'); L.scrollTop = L.scrollHeight; }
  function close() { to = null; chip.style.display = 'none'; inp.placeholder = ph; inp.style.paddingLeft = ''; inp.value = ''; inp.style.display = 'none'; if (document.activeElement === inp) inp.blur(); document.body.classList.remove('chat-open'); L.scrollTop = L.scrollHeight; }
  return { open, close, openTo, target: () => to };
})();
