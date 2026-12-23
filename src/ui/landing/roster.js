// The characters to choose from: the account's, or a guest's in this browser. `id` tells them apart either way.
import { callServer } from './server.js';
import { LAST_CHARACTER, loadGuestCharacters, readStored, storeGuestCharacters } from './storage.js';

const FRESH_FOR = 20000; // milliseconds a summary is used before it is asked for again

export function getCharacters(landing) {
  if (!landing.isGuest) return landing.accountCharacters || [];
  return loadGuestCharacters()
    .sort((a, b) => (b.last || 0) - (a.last || 0))
    .map(character => ({ ...character, id: character.key }));
}

// The one they picked, else the last they played, else the first.
export function getCurrent(landing) {
  const characters = getCharacters(landing);
  const find = wanted => characters.find(({ id }) => id === wanted);
  return (landing.chosenId && find(landing.chosenId)) || find(readStored(LAST_CHARACTER)) || characters[0] || null;
}

// The server's view of a character (level, numbers, gear, quests), or null until it comes. The page is drawn again
// then.
export function getSummary(landing, character) {
  if (!landing.hasServer) return null;
  const known = landing.summaries.get(character.id);
  const isFresh = known && Date.now() - known.at < FRESH_FOR;
  if (!isFresh && !known?.isLoading) fetchSummary(landing, character);
  return known?.data || null;
}

export const peekSummary = (landing, character) => landing.summaries.get(character?.id)?.data || null;

export const isSummaryLoading = (landing, character) => !!landing.summaries.get(character?.id)?.isLoading;

async function fetchSummary(landing, { id, key }) {
  const { summaries, isGuest } = landing;
  summaries.set(id, { at: 0, data: summaries.get(id)?.data || null, isLoading: true });
  const data = await callServer(landing, 'POST', '/api/summary', isGuest ? { key } : { char: id }).catch(() => null);
  summaries.set(id, { at: Date.now(), data });
  if (!landing.isStarting) landing.render();
}

export async function removeCharacter(landing, id) {
  const character = getCharacters(landing).find(listed => listed.id === id);
  if (!character) return;
  const isRemoved = landing.isGuest ? forgetGuest(character) : await deleteFromAccount(landing, character);
  if (!isRemoved) return;
  if (landing.chosenId === id) landing.chosenId = null;
  landing.summaries.delete(id);
  landing.render();
}

function forgetGuest({ name, key }) {
  if (!confirm(`Forget ${name} on this browser? You won't be able to play this character again.`)) return false;
  storeGuestCharacters(loadGuestCharacters().filter(kept => kept.key !== key));
  return true;
}

async function deleteFromAccount(landing, { id, name, level }) {
  const question = `Delete ${name} (level ${level || 1}) for good? Their items and progress cannot be recovered.`;
  if (!confirm(question)) return false;
  try {
    const { chars: characters } = await callServer(landing, 'DELETE', `/api/chars/${id}`);
    landing.accountCharacters = characters;
  } catch (error) {
    alert(error.message);
  }
  return true;
}
