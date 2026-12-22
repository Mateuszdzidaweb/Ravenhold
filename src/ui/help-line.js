// The line of controls shown in the game. Keys the player can change are filled in from their own settings.
import { THEME } from '../theme.js';
import { onKeysChange, skillKeysSummary, slotKeyLabel } from './key-bindings.js';

const DARK_HELP =
  '<b>LMB</b> move / attack · hold to walk · <b>RMB</b> and <b data-keys="skills"></b> skills · <b data-keys="q"></b> / <b data-keys="e"></b> potions · <b>Space</b> roll · <b>T</b> town portal · <b>I</b> character · <b>K</b> skills · <b>P</b> passives · <b>L</b> leaderboard · <b>O</b> PvP · <b>H</b> help · <b>Enter</b> chat · wheel zoom · hold the <b>wheel</b> and drag to turn and tilt the camera outdoors (double-click it to reset) · <b>Shift+F</b> effects';
const FANTASY_HELP =
  'LMB move / attack · hold to walk · <b>1</b> arcane bolt · <b>2</b> elixir · RMB bolt · <b>N</b> night · <b>Enter</b> chat · wheel zoom';
const ARCANE_BOLT_ICON =
  '<svg viewBox="0 0 48 48"><defs><radialGradient id="ab"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#b9a2ff"/><stop offset="1" stop-color="#3a1a8a" stop-opacity="0"/></radialGradient></defs><circle cx="28" cy="20" r="14" fill="url(#ab)"/><path d="M6 42 L24 24" stroke="#b9a2ff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M10 44 L22 30" stroke="#8a6aff" stroke-width="2" opacity=".6"/></svg>';

export function initHelpLine() {
  if (THEME.world.style === 'fantasy') showFantasyControls();
  if (THEME.id === 'dark') setHelp(DARK_HELP);
  showKeys();
  onKeysChange(showKeys);
}

function showFantasyControls() {
  setHelp(FANTASY_HELP);
  const bolt = document.getElementById('slot-pistol');
  bolt.title = 'Arcane Bolt — 25 mana, 11 m, 6 s cooldown';
  bolt.querySelector('svg').outerHTML = ARCANE_BOLT_ICON;
  document.getElementById('slot-potion').title = 'Healing Elixir — +45 life, 14 s cooldown';
}

function setHelp(html) {
  document.querySelector('.help').innerHTML = html;
}

function showKeys() {
  for (const element of document.querySelectorAll('.help [data-keys]')) {
    const { keys } = element.dataset;
    element.textContent = keys === 'skills' ? skillKeysSummary() : slotKeyLabel(keys);
  }
}
