// Making a character: its class, look and name, beside a figure that follows each choice. What is chosen is kept in
// `landing.draft`.
import { whyNotName } from '../../../../shared/names.js';
import { CLASSES } from '../../../../shared/skills.js';
import { getField, onClick, showFormMessage } from '../dom.js';
import { FOOTER, drawField, drawTopBar } from '../frame.js';
import { CLASS_ICONS, ICONS } from '../icons.js';
import { createAndPlay } from '../play.js';
import { getCharacters } from '../roster.js';
import { DRAFT_CLASS, DRAFT_NAME, store } from '../storage.js';
import { escapeHtml, getClassName } from '../text.js';

const LOOK_NAMES = ['Crimson', 'Midnight', 'Moss', 'Plum'];

export const NEW_CHARACTER = {
  draw(landing) {
    const { draft, lookColors } = landing;
    const name = drawField({
      id: 'ncName',
      label: 'Character name',
      attributes: `maxlength="18" value="${escapeHtml(draft.name)}" placeholder="Enter a name" required`,
    });
    const looks = lookColors.map((color, index) => drawLook(landing, color, index));
    return `${drawTopBar(landing)}<main class="ld-app">
      <div class="ld-new">
        <section class="ld-stage" aria-label="Character preview">
          <div class="ld-portrait" id="ldPortrait"></div>
          <div class="ld-turn">
            <button data-turn="-1" aria-label="Rotate left">${ICONS.turnLeft}</button>
            <span aria-live="polite">${escapeHtml(describeDraft(landing))}</span>
            <button data-turn="1" aria-label="Rotate right">${ICONS.turnRight}</button>
          </div>
        </section>
        <form id="ldNew">
          <h1>Create your character</h1>
          <fieldset><legend>Choose your class</legend>
            <div class="ld-classes">${Object.keys(CLASSES)
              .map(cls => drawClass(cls, cls === draft.cls))
              .join('')}</div>
          </fieldset>
          <fieldset><legend>Appearance</legend>
            <div class="ld-looks">${looks.join('')}</div>
          </fieldset>
          ${name}
          <div class="ld-err" id="ncErr" role="alert"></div>
          <div class="ld-create-actions">
            <button type="button" data-go="${getCharacters(landing).length ? 'chars' : 'dash'}">Back</button>
            <button class="db-play" type="submit" ${landing.isReady() ? '' : 'disabled'}>
              ${ICONS.play}Enter the town</button>
          </div>
          <p id="ldNewMsg" role="status">${escapeHtml(landing.status().msg)}</p>
        </form>
      </div>
    </main>${FOOTER}`;
  },

  wire(landing) {
    const { root, draft, portrait } = landing;
    const name = getField(root, 'ncName');
    name.oninput = () => {
      draft.name = name.value;
    };
    onClick(root, '[data-turn]', ({ dataset }) => portrait.turn(Number(dataset.turn)));
    onClick(root, '[data-cls]', button => {
      draft.cls = button.dataset.cls;
      localStorage.setItem(DRAFT_CLASS, draft.cls);
      showChoice(landing, button);
    });
    onClick(root, '[data-look]', button => {
      draft.look = Number(button.dataset.look);
      showChoice(landing, button);
    });
    getField(root, 'ldNew').onsubmit = event => {
      event.preventDefault();
      enterTown(landing, name.value.trim());
    };
  },

  // The game has loaded a little more.
  refresh({ root, isReady, status }) {
    root.querySelector('#ldNew button[type=submit]').disabled = !isReady();
    getField(root, 'ldNewMsg').textContent = status().msg;
  },
};

const getLookName = ({ lookNames }, index) => lookNames?.[index] || LOOK_NAMES[index] || `Look ${index + 1}`;

const describeDraft = landing => `${CLASSES[landing.draft.cls]?.name} · ${getLookName(landing, landing.draft.look)}`;

function drawClass(cls, isChosen) {
  return `<button type="button" class="${cls}" data-cls="${cls}" aria-pressed="${isChosen}">
    ${CLASS_ICONS[cls] || ''}
    <b>${getClassName(cls)}</b>
    <small>${escapeHtml(CLASSES[cls].desc)}</small>
  </button>`;
}

function drawLook(landing, color, index) {
  return `<button type="button" data-look="${index}" aria-pressed="${landing.draft.look === index}">
    <span style="--dye:${color}" aria-hidden="true">${ICONS.raven}</span>
    ${escapeHtml(getLookName(landing, index))}
  </button>`;
}

// Only what changes is redrawn, so that the name keeps its cursor.
function showChoice(landing, button) {
  for (const choice of button.parentElement.children) {
    choice.setAttribute('aria-pressed', String(choice === button));
  }
  landing.root.querySelector('.ld-turn span').textContent = describeDraft(landing);
  landing.portrait.showDraft();
}

function enterTown(landing, name) {
  landing.draft.name = name;
  if (!name) {
    showFormMessage(landing.root, 'ncErr', 'Give them a name.');
    return;
  }
  const refusal = whyNotName(name);
  if (refusal) {
    showFormMessage(landing.root, 'ncErr', refusal);
    return;
  }
  store(DRAFT_NAME, name);
  createAndPlay(landing);
}
