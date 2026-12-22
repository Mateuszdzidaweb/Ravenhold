// What each key does. The skill and potion keys can be changed (src/ui/key-bindings.js); a key added to KEY_ACTIONS
// belongs in that file's GAME_KEYS too, so that nobody can bind it to a skill.
import { THEME } from '../../theme.js';
import { chatUI } from '../../ui/chat.js';
import { slotForKey } from '../../ui/key-bindings.js';
import { closeDialog, dialogNpc } from '../../ui/npc-dialog.js';
import { toggleNight } from '../picture/day-cycle.js';
import { togglePostEffects } from '../picture/draw.js';
import { useTownPortalKey } from '../town-portals.js';
import { useSlot } from './casting.js';
import { isChatLineFocused, onChatLineKey } from './chat-line.js';
import { groundUnderCursor } from './cursor.js';

const IS_DARK = THEME.id === 'dark';

const KEY_ACTIONS = {
  Escape: () => closeWhatIsOpen(),
  Enter: () => chatUI.open(),
  ' ': () => roll(),
  i: () => game.ui.toggle('inv'),
  c: () => game.ui.toggle('inv'),
  k: () => game.ui.toggle('skills'),
  p: () => game.ui.toggle('passives'),
  l: () => game.ui.toggle('standings'),
  g: () => game.ui.toggle('social'),
  j: () => game.journal.toggle(),
  m: () => game.worldMap.toggle(),
  t: () => useTownPortalKey(),
  f: event => useWhatIsBesideYou(event),
  o: () => (IS_DARK ? game.ui.togglePvp() : togglePostEffects()),
  h: () => toggleHelp(),
  n: toggleNight,
};

// The browser would scroll the page, or type the key into the chat line that just opened.
const KEYS_KEPT_FROM_BROWSER = ['Enter', ' '];

let game; // src/main.js's shared state

export function initHotkeys(sharedState) {
  game = sharedState;
  addEventListener('keydown', onKeyDown);
}

function onKeyDown(event) {
  if (isChatLineFocused()) {
    onChatLineKey(event);
  } else if (!game.net) {
    return;
  } else if (event.target?.matches?.('input, textarea')) {
    if (event.key === 'Escape') event.target.blur();
  } else if (game.escMenu?.isOpen()) {
    if (event.key === 'Escape') game.escMenu.back();
  } else {
    useHotkey(event);
  }
}

function useHotkey(event) {
  const slot = slotForKey(event);
  if (slot) {
    useSlot(slot);
    event.preventDefault();
    return;
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (!Object.hasOwn(KEY_ACTIONS, key)) return;
  KEY_ACTIONS[key](event);
  if (KEYS_KEPT_FROM_BROWSER.includes(key)) event.preventDefault();
}

// Escape closes one thing at a time; with nothing open it brings up the menu.
function closeWhatIsOpen() {
  if (game.worldMap.isOpen()) game.worldMap.close();
  else if (game.journal.isOpen()) game.journal.close();
  else if (dialogNpc) closeDialog();
  else if (game.escMenu && !game.ui.isOpen()) game.escMenu.open();
  else game.ui.closeAll();
}

function roll() {
  const spot = groundUnderCursor();
  if (spot) game.net.send({ t: 'roll', x: spot.x, z: spot.z });
  game.ui.flash('space');
}

// Shift+F switches the screen effects in Dark fantasy, where O is PvP.
function useWhatIsBesideYou(event) {
  if (!event.shiftKey) game.net.send({ t: 'interact' });
  else if (IS_DARK) togglePostEffects();
}

function toggleHelp() {
  if (IS_DARK) document.body.classList.toggle('help-open');
}
