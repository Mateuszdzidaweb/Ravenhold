// The keyboard keys players can change: the five skill slots and the two potions. They change them in Settings
// (key-settings.js); the choice is kept in this browser and used for all their characters.

const STORAGE_NAME = 'rh-skillkeys';

// `id` is the slot's name on the hotbar (game-ui/hotbar.js); `name` finishes "already used for ...".
export const KEY_SLOTS = [
  { id: 'k1', group: 'skills', defaultKey: '1', label: 'Slot 1', name: 'skill slot 1' },
  { id: 'k2', group: 'skills', defaultKey: '2', label: 'Slot 2', name: 'skill slot 2' },
  { id: 'k3', group: 'skills', defaultKey: '3', label: 'Slot 3', name: 'skill slot 3' },
  { id: 'k4', group: 'skills', defaultKey: '4', label: 'Slot 4', name: 'skill slot 4' },
  { id: 'k5', group: 'skills', defaultKey: '5', label: 'Slot 5', name: 'skill slot 5' },
  { id: 'q', group: 'potions', defaultKey: 'q', label: 'Healing', name: 'the healing potion' },
  { id: 'e', group: 'potions', defaultKey: 'e', label: 'Mana', name: 'the mana potion' },
];

const SKILL_SLOTS = KEY_SLOTS.filter(slot => slot.group === 'skills');
const DEFAULT_KEYS = Object.fromEntries(KEY_SLOTS.map(slot => [slot.id, slot.defaultKey]));

// Keys with one fixed use, which no slot may take. A key added to the handler in src/main.js belongs here too
// (npm run check:keys compares the two).
export const GAME_KEYS = new Map([
  [' ', 'the dodge roll'],
  ['i', 'the character window'],
  ['c', 'the character window'],
  ['k', 'the skills window'],
  ['p', 'the passive tree'],
  ['g', 'the social window'],
  ['j', 'the quest journal'],
  ['l', 'the leaderboard'],
  ['m', 'the map'],
  ['t', 'the town portal'],
  ['f', 'using what is beside you'],
  ['o', 'PvP'],
  ['h', 'the help line'],
  ['Enter', 'chat'],
  ['Escape', 'the menu'],
]);

const changeListeners = [];
let keys = loadKeys();

// The id of the slot this key press uses, if any.
export function slotForKey({ key, ctrlKey, metaKey }) {
  // a browser shortcut, such as Ctrl+R
  if (ctrlKey || metaKey) return undefined;
  const pressed = normaliseKey(key);
  return KEY_SLOTS.find(({ id }) => keys[id] === pressed)?.id;
}

// Gives the slot a new key. Returns why it was refused, or an empty string once it is bound.
export function bindKey(slotId, key) {
  const wanted = normaliseKey(key);
  const refusal = whyNotAllowed(slotId, wanted);
  if (!refusal) changeKeys({ ...keys, [slotId]: wanted });
  return refusal;
}

export function resetKeys() {
  changeKeys({ ...DEFAULT_KEYS });
}

export function slotKeyLabel(slotId) {
  return keyLabel(keys[slotId]);
}

// The five skill keys in a few characters, for the help line.
export function skillKeysSummary() {
  const isDefault = SKILL_SLOTS.every(({ id }) => keys[id] === DEFAULT_KEYS[id]);
  return isDefault ? '1–5' : SKILL_SLOTS.map(({ id }) => slotKeyLabel(id)).join(' ');
}

export function onKeysChange(listener) {
  changeListeners.push(listener);
}

function normaliseKey(key) {
  return key.length === 1 ? key.toLowerCase() : key;
}

function keyLabel(key) {
  if (key === ' ') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key;
}

function whyNotAllowed(slotId, key) {
  if (GAME_KEYS.has(key)) return `${keyLabel(key)} is already used for ${GAME_KEYS.get(key)}.`;
  if (key.length !== 1) return 'Only letters, numbers and symbols can be used.';

  const otherSlot = KEY_SLOTS.find(({ id }) => id !== slotId && keys[id] === key);
  return otherSlot ? `${keyLabel(key)} is already used for ${otherSlot.name}.` : '';
}

function changeKeys(newKeys) {
  keys = newKeys;
  try {
    localStorage.setItem(STORAGE_NAME, JSON.stringify(keys));
  } catch {
    // Storage is blocked (a private window): the keys still work until the page is closed.
  }
  for (const listener of changeListeners) {
    listener();
  }
}

function loadKeys() {
  try {
    const saved = { ...DEFAULT_KEYS, ...JSON.parse(localStorage.getItem(STORAGE_NAME)) };
    const loaded = Object.fromEntries(KEY_SLOTS.map(({ id }) => [id, saved[id]]));
    if (areUsable(Object.values(loaded))) return loaded;
  } catch {
    // Nothing readable was saved: use the defaults.
  }
  return { ...DEFAULT_KEYS };
}

// Saved keys may be damaged, or clash with a key the game has started to use since.
function areUsable(savedKeys) {
  const areAllowed = savedKeys.every(key => {
    return typeof key === 'string' && key.length === 1 && key === normaliseKey(key) && !GAME_KEYS.has(key);
  });
  return areAllowed && new Set(savedKeys).size === savedKeys.length;
}
