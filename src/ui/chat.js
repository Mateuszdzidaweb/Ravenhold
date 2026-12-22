// The chat and the log under it (split out of src/main.js): log adds a line (system, loot, quest or a player's words);
// chatUI opens and closes the typing line. Sending is in src/game/input/chat-line.js, the speech bubbles in
// src/game/events/chat.js, the server's rules in shared/sim/client-input.js.
import { THEME } from '../theme.js';
import { toUi } from './ui-scale.js';

const $ = id => document.getElementById(id);
const DARK = THEME.id === 'dark';

// the log under the chat (Dark fantasy): 80 lines kept, scrollable while you're chatting; elsewhere the last 9
export function log(html, cls = '') {
  const element = $('chatlog');
  const atEnd = element.scrollTop + element.clientHeight >= element.scrollHeight - 4;
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  element.appendChild(d);
  while (element.children.length > (DARK ? 80 : 9)) {
    element.firstChild.remove();
  }
  if (atEnd) element.scrollTop = element.scrollHeight;
}

// chat: Enter (or the bar under the log) opens the line; Dark fantasy adds All / Chat tabs and a scrollable log
export const chatUI = (() => {
  const inp = $('chatin');
  const L = $('chatlog');
  if (DARK) {
    inp.placeholder = 'Say something to everyone…  /w Name: private · /r: reply · /p: party';
    inp.maxLength = 160;
    const bar = document.createElement('div');
    bar.id = 'chatbar';
    bar.innerHTML = '<span class="k">Enter</span> to chat';
    document.body.appendChild(bar);
    const tabs = document.createElement('div');
    tabs.id = 'chattabs';
    tabs.innerHTML = '<button data-f="all" class="sel">All</button><button data-f="chat">Chat</button>';
    document.body.appendChild(tabs);
    bar.onclick = () => open();
    tabs.addEventListener('pointerdown', event => event.preventDefault()); // keep the typing line focused
    tabs.querySelectorAll('button').forEach(
      element =>
        (element.onclick = () => {
          tabs.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === element));
          document.body.classList.toggle('chat-only', element.dataset.f === 'chat');
          L.scrollTop = L.scrollHeight;
        }),
    );
    inp.addEventListener('blur', () =>
      setTimeout(() => {
        if (document.activeElement !== inp) close();
      }, 0),
    );
  }
  // a private message (server/whispers.js): openTo({ id, name }) opens the line with "To Name:" in front, and what's
  // typed goes to that player only (target for src/game/input/chat-line.js); closing goes back to talking to everyone
  const chip = document.createElement('span');
  chip.id = 'chatto';
  document.body.appendChild(chip);
  let to = null;
  const placeholder = inp.placeholder;
  function openTo(t) {
    to = t;
    chip.textContent = `To ${t.name}:`;
    chip.style.display = 'block';
    open();
    inp.placeholder = `A private message to ${t.name}…`;
    inp.style.paddingLeft = chip.offsetWidth + 16 + 'px';
    const bounds = inp.getBoundingClientRect();
    chip.style.left = toUi(bounds.left) + 10 + 'px';
    chip.style.top = toUi(bounds.top) + (toUi(bounds.height) - chip.offsetHeight) / 2 + 'px';
    chip.style.bottom = 'auto';
  }
  function open() {
    inp.style.display = 'block';
    inp.focus();
    document.body.classList.add('chat-open');
    L.scrollTop = L.scrollHeight;
  }
  function close() {
    to = null;
    chip.style.display = 'none';
    inp.placeholder = placeholder;
    inp.style.paddingLeft = '';
    inp.value = '';
    inp.style.display = 'none';
    if (document.activeElement === inp) inp.blur();
    document.body.classList.remove('chat-open');
    L.scrollTop = L.scrollHeight;
  }
  return { open, close, openTo, target: () => to };
})();
