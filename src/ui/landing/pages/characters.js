// The list of characters: pick one, remove one, or go on to make another.
import { onClick } from '../dom.js';
import { FOOTER, drawTopBar } from '../frame.js';
import { CLASS_ICONS, ICONS } from '../icons.js';
import { getCharacters, getCurrent, removeCharacter } from '../roster.js';
import { escapeHtml, getClassName } from '../text.js';

export const CHARACTERS = {
  draw(landing) {
    const { isGuest, session } = landing;
    const characters = getCharacters(landing);
    const currentId = getCurrent(landing)?.id;
    const count = `${characters.length} ${characters.length === 1 ? 'character' : 'characters'}`;
    const advice = characters.length
      ? 'Select a character to return to the dashboard.'
      : 'Create your first character to begin.';
    const cards = characters.map(character => drawCard(character, character.id === currentId, isGuest));
    return `${drawTopBar(landing)}<main class="ld-app">
      <header class="ld-head">
        <span class="ld-tag">${isGuest ? 'Guest' : escapeHtml(session?.user)} · ${count}</span>
        <h1>Your characters</h1>
        <p>${advice}</p>
      </header>
      <div class="ld-chars">
        ${cards.join('')}
        <button class="ld-add" data-go="new"><span aria-hidden="true">+</span> New character</button>
      </div>
    </main>${FOOTER}`;
  },

  wire(landing) {
    onClick(landing.root, '[data-pick]', ({ dataset }) => {
      landing.chosenId = dataset.pick;
      landing.show('dash');
    });
    onClick(landing.root, '[data-del]', ({ dataset }) => removeCharacter(landing, dataset.del));
  },
};

function drawCard({ id, cls, name, level }, isCurrent, isGuest) {
  const action = isGuest ? 'Forget' : 'Delete';
  return `<article class="ld-slot">
    <button class="ld-cc ${cls === 'archer' ? 'archer' : 'warrior'}" data-pick="${escapeHtml(id)}"
        aria-current="${isCurrent}">
      <span class="ld-av">${CLASS_ICONS[cls] || ICONS.raven}</span>
      <b>${escapeHtml(name)}</b>
      <span>Level ${level || 1} · ${getClassName(cls)}</span>
      <span class="ld-choice">${isCurrent ? '✓ Selected' : 'Select character'}</span>
    </button>
    <button class="del" data-del="${escapeHtml(id)}" aria-label="${action} ${escapeHtml(name)}"
        title="${action} this character">×</button>
  </article>`;
}
