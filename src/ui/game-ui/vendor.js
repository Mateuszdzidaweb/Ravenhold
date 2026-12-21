// The window beside the bag at a vendor, the bounty board, a waystone, the stash or the gem trader: its header and which
// page it shows. The pages themselves are in shop.js, forge.js, salvage.js, stash.js, gem-trader.js and boards.js.
import { MATS, SLOTS } from '../../../shared/items.js';
import { renderBoard, renderWays } from './boards.js';
import { esc } from './dom.js';
import { renderForge } from './forge.js';
import { renderTrader } from './gem-trader.js';
import { GLYPHS, glyph, icon } from './icons.js';
import { openMarket } from './market-window.js';
import { render } from './redraw.js';
import { renderSalvageClassic } from './salvage-classic.js';
import { renderSalvageDark } from './salvage.js';
import { renderShopClassic } from './shop-classic.js';
import { renderShopDark, shopView } from './shop.js';
import { renderStash } from './stash.js';
import { syncSideBar } from './stats-panel.js';
import { isDark } from './theme.js';
import { hideTip } from './tips.js';
import { isDarkShop, isDarkSmith, uiState } from './ui-state.js';
import { bringToFront, placeWindow } from './window-frame.js';
import { characterWindow, glamour, skillsWindow, toggle, vendorWindow } from './windows.js';

export function openVendor(vendor) {
  if (vendor.kind === 'market') return openMarket();
  uiState.vendor = vendor;
  uiState.venTab = 'shop';
  if (vendor.kind === 'stash') showFirstStashTab();
  else resetShop();
  writeHeader(vendor);
  vendorWindow.classList.add('open');
  placeWindow(vendorWindow);
  bringToFront(vendorWindow);
  if (!uiState.open.inv && vendor.kind !== 'way') toggle('inv');
  uiState.open.skills = false;
  skillsWindow.classList.remove('open');
  render();
}

// the bag opens beside the stash
function showFirstStashTab() {
  uiState.stTab = Math.min(uiState.stTab | 0, (uiState.me?.stash?.length || 1) - 1);
  uiState.stBuy = false;
}

// the shop starts on All, the first item chosen
function resetShop() {
  shopView.filter = 'all';
  shopView.sel = null;
}

const SUBTITLES = {
  board: 'Contracts of the day',
  way: 'Waystone · travel between the lit stones',
  potions: 'Potions and remedies',
  books: 'Skill books · test stock',
  gems: 'Gem trader · three gems for one',
};

function crestHtml(vendor) {
  if (vendor.kind === 'board') return `<i class="crest">${glyph(GLYPHS.laurel)}</i>`;
  if (vendor.id === 'smith') return `<i class="crest">${glyph(GLYPHS.crest)}</i>`;
  return vendor.id === 'herbalist' ? `<i class="crest">${glyph(GLYPHS.drop)}</i>` : '';
}

function writeHeader(vendor) {
  // Oswin's and Mira's banners (Mira's has no tabs)
  vendorWindow.classList.toggle('smith-hdr', isDark && vendor.id === 'smith');
  vendorWindow.classList.toggle('herb-hdr', isDark && vendor.id === 'herbalist');
  const title = vendorWindow.querySelector('.gwh span');
  if (!isDark || vendor.kind === 'stash') {
    title.textContent = vendor.name;
    return;
  }
  const subtitle = SUBTITLES[vendor.kind] || 'Equipment workshop';
  title.innerHTML = `<i class="fl"></i><span class="ttl">${crestHtml(vendor)}<b>${esc(
    vendor.name,
  )}</b><small>${subtitle}</small></span><i class="fl"></i>`;
}

// Oswin's Dark fantasy header: his banner behind the title, and the Shop / Forge / Salvage tabs inside it
function syncSmithHeader() {
  const header = vendorWindow.querySelector('.gwh');
  let tabs = header.querySelector('.htabs');
  vendorWindow.classList.toggle('herb-hdr', isDark && uiState.vendor?.id === 'herbalist');
  vendorWindow.classList.toggle('smith-hdr', isDarkSmith());
  if (!isDarkSmith()) {
    tabs?.remove();
    return;
  }
  if (!tabs) {
    header.insertAdjacentHTML('beforeend', '<div class="vtabs htabs"></div>');
    tabs = header.querySelector('.htabs');
  }
  tabs.innerHTML = tabButtons();
  bindVendorTabs(tabs);
}

