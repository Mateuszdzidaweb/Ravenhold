// The windows over the front pages: the quest journal, and the notices (news, terms, privacy, support).
import { drawJournal } from './journal.js';
import { NOTICES } from './notices.js';

export function createModals(landing) {
  let openName = null;

  // Drawn again with the page, as the journal's quests may have come in.
  function draw() {
    const box = landing.root.querySelector('#ldModal');
    const before = box.querySelector('.ld-journal');
    const scrolled = before?.querySelector('section').scrollTop || 0;
    before?.close();
    box.innerHTML = openName ? drawModal(landing, openName) : '';
    const journal = box.querySelector('.ld-journal');
    if (journal) showJournal(journal, scrolled);
    wire(box);
  }

  function showJournal(journal, scrolled) {
    // The browser closes it on Escape.
    journal.oncancel = () => {
      openName = null;
    };
    journal.showModal();
    journal.querySelector('section').scrollTop = scrolled;
  }

  // A click beside the window closes it too, but not one inside it.
  function wire(box) {
    for (const element of box.querySelectorAll('[data-close]')) {
      element.onclick = event => {
        if (event.target === element) open(null);
      };
    }
  }

  function open(name) {
    openName = name;
    draw();
  }

  return {
    draw,
    open,
    forget() {
      openName = null;
    },
    closeOnEscape(event) {
      if (event.key === 'Escape' && openName) open(null);
    },
  };
}

function drawModal(landing, name) {
  if (name === 'journal') return drawJournal(landing);
  const { title, text } = NOTICES[name];
  return `<div class="ld-modal" data-close>
    <div class="ld-box"><button class="close" data-close>✕</button><h2>${title}</h2>${text}</div>
  </div>`;
}
