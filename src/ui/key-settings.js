// The skill and potion keys in Settings: click a slot, then press the key that should use it.
import { KEY_SLOTS, bindKey, onKeysChange, resetKeys, slotKeyLabel } from './key-bindings.js';

const HINT = 'Click a slot, then press the key you want.';
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock']);
const LETTER_OR_DIGIT = /^[\p{L}\d]$/u;

export function createKeySettings() {
  const panel = document.createElement('div');
  panel.className = 'key-settings';
  panel.innerHTML = `
    <em>Skill keys</em>
    <div class="key-slots skills">${slotButtons('skills')}</div>
    <em>Potion keys</em>
    <div class="key-slots">${slotButtons('potions')}</div>
    <button type="button" class="key-reset">Reset keys</button>
    <p role="status"></p>`;
  const message = panel.querySelector('p');
  let waitingSlot = null;

  function showKeys() {
    for (const button of panel.querySelectorAll('[data-slot]')) {
      const { slot } = button.dataset;
      const isWaiting = slot === waitingSlot?.id;
      button.classList.toggle('sel', isWaiting);
      button.querySelector('kbd').textContent = isWaiting ? '…' : slotKeyLabel(slot);
    }
  }

  function showMessage(text, isRefusal = false) {
    message.textContent = text;
    message.classList.toggle('refused', isRefusal);
  }

  function waitForKey(slotId) {
    waitingSlot = KEY_SLOTS.find(({ id }) => id === slotId);
    addEventListener('keydown', handleKey, true);
    addEventListener('pointerdown', stopOnClickElsewhere, true);
    showKeys();
    showMessage(`Press a key for ${waitingSlot.name}. Esc cancels.`);
  }

  function stopWaiting(text = HINT) {
    waitingSlot = null;
    removeEventListener('keydown', handleKey, true);
    removeEventListener('pointerdown', stopOnClickElsewhere, true);
    showKeys();
    showMessage(text);
  }

  function stopOnClickElsewhere(event) {
    if (!event.target.closest('.key-slots button')) stopWaiting();
  }

  function handleKey(event) {
    if (event.ctrlKey || event.metaKey) return; // a browser shortcut
    event.preventDefault();
    event.stopImmediatePropagation(); // the key must not also act in the game or close the menu
    if (event.repeat || MODIFIER_KEYS.has(event.key)) return;
    if (event.key === 'Escape') return stopWaiting();

    const { id, label } = waitingSlot;
    const refusal = whyKeyPressIsUnclear(event) || bindKey(id, event.key);
    if (refusal) return showMessage(`${refusal} Press another key, or Esc to cancel.`, true);
    stopWaiting(`${label} is now ${slotKeyLabel(id)}.`);
  }

  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.slot) return waitForKey(button.dataset.slot);
    resetKeys();
    showMessage('All keys are back to the defaults.');
  });

  onKeysChange(showKeys);
  showKeys();
  showMessage(HINT);
  return panel;
}

function slotButtons(group) {
  return KEY_SLOTS.filter(slot => slot.group === group)
    .map(({ id, label }) => `<button type="button" data-slot="${id}"><kbd></kbd><small>${label}</small></button>`)
    .join('');
}

// Shift+1 types "!", which shares its key with 1: the player would be pressing the same key for two things.
function whyKeyPressIsUnclear(event) {
  const changesTheSymbol = event.altKey || (event.shiftKey && !LETTER_OR_DIGIT.test(event.key));
  const isSymbol = event.key.length === 1 && event.key !== ' ';
  return changesTheSymbol && isSymbol ? 'Press the key on its own, without Shift or Alt.' : '';
}
