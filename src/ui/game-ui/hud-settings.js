// The settings chosen with a row of buttons: UI size, graphics, loot filter and creature names. Each is remembered in
// this browser.
import { UI_SIZES, currentUiSize, setUiSize } from '../ui-scale.js';

const GRAPHICS_LEVELS = {
  high: 'High',
  high1k: 'High, lighter textures',
  balanced: 'Balanced',
  low: 'Low',
  battery: 'Battery saver',
  minimum: 'Minimum',
};

export function addSettings(container) {
  addSizeSetting(container);
  addGraphicsSetting(container);
  addLootSetting(container);
  addNamesSetting(container);
}

function readSetting(name, fallback) {
  try {
    return localStorage.getItem(name) || fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {}
}

// A labelled row of buttons with the chosen one lit. `choices` is [value, label] pairs; `onChoose(value)` runs when one
// is pressed. Returns the row.
function addChoiceRow(container, { className, label, hint, choices, chosen, onChoose }) {
  const buttonsHtml = choices.map(([value, text]) => `<button data-k="${value}">${text}</button>`);
  container.insertAdjacentHTML(
    'beforeend',
    `<span class="ui-size ${className}" title="${hint}"><em>· ${label}</em>${buttonsHtml.join('')}</span>`,
  );
  const row = container.lastElementChild;
  const buttons = [...row.querySelectorAll('button')];
  const light = value => {
    for (const button of buttons) button.classList.toggle('sel', button.dataset.k === value);
  };
  for (const button of buttons) {
    button.onclick = () => {
      light(button.dataset.k);
      onChoose(button.dataset.k);
    };
  }
  light(chosen);
  return row;
}

function addSizeSetting(container) {
  addChoiceRow(container, {
    className: 'size-setting',
    label: 'UI size',
    hint: 'Auto: fits your screen, so it grows on a big monitor. Small and Medium: the same size on every screen. Large: a step bigger than Auto.',
    choices: Object.entries(UI_SIZES).map(([name, { label }]) => [name, label]),
    chosen: currentUiSize(),
    onChoose: setUiSize,
  });
}

// Auto (the default; src/render/auto-quality.js): the game picks the level itself and the row says which
function addGraphicsSetting(container) {
  const mode = readSetting('rh-gfx', 'auto');
  const row = addChoiceRow(container, {
    className: 'gfx',
    label: 'Graphics',
    hint: 'Auto: the game watches its own frame rate and lowers or raises the graphics to keep it smooth on this computer (it remembers where it got to). High: as sharp as it gets. Balanced: nearly the same, much lighter; draws a little softer when the graphics chip is busy, and at 30 frames a second in town. Battery saver: 30 frames a second, no shadowing or edge smoothing effects: the coolest and quietest.',
    choices: [
      ['auto', 'Auto'],
      ['high', 'High'],
      ['balanced', 'Balanced'],
      ['battery', 'Battery saver'],
    ],
    chosen: mode,
    onChoose: value => dispatchEvent(new CustomEvent('rh-gfx', { detail: value })),
  });
  row.insertAdjacentHTML('beforeend', '<small class="gfx-now"></small>');
  const levelText = row.querySelector('.gfx-now');
  const showLevel = (currentMode, level) => {
    levelText.textContent = currentMode === 'auto' ? `currently ${GRAPHICS_LEVELS[level] || level}` : '';
  };
  addEventListener('rh-gfx-level', event => showLevel(event.detail.mode, event.detail.level));
  showLevel(mode, readSetting('rh-gfx-auto', 'balanced'));
}

// a setting that is saved here and told to the game by an event of the same name
function addSavedSetting(container, name, fallback, options) {
  addChoiceRow(container, {
    ...options,
    chosen: readSetting(name, fallback),
    onChoose: value => {
      saveSetting(name, value);
      dispatchEvent(new CustomEvent(name, { detail: value }));
    },
  });
}

// which gear shows on the ground (src/game/loot/filter.js); hold Alt to see everything
function addLootSetting(container) {
  addSavedSetting(container, 'rh-loot', 'all', {
    className: 'lootf',
    label: 'Loot',
    hint: 'Which gear lying on the ground shows its name: everything, Rare and better, or Unique and better. Gold, potions, stones and quest items always show. Hold Alt to see everything.',
    choices: [
      ['all', 'All'],
      ['rare', 'Hide Normal'],
      ['unique', 'Unique+'],
    ],
  });
}

function addNamesSetting(container) {
  addSavedSetting(container, 'rh-names', 'need', {
    className: 'namesf',
    label: 'Names',
    hint: 'Creature names: only when hurt, pointed at or targeted, or every creature near you. Passive ones (they leave you alone until attacked) show in yellow.',
    choices: [
      ['need', 'When needed'],
      ['all', 'Show all'],
    ],
  });
}