export function renderVendor() {
  const { vendor, me } = uiState;
  if (!vendor || !me) return;
  syncWidth(vendor);
  syncSmithHeader();
  const page = vendorWindow.querySelector('.gwb');
  showPage(page, me, vendor);
}

// Every Dark fantasy shop is wide. Like the stash it would sit under the Stats panel, so the panel is tucked away (its
// tab brings it back).
function syncWidth(vendor) {
  const isStash = vendor.kind === 'stash';
  const isWide = isDarkShop();
  const hidesStats = isWide || isStash;
  vendorWindow.classList.toggle('smith-dk', isWide);
  vendorWindow.classList.toggle('fw-wide', isWide);
  if (hidesStats !== uiState.isShopWide) {
    uiState.isShopWide = hidesStats;
    characterWindow.classList.toggle('fw-hold', hidesStats);
    syncSideBar();
  }
  vendorWindow.classList.toggle('stash-w', isStash);
}

function showPage(page, me, vendor) {
  if (vendor.kind === 'stash') return renderStash(page, me);
  if (vendor.kind === 'gems') return renderTrader(page, me);
  if (vendor.kind === 'board') return renderBoard(page, me);
  if (vendor.kind === 'way') return renderWays(page, me);
  if (vendor.kind === 'looks') return glamour.render(page, me);
  if (vendor.id === 'smith' && uiState.venTab === 'forge') return renderForge(page, me);
  if (vendor.id === 'smith' && uiState.venTab === 'salvage') {
    return isDark ? renderSalvageDark(page, me) : renderSalvageClassic(page, me);
  }
  return isDark ? renderShopDark(page, me) : renderShopClassic(page, me);
}

const TABS = [
  ['shop', 'Shop'],
  ['forge', 'Forge'],
  ['salvage', 'Salvage'],
];

function tabButtons() {
  const isKnown = TABS.some(([id]) => id === uiState.venTab);
  const openTab = isKnown ? uiState.venTab : 'shop';
  return TABS.map(
    ([id, label]) => `<button data-t="${id}" class="${id === openTab ? 'sel' : ''}">${label}</button>`,
  ).join('');
}

// Oswin's Dark fantasy window has them in its header (syncSmithHeader)
export const vendorTabs = () => (isDarkSmith() ? '' : `<div class="vtabs">${tabButtons()}</div>`);

export function bindVendorTabs(page) {
  for (const button of page.querySelectorAll('.vtabs button')) {
    button.addEventListener('click', () => {
      uiState.venTab = button.dataset.t;
      hideTip();
      render();
    });
  }
}

// gold and salvage materials, shown together under the bag, the shop and the forge
export function goldLine(me) {
  const scrap = me.mats?.scrap || 0;
  const stones = me.mats?.gstone || 0;
  const stoneName = MATS.gstone.name + (stones === 1 ? '' : 's');
  if (!isDarkShop()) {
    return `<div class="goldline">${icon('gold')}<b>${me.gold}</b> gold<span class="mats" title="${
      MATS.scrap.desc
    }">${icon('scrap')}<b>${scrap}</b> ${MATS.scrap.name}</span><span class="mats g" title="${MATS.gstone.desc}">${icon(
      'gstone',
    )}<b>${stones}</b> ${stoneName}</span></div>`;
  }
  const gold = (me.gold || 0).toLocaleString('en-US');
  return `<div class="goldline fw-foot"><span>${icon(
    'gold',
  )}<b>${gold}</b> Gold</span><i></i><span class="mats" title="${MATS.scrap.desc}">${icon(
    'scrap',
  )}<b>${scrap.toLocaleString('en-US')}</b> ${MATS.scrap.name}</span><i></i><span class="mats g" title="${
    MATS.gstone.desc
  }">${icon('gstone')}<b>${stones}</b> ${stoneName}</span></div>`;
}

// an item you have, worn or in the bag, and where it is
export function findItem(uid) {
  const me = uiState.me;
  const slot = SLOTS.find(name => me.equip[name]?.uid === uid);
  if (slot) return { it: me.equip[slot], at: { c: 'eq', i: slot } };
  const index = me.inv.findIndex(item => item?.uid === uid);
  return index >= 0 ? { it: me.inv[index], at: { c: 'inv', i: index } } : null;
}
