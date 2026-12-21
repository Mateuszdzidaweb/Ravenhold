// What the interface knows and shares between its windows, and what the game gives it.
import { startUiScale } from '../ui-scale.js';
import { el } from './dom.js';
import { isDark } from './theme.js';

export const uiState = {
  me: null, // the player, as the server last told it
  vendor: null, // whose window is open
  open: { inv: false, skills: false, passives: false, social: false, standings: false },
  drag: null, // what is being dragged
};

export const skillsView = { tab: 'skills', shownClass: null, treeSkill: null, treeZoom: null, asksReset: false };

// the passive tree's selected node, switched-off regions and search text
export const passiveView = { selected: null, hiddenRegions: new Set(), search: '' };

// the Esc menu's Settings (Dark fantasy): UI size, graphics, loot, and the sound sliders (src/main.js)
export const settingsBox = isDark ? el('div', 'esc-set') : null;

export const root = el('div', 'gui');

// Oswin's and Mira's windows share one look in Dark fantasy
export const isDarkShop = () => isDark && !!uiState.vendor && uiState.vendor.kind !== 'stash';
export const isDarkSmith = () => isDark && uiState.vendor?.id === 'smith';

export function setUpUiState() {
  if (isDark) startUiScale();
  document.body.appendChild(root);
}

export let send;
export let getMe;
export let getSocial;

export function connectGame(game) {
  send = game.send;
  getMe = game.getMe;
  getSocial = game.getSocial || (() => ({ myCh: 0, chList: [], chCap: 32 }));
}
