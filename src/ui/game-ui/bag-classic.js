// The character window in Classic and High fantasy: the equipment round the figure, the stats and the bag on one page.
import { INV_SIZE } from '../../../shared/sim.js';
import { CLASSES } from '../../../shared/skills.js';
import { isTakenByWeapon, slotPicture } from './character-window.js';
import { esc } from './dom.js';
import { figureBox, updatePreview } from './figure.js';
import { SLOT_LABEL, bindItemCell, cellHtml, cellPlace } from './item-cells.js';
import { getMe, uiState } from './ui-state.js';
import { goldLine } from './vendor.js';
import { characterWindow } from './windows.js';

export function renderInv() {
  const me = uiState.me;
  if (!me) return;
  const page = characterWindow.querySelector('.gwb');
  const cells = Array.from(
    { length: INV_SIZE },
    (_, index) => `<div class="cell" data-c="inv" data-i="${index}">${cellHtml(me.inv[index])}</div>`,
  );
  page.innerHTML = `<div class="who"><b>${esc(getMe?.()?.name || '')}</b><small>Level ${me.level} ${
    CLASSES[me.cls].name
  }</small></div>
    ${equipmentHtml(me)}
    ${statsHtml(me)}
    <div class="bag">${cells.join('')}</div>
    ${goldLine(me)}`;
  page.querySelector('.figure').replaceWith(figureBox);
  updatePreview(me);
  for (const cell of page.querySelectorAll('.eq')) {
    bindItemCell(cell, me.equip[cell.dataset.i], cellPlace(cell), 'equipped');
  }
  for (const cell of page.querySelectorAll('.cell')) {
    bindItemCell(cell, me.inv[+cell.dataset.i], cellPlace(cell), 'inv');
  }
}

function slotHtml(slot, me, isTall = false) {
  const item = me.equip[slot];
  const isWarriorOnly = slot === 'offhand' && me.cls === 'archer';
  const isTaken = !isWarriorOnly && isTakenByWeapon(slot, me);
  const classes = `eq eq-${slot} ${isTall ? 'tall' : ''}${item ? ' full' : ''}${isWarriorOnly || isTaken ? ' na' : ''}`;
  let label = SLOT_LABEL[slot];
  if (isWarriorOnly) label = 'Warrior only';
  if (isTaken) label = 'Two-handed';
  return `<div class="${classes}" data-c="eq" data-i="${slot}"><i class="eqbg">${slotPicture(
    slot,
    me,
  )}</i><span>${label}</span>${cellHtml(item)}</div>`;
}

function equipmentHtml(me) {
  const slot = (name, isTall) => slotHtml(name, me, isTall);
  return `<div class="paper">
    <div class="pcol">${slot('helmet')}${slot('weapon', true)}${slot('gloves')}${slot('legs')}${slot('boots')}</div>
    <div class="figure"></div>
    <div class="pcol">${slot('amulet')}${slot('body', true)}${slot('belt')}${slot('offhand')}</div>
  </div>`;
}

function statsHtml(me) {
  const { stats } = me;
  const rows = [
    ['Life', `${me.hp ?? ''} / ${stats.maxHp}`],
    ['Mana', `${me.mp ?? ''} / ${stats.maxMp}`],
    ['Damage', `${stats.dmgMin}–${stats.dmgMax}`],
    ['Attacks/s', stats.aps],
    ['Armour', stats.armor],
    ['Crit', `${stats.crit}% ×${stats.critMulti}%`],
    ['Move speed', stats.ms],
    ['Stamina', `${stats.maxSt} (+${stats.stRegen}/s)`],
    ['Block', `${stats.block}%`],
    ['Item rarity', `+${stats.mf}%`],
    ['Gold found', `+${stats.gf}%`],
  ];
  const lines = rows.map(([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`);
  return `<div class="stats">${lines.join('')}</div>`;
}
