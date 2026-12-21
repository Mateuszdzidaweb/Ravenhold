// The bar along the bottom (Dark fantasy: menu, life and mana, hotbar, experience, target), its menu buttons with a badge
// for unspent points, and the help button and frame of the minimap.
import { uiWidth } from '../ui-scale.js';
import { el } from './dom.js';
import { addSettings } from './hud-settings.js';
import { GLYPHS, HUD_ICONS, glyph, hudIcon } from './icons.js';
import { isDark } from './theme.js';
import { root, send, settingsBox, uiState } from './ui-state.js';
import { toggle } from './windows.js';

const SCREEN_MARGIN = 16; // px kept free beside the bar
const MAP_ZOOMED_IN = 1.8;

export let hud = null;

// the menu buttons that show how things stand
export let bagButton;
export let skillsButton;
export let passivesButton;
export let pvpButton;

export const togglePvp = () => send({ t: 'pvp', on: !uiState.me?.pvp });

export function setUpHud() {
  if (isDark) {
    addHudBar();
    const topLeft = document.getElementById('topleft');
    addSettings(settingsBox); // shown in the Esc menu (src/ui/esc-menu.js)
    if (topLeft) addHelp(topLeft);
    frameMinimap();
  }
  uiState.mapZoom = 1;
  addMenuButtons();
}

const resourceHtml = (className, picture) =>
  `<div class="${className}"><div class="pend"></div><div class="fill"></div><span>${glyph(
    picture,
  )}<b class="v">–</b></span></div>`;

function addHudBar() {
  hud = el(
    'div',
    'hudbar',
    `<div class="hb-menu"></div>
    <div class="hb-main">
      <div class="hb-res">${resourceHtml('hb-life', GLYPHS.heart)}<div class="hb-crest">${glyph(
      GLYPHS.crest,
    )}</div>${resourceHtml(
      'hb-mana',
      GLYPHS.drop,
    )}<div class="hb-stam" title="Stamina: rolling (Space) uses it"><div class="fill"></div></div></div>
      <div class="hb-slots"></div>
      <div class="hb-xp"><span class="lv">LV 1</span><div class="bar"><div class="fill"></div><span class="t"></span></div><span class="xt"></span></div>
    </div>
    <div class="hb-side">
      <div class="hb-info"><div class="hb-target"></div><div class="hb-buffs"></div></div>
      <button class="hbm tp" title="Town portal (T): open a portal home; walk back through it to return"><i class="tp-fill"></i>${hudIcon(
        'town',
      )}<span>Town</span><kbd>T</kbd></button></div>`,
  );
  hud.querySelector('.hbm.tp').onclick = () => uiState.onTownPortal?.();
  root.appendChild(hud);
  addEventListener('resize', fitHudBar);
  requestAnimationFrame(fitHudBar);
  setTimeout(fitHudBar, 1500);
}

// The bar shrinks below the chosen size only when the window is too narrow for it: --hbfit caps the scale in its
// transform.
function fitHudBar() {
  if (!hud.offsetWidth) return;
  const scale = (uiWidth() - SCREEN_MARGIN) / hud.offsetWidth;
  document.documentElement.style.setProperty('--hbfit', scale.toFixed(3));
}

// the title badge's Help button (H), and the item guide (/guide: what every item does), in a new tab so the game keeps
// running
function addHelp(topLeft) {
  const guide =
    '<a class="guide-lnk" href="/guide" target="_blank" rel="noopener" title="What every item, affix, stone and potion does">· Item guide ↗</a>';
  topLeft.querySelector('.help')?.insertAdjacentHTML('beforeend', guide);
  const button = el('button', 'hb-helpbtn', `${glyph(GLYPHS.help)}<span>Help [H]</span>${glyph(GLYPHS.chev)}`);
  button.onclick = () => document.body.classList.toggle('help-open');
  const zone = topLeft.querySelector('#zone');
  zone?.after(button);
  zone?.classList.add('in-town');
}

// the minimap's frame, its north marker and its zoom button
function frameMinimap() {
  const map = document.getElementById('mapbox');
  if (!map) return;
  map.insertAdjacentHTML(
    'afterbegin',
    '<div class="mm-frame"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i></div><div class="mm-n">N</div>',
  );
  const zoom = el('button', 'mm-zoom', glyph(GLYPHS.search));
  zoom.title = 'Zoom the map';
  zoom.onclick = () => {
    uiState.mapZoom = uiState.mapZoom > 1 ? 1 : MAP_ZOOMED_IN;
    zoom.classList.toggle('on', uiState.mapZoom > 1);
  };
  map.appendChild(zoom);
}

function addMenuButtons() {
  const menu = isDark ? hud.querySelector('.hb-menu') : root.appendChild(el('div', 'gmenu'));
  const add = (windowName, label, key, picture) => {
    const button = menuButton(label, key, picture);
    button.onclick = () => toggle(windowName);
    return menu.appendChild(button);
  };
  bagButton = add('inv', 'Character', 'I', 'helm');
  skillsButton = add('skills', 'Skills', 'K', 'swords');
  passivesButton = add('passives', 'Passives', 'P', 'laurel');
  add('social', 'Social', 'G', 'social');
  addPvpButton(menu);
}

function menuButton(label, key, picture) {
  if (!isDark) return el('button', 'gmb', `${label}<kbd>${key}</kbd><i class="badge"></i>`);
  const pictureHtml = HUD_ICONS[picture] ? hudIcon(HUD_ICONS[picture]) : glyph(GLYPHS[picture]);
  return el('button', 'hbm', `${pictureHtml}<span>${label}</span><kbd>${key}</kbd><em class="badge"></em>`);
}

// Dark fantasy: PvP sits in the right panel beside Town
function addPvpButton(menu) {
  if (isDark) {
    pvpButton = el('button', 'hbm pvp', `${hudIcon('pvp')}<span>PvP</span><kbd>O</kbd>`);
    hud.querySelector('.hb-side').insertBefore(pvpButton, hud.querySelector('.hbm.tp'));
  } else {
    pvpButton = menu.appendChild(el('button', 'gmb pvp', 'PvP <b>off</b>'));
  }
  pvpButton.onclick = togglePvp;
}

// Casting the portal fills the Town button over `casting` seconds; it says Return while your portal waits in town.
export function setTownPortal({ casting = 0, ret: isWaiting = false } = {}) {
  const button = hud?.querySelector('.hbm.tp');
  const key = casting + ':' + isWaiting;
  if (!button || button.dataset.k === key) return;
  button.dataset.k = key;
  button.classList.toggle('casting', casting > 0);
  button.style.setProperty('--d', casting + 's');
  button.classList.toggle('ret', isWaiting);
  button.querySelector('span').textContent = isWaiting ? 'Return' : 'Town';
  if (casting > 0) restartAnimation(button.querySelector('.tp-fill'));
}

function restartAnimation(element) {
  element.style.animation = 'none';
  void element.offsetWidth;
  element.style.animation = '';
}

// a roll refused for want of stamina: the stamina bar shakes
export function winded() {
  const stamina = hud?.querySelector('.hb-stam');
  if (!stamina) return;
  stamina.classList.remove('shake');
  void stamina.offsetWidth;
  stamina.classList.add('shake');
}
