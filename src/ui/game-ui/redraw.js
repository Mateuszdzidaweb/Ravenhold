// Redrawing what is open.
import { renderInv } from './bag-classic.js';
import { renderInvDark } from './character-window.js';
import { renderBar } from './hotbar.js';
import { renderMarket } from './market-window.js';
import { renderPassives, renderSkills } from './skills-classic.js';
import { renderSkillsDark } from './skills-window.js';
import { continueFlash, keepAim } from './stone-aim.js';
import { isDark } from './theme.js';
import { renderTrade } from './trade-window.js';
import { uiState } from './ui-state.js';
import { renderVendor } from './vendor.js';
import { renderStandings, social, socialWindow } from './windows.js';

// Every open window, after the player's state or a window's own view changed.
export function render() {
  renderBar();
  renderStandings();
  if (isDark) {
    if (uiState.open.inv) renderInvDark();
    if (uiState.open.skills) renderSkillsDark();
    if (uiState.vendor) renderVendor();
    keepAim();
    continueFlash();
    if (uiState.open.social) social.render(socialWindow.querySelector('.gwb'));
    if (uiState.trade) renderTrade();
    if (uiState.mk) renderMarket();
    return;
  }
  if (uiState.open.inv) renderInv();
  if (uiState.open.skills) renderSkills();
  if (uiState.open.passives) renderPassives();
  if (uiState.vendor) renderVendor();
  if (uiState.open.social) social.render(socialWindow.querySelector('.gwb'));
}
