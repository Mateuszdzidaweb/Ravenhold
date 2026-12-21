// What the server sends the interface: the player's state, and the answers to what was asked at the forge, the salvager
// and the glamourer.
import { updateVitals } from '../character-stats.js';
import { renderBuffs } from './buffs.js';
import { isCharacterWindowBuilt } from './character-window.js';
import { render } from './redraw.js';
import { isDark } from './theme.js';
import { setTrade } from './trade-window.js';
import { uiState } from './ui-state.js';
import { characterWindow, glamour, renderStandings, standings, vendorWindow } from './windows.js';

// Merges in what the server sent about the player (`me.full`: everything) and redraws what it changes.
export function update(changes) {
  if (!changes) return;
  if (!uiState.me) uiState.me = {};
  const me = uiState.me;
  Object.assign(me, changes);
  if ('dawn' in changes) me.dawnAt = Date.now();
  // these are sent only while they last
  if (!('hunt' in changes)) me.hunt = null;
  if (!('hpp' in changes)) me.hpp = 0;
  if (!('mpp' in changes)) me.mpp = 0;
  if ('buffs' in changes) renderBuffs(changes.buffs);
  if ('trade' in changes) setTrade(changes.trade);
  const isStashChange = 'stash' in changes && uiState.vendor?.kind === 'stash';
  if (changes.full || isStashChange) render();
  else if (showsVitals() && ('hp' in changes || 'st' in changes)) updateVitals(characterWindow, me);
}

const showsVitals = () => isDark && isCharacterWindowBuilt && uiState.open.inv;

function showOnAnvil(uid, result, isGood) {
  if (uiState.forge?.uid !== uid) return;
  uiState.forge.res = result;
  render();
  vendorWindow.querySelector('.anvil')?.classList.add(isGood ? 'spark' : 'crack');
}

export function forgeResult(result) {
  showOnAnvil(result.uid, result, result.ok);
}

export function rerollResult({ uid, from, to }) {
  showOnAnvil(uid, { reroll: true, from, to }, to >= from);
}

export function salvageResult(result) {
  uiState.salvRes = result;
  render();
}

export function lookAnswered() {
  glamour.answered();
  if (uiState.vendor?.kind === 'looks') render();
}

export function lookDone(event) {
  glamour.showDone(event);
  if (uiState.vendor?.kind === 'looks') render();
}

export function setRanking(message) {
  standings.receive(message);
  renderStandings();
}
