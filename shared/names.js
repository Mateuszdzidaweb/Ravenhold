// The names players give their characters.
import { cleanText } from './clean-text.js';
import { QUEST_NPCS } from './quests.js';
import { VENDORS } from './world.js';

const LONGEST = 18; // characters

export function tidyName(name) {
  const tidy = typeof name === 'string' ? cleanText(name).slice(0, LONGEST).trim() : '';
  return tidy || 'Stranger';
}

// Why a new character can't be called this, or null: nobody may pass for one of the townspeople, who sell things and
// give quests. Capitals, spaces, accents and signs make no difference.
export function whyNotName(name) {
  return TOWNSPEOPLE.has(toLetters(tidyName(name)))
    ? 'That name belongs to someone in Ravenhold. Choose another.'
    : null;
}

const toLetters = name =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

// 'Oswin the Smith' and 'Oswin', 'Hesper Vane, Broker' and 'Hesper Vane'
const TOWNSPEOPLE = new Set(
  [...VENDORS, ...Object.values(QUEST_NPCS)].flatMap(({ name }) => [name, name.split(/,| the /)[0]]).map(toLetters),
);
