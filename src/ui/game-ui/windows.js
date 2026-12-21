// The game's windows: which there are, and opening and closing them.
import { createGlamourDesk } from '../glamour.js';
import { createSocial } from '../social.js';
import { createStandings } from '../standings.js';
import { preview } from './figure.js';
import { render } from './redraw.js';
import { fitSide, syncSideBar } from './stats-panel.js';
import { isDark } from './theme.js';
import { hideTip, placeTip, showItemTip } from './tips.js';
import { getSocial, send, skillsView, uiState } from './ui-state.js';
import { bringToFront, createWindow, loadPositions, placeWindow } from './window-frame.js';

// a drawn cross sits in the middle of its box; the × letter sits low
const CROSS = '<svg viewBox="0 0 16 16"><path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/></svg>';

export let characterWindow;
export let vendorWindow;
export let skillsWindow;
export let passivesWindow; // Dark fantasy: the same window as Skills, which has a Passive Tree tab
export let socialWindow;
export let tradeWindow;
export let marketWindow;
let standingsWindow;
let windowsByName; // the windows a key opens, by their name in uiState.open

// what fills the social window, the glamourer's page and the leaderboard
export let social;
export let glamour;
export let standings;

export function setUpWindows() {
  loadPositions();
  addEventListener('resize', () => document.querySelectorAll('.gwin').forEach(placeWindow));
  createWindows();
  if (isDark) decorateMarket();
  createPages();
  addEventListener('rh-channels', () => {
    if (uiState.open.social) social.render(socialWindow.querySelector('.gwb'));
    renderStandings();
  });
}

function createWindows() {
  const add = (id, title, side, ...classes) => {
    const onMove = id === 'w-inv' ? fitSide : null;
    const element = createWindow({ id, title, side, onClose: () => close(id), onMove });
    element.classList.add(...classes);
    return element;
  };
  if (isDark) {
    characterWindow = add('w-inv', 'Character', 'right', 'cw');
    vendorWindow = add('w-vendor', 'Vendor', 'left');
    skillsWindow = add('w-skills', '', 'center', 'skw');
    passivesWindow = skillsWindow;
  } else {
    characterWindow = add('w-inv', 'Character', 'right');
    vendorWindow = add('w-vendor', 'Vendor', 'left');
    skillsWindow = add('w-skills', 'Skills', 'left');
    passivesWindow = add('w-passives', 'Passive Tree', 'center');
  }
  socialWindow = add('w-social', 'Social', 'left', 'sow');
  standingsWindow = add('w-standings', 'Leaderboard', 'left', 'stw');
  tradeWindow = add('w-trade', 'Trade', 'left', 'trw');
  marketWindow = add('w-market', 'The Market Board', 'left', 'mkw');
  windowsByName = {
    inv: characterWindow,
    skills: skillsWindow,
    passives: passivesWindow,
    social: socialWindow,
    standings: standingsWindow,
  };
}

// the market board's banner: its title over the scales and the stalls (public/img/shop/market_banner.webp)
function decorateMarket() {
  marketWindow.classList.add('mk-dark');
  marketWindow.querySelector('.gwh > span').innerHTML =
    '<span class="ttl"><b>The Market Board</b><i class="orn"></i></span>';
  marketWindow.querySelector('.gx').innerHTML = CROSS;
  // a press elsewhere closes its open lists
  document.addEventListener('pointerdown', event => {
    for (const list of marketWindow.querySelectorAll('.mk-dd.open')) {
      if (!list.contains(event.target)) list.classList.remove('open');
    }
  });
}

function createPages() {
  social = createSocial({ send, getSocial });
  glamour = createGlamourDesk({
    send,
    tip: {
      show: (item, event) => showItemTip(item, event, 'reward'),
      move: event => placeTip(event),
      hide: () => hideTip(),
    },
  });
  standings = createStandings({ send, isOnline: () => !!getSocial().myCh, getPlayer: () => uiState.me });
}

export function renderStandings() {
  if (uiState.open.standings) standings.render(standingsWindow.querySelector('.gwb'));
}

// Closes a window by its element's id.
export function close(id) {
  if (id === 'w-trade') closeTrade();
  else if (id === 'w-market') closeMarket();
  else if (id === 'w-vendor') closeVendor();
  else closeNamed(id);
}

function closeTrade() {
  if (uiState.trade) send({ t: 'trade', op: 'cancel' });
  tradeWindow.classList.remove('open');
  hideTip();
}

function closeMarket() {
  if (uiState.mk) {
    uiState.mk = false;
    send({ t: 'market', op: 'close' });
    if (!uiState.trade && !uiState.isShopWide) {
      characterWindow.classList.remove('fw-hold');
      syncSideBar();
    }
  }
  marketWindow.classList.remove('open');
  hideTip();
  render();
}

function closeVendor() {
  uiState.vendor = null;
  uiState.isShopWide = false;
  vendorWindow.classList.remove('open', 'fw-wide', 'smith-dk', 'stash-w');
  characterWindow.classList.remove('fw-hold');
}

function closeNamed(id) {
  for (const [name, element] of Object.entries(windowsByName)) {
    if (element.id !== id) continue;
    uiState.open[name] = false;
    element.classList.remove('open', 'pt-full');
  }
  if (id === 'w-inv') preview?.stop();
  hideTip();
}

// Opens or closes a window by its name in uiState.open.
export function toggle(name) {
  if (isDark && (name === 'skills' || name === 'passives')) {
    toggleSkillsTab(name === 'passives' ? 'passive' : 'skills');
    return;
  }
  const isOpen = !uiState.open[name];
  const element = windowsByName[name];
  uiState.open[name] = isOpen;
  element.classList.toggle('open', isOpen);
  if (isOpen) {
    placeWindow(element);
    bringToFront(element);
  }
  if (name === 'inv' && !isOpen) preview?.stop();
  if (name === 'skills' && isOpen) close('w-vendor');
  render();
}

// Dark fantasy: skills and passives are tabs of one window
function toggleSkillsTab(tab) {
  uiState.open.passives = false;
  if (skillsWindow.classList.contains('open') && skillsView.tab === tab) {
    uiState.open.skills = false;
    skillsWindow.classList.remove('open', 'pt-full');
    hideTip();
    return;
  }
  skillsView.tab = tab;
  uiState.open.skills = true;
  skillsWindow.classList.add('open');
  placeWindow(skillsWindow);
  bringToFront(skillsWindow);
  close('w-vendor');
  render();
}

// Closes everything; says whether anything was open.
export function closeAll() {
  const ids = Object.keys(uiState.open)
    .filter(name => uiState.open[name])
    .map(name => windowsByName[name].id);
  if (uiState.vendor) ids.push('w-vendor');
  if (uiState.trade) ids.push('w-trade');
  if (uiState.mk) ids.push('w-market');
  ids.forEach(close);
  return ids.length > 0;
}
