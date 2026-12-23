// What this browser keeps for the front pages: who is logged in, and a guest's characters. A guest's character has a
// secret `key` for the server, which keeps the character itself. The browser may refuse to store: then nothing is kept.
export const SESSION = 'rh-session';
export const LAST_CHARACTER = 'rh-lastchar';
export const DRAFT_NAME = 'rh-name';
export const DRAFT_CLASS = 'rh-cls';
const GUEST_CHARACTERS = 'rh-chars';

export function readStored(name, storage = localStorage) {
  try {
    return JSON.parse(storage.getItem(name) || 'null');
  } catch {
    return null;
  }
}

// Null forgets it. With `sessionStorage`, it is kept only as long as the tab.
export function store(name, value, storage = localStorage) {
  try {
    if (value == null) storage.removeItem(name);
    else storage.setItem(name, JSON.stringify(value));
  } catch {
    // not kept
  }
}

export function loadGuestCharacters() {
  const characters = readStored(GUEST_CHARACTERS);
  return Array.isArray(characters) ? characters.filter(character => character?.key) : [];
}

export function storeGuestCharacters(characters) {
  store(GUEST_CHARACTERS, characters);
}

export function touchChar(key, changes) {
  const characters = loadGuestCharacters();
  const character = characters.find(kept => kept.key === key);
  if (!character) return;
  Object.assign(character, changes);
  storeGuestCharacters(characters);
}

// randomUUID is missing on pages without https.
export function makeKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
