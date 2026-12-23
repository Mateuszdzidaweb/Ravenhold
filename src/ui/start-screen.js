// The start screen: signing in and picking a character (landing.js builds its pages), and how far the game has loaded,
// which its Play button waits for.
import { FANTASY_LOOKS } from '../render/fantasy/looks.js';
import { THEME } from '../theme.js';
import { createLanding } from './landing.js';
import { questRows } from './quest-tracker.js';

const IS_FANTASY = THEME.world.style === 'fantasy';
// The swatches for a character's four looks.
const LOOK_COLORS = {
  classic: ['#7a1f1f', '#1f3a6a', '#2f4a2a', '#3a2a3e'],
  fantasy: ['#8a1a1a', '#2a2a7a', '#2f4a2a', '#d8c890'],
  dark: ['#4a1a16', '#23303e', '#2e3428', '#2a2228'],
};

let landing;
const loading = { msg: 'Loading…', ready: false };

// `onPlay` is called with the character they picked.
export function openStartScreen(onPlay) {
  const lookColors = pickLookColors();
  landing = createLanding({
    root: document.getElementById('start'),
    lookColors,
    lookNames: IS_FANTASY ? lookColors.map((_, index) => FANTASY_LOOKS[`hero${index}`]?.name) : null,
    lookId: (cls, look) => (IS_FANTASY ? 'hero' : cls) + look,
    onPlay,
    questRows,
    status: () => ({ ...loading }),
  });
}

export function showLoading(message) {
  loading.msg = message;
  landing.refresh();
}

export function allowPlaying() {
  loading.ready = true;
  showLoading('');
}

// Remembers which character is being played, for when they come back.
export function noteCharacter(characterId) {
  landing.noteChar(characterId);
}

// The page loads again and goes straight back in with the character being played.
export function playAgainAfterReload() {
  landing.playAgain();
}

export function leaveGame(destination) {
  return landing.leaveGame(destination);
}

function pickLookColors() {
  if (IS_FANTASY) return LOOK_COLORS.fantasy;
  return LOOK_COLORS[THEME.id] || LOOK_COLORS.classic;
}
