// The character window, Dark fantasy: the header (class emblem, name, level and class), the equipment round the live
// figure with each slot named, a bar that folds the stats out at the side (stats-panel.js), and the bag (bag.js).
import { isTwoHanded } from '../../../shared/items.js';
import { CLASSES } from '../../../shared/skills.js';
import { renderStats } from '../character-stats.js';
import { bagHtml, bindBag, renderBag, renderBagHead } from './bag.js';
import { esc } from './dom.js';
import { figureBox, updatePreview } from './figure.js';
import { GLYPHS, glyph, icon } from './icons.js';
import { art, bindItemCell, cellHtml, cellPlace } from './item-cells.js';
import { addStatsPanel, fitSide, syncSideBar, toggleStatsPanel } from './stats-panel.js';
import { getMe, uiState } from './ui-state.js';
import { characterWindow } from './windows.js';

export let isCharacterWindowBuilt = false;

const SLOT_NAMES = {
  weapon: 'Weapon',
  offhand: 'Shield',
  helmet: 'Helmet',
  body: 'Armour',
  gloves: 'Gauntlets',
  boots: 'Boots',
  legs: 'Legs',
  amulet: 'Necklace',
  ring: 'Ring',
  belt: 'Belt',
};
const ARCHER_SLOT_NAMES = { weapon: 'Bow', helmet: 'Hood', gloves: 'Gloves', legs: 'Trousers' };

export function renderInvDark() {
  const me = uiState.me;
  if (!me) return;
  if (!isCharacterWindowBuilt) buildCharacterWindow();
  const page = characterWindow.querySelector('.gwb');
  const name = getMe?.()?.name;
  renderHeader(me, name);
  renderBagHead(page, me);
  renderEquipment(page, me);
  placeFigure(page);
  updatePreview(me);
  for (const cell of page.querySelectorAll('.cw2-doll .eq')) {
    bindItemCell(cell, me.equip[cell.dataset.i], cellPlace(cell), 'equipped');
  }
  const crest =
    characterWindow.querySelector('.gwh .cw-emb').outerHTML +
    characterWindow.querySelector('.gwh .cw-wreath').outerHTML;
  renderStats(characterWindow.querySelector('.cs2-sheet'), me, { name, crest, art, esc });
  fitSide();
  syncSideBar();
  renderBag();
}

function buildCharacterWindow() {
  addStatsPanel();
  characterWindow.classList.add('cw2w');
  characterWindow.querySelector('.gwh span').innerHTML = `<i class="cw-emb"></i><i class="cw-wreath">${glyph(
    GLYPHS.laurel,
  )}</i>
    <div class="cw-who"><b class="nm"></b><small class="lc"></small></div>`;
  const page = characterWindow.querySelector('.gwb');
  page.innerHTML = `<section class="cw2-char">
      <div class="cw2-doll"><div class="cw2-col l"></div><div class="figure"></div><div class="cw2-col r"></div></div>
      <button class="cw2-sbar">${glyph(GLYPHS.swords)}<span>Character stats</span>${glyph(GLYPHS.chev)}</button>
    </section>
    ${bagHtml()}`;
  page.querySelector('.cw2-sbar').onclick = toggleStatsPanel;
  bindBag(page, renderInvDark);
  isCharacterWindowBuilt = true;
}

function renderHeader(me, name) {
  characterWindow.querySelector('.cw-emb').innerHTML = icon(me.cls === 'archer' ? 'bow' : 'sword1');
  characterWindow.querySelector('.cw-who .nm').textContent = name || '';
  characterWindow.querySelector('.cw-who .lc').textContent = `Level ${me.level} · ${CLASSES[me.cls].name}`;
}

function slotName(slot, me) {
  if (isTakenByWeapon(slot, me)) return 'Two-handed';
  if (me.cls !== 'archer') return SLOT_NAMES[slot];
  if (slot === 'weapon' && me.equip.weapon?.base === 'crossbow') return 'Crossbow';
  return ARCHER_SLOT_NAMES[slot] || SLOT_NAMES[slot];
}

// the picture behind an empty slot
export function slotPicture(slot, me) {
  if (slot === 'weapon') return icon(me.cls === 'archer' ? 'bow' : 'sword1');
  if (isTakenByWeapon(slot, me)) return art(me.equip.weapon);
  return icon(slot === 'offhand' ? 'shield' : slot);
}

// the shield's slot while a two-handed weapon takes both hands (a shield put there sends the weapon to the bag)
export const isTakenByWeapon = (slot, me) => slot === 'offhand' && isTwoHanded(me.equip.weapon);

function slotHtml(slot, me) {
  const item = me.equip[slot];
  const isTaken = isTakenByWeapon(slot, me);
  const classes = ['eq', `eq-${slot}`];
  if (item) classes.push('full', `r${item.rarity | 0}`);
  if (isTaken) classes.push('na');
  const hint = isTaken ? 'title="Your weapon takes both hands. Put on a shield to swap it out."' : '';
  return `<div class="cw2-slot"><span>${slotName(slot, me)}</span>
    <div class="${classes.join(' ')}" data-c="eq" data-i="${slot}" ${hint}>
      <i class="eqbg">${slotPicture(slot, me)}</i>${cellHtml(item)}</div></div>`;
}

// the slots round the figure (a shield only for warriors)
function renderEquipment(page, me) {
  const slots = (...names) => names.map(slot => slotHtml(slot, me)).join('');
  const pair = html => `<div class="cw2-pair">${html}</div>`;
  const weapons = me.cls === 'archer' ? slots('weapon') : pair(slots('weapon', 'offhand'));
  page.querySelector('.cw2-col.l').innerHTML = slots('helmet') + weapons + slots('gloves', 'boots');
  page.querySelector('.cw2-col.r').innerHTML = pair(slots('amulet', 'ring')) + slots('body', 'belt', 'legs');
}

function placeFigure(page) {
  const figure = page.querySelector('.cw2-doll .figure');
  if (figure !== figureBox) figure.replaceWith(figureBox);
  if (figureBox.querySelector('.fig-hint2')) return;
  figureBox.querySelector('.fig-hint')?.remove();
  const arrow = glyph(GLYPHS.rotate);
  figureBox.insertAdjacentHTML('beforeend', `<div class="fig-hint2">${arrow}Drag to rotate${arrow}</div>`);
}

export function setUpCharacterWindow() {
  addEventListener('resize', () => {
    if (uiState.open.inv) fitSide();
  });
}
