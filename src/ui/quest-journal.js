// The quest journal (J): every quest under way, on offer and done, with its story, objectives, progress and rewards.
// This opens and closes it; what is in it depends on the theme.
import { THEME } from '../theme.js';
import { createClassicJournal } from './quest-journal/classic-journal.js';
import { createDarkJournal } from './quest-journal/dark/dark-journal.js';

// `player()`: your character as the server last sent it. `drawIcon(base)`: an item's drawn icon, as HTML.
// `tracked()` and `onTrack(id)`: the quest the tracker shows first, null for none (Dark fantasy only).
export function createQuestJournal(options) {
  const element = document.createElement('div');
  element.id = 'journal';
  const createPages = THEME.id === 'dark' ? createDarkJournal : createClassicJournal;
  const pages = createPages({ element, ...options });
  document.body.appendChild(element);
  let isOpen = false;

  function render() {
    if (isOpen) pages.render();
  }

  // `id`: the quest to open it at; without one, where it was.
  function setOpen(isNowOpen, id) {
    isOpen = isNowOpen;
    element.classList.toggle('open', isOpen);
    if (id) pages.select(id);
    if (isOpen) pages.place?.();
    render();
  }
  const close = () => setOpen(false);

  element.addEventListener('click', ({ target }) => {
    if (pages.endsDrag?.()) return;
    const quest = target.closest('[data-q]');
    if (target === element || target.closest('.jr-x')) {
      close();
    } else if (quest) {
      pages.select(quest.dataset.q);
      render();
    } else {
      pages.click(target, close);
    }
  });
  addEventListener('resize', () => {
    if (isOpen) pages.place?.();
  });

  return {
    open: id => setOpen(true, id),
    close,
    toggle: () => setOpen(!isOpen),
    isOpen: () => isOpen,
    render,
  };
}
