// Oswin the Smith: materials, forging, rerolling and salvage.
import { FORGE, MATS } from '../../../shared/items.js';
import { box, columns, escapeHtml } from '../html.js';
import { percent } from '../numbers.js';

const DRAWINGS = {
  scrap: `<svg viewBox="0 0 48 48"><path d="M8 32 L20 26 L30 30 L18 36Z" fill="#8a847a" stroke="#222"/>
    <path d="M8 32 L18 36 L18 41 L8 37Z" fill="#5a554e" stroke="#222"/>
    <path d="M18 36 L30 30 L30 35 L18 41Z" fill="#6e6860" stroke="#222"/>
    <path d="M22 20 L34 15 L42 19 L30 24Z" fill="#9a948a" stroke="#222"/></svg>`,
  gstone: `<svg viewBox="0 0 48 48">
    <path d="M24 4 L38 18 L24 44 L10 18Z" fill="#c8901a" stroke="#3a2600" stroke-width="1.5"/>
    <path d="M24 4 L30 18 L24 44 L18 18Z" fill="#f2c84a"/>
    <path d="M10 18 H38" stroke="#7a5208" stroke-width="1.5"/></svg>`,
};

function materialCard([id, material]) {
  return `<article class="stone" style="--sc:${material.col}"><div class="si">${DRAWINGS[id] || ''}</div>
    <div><h3>${material.name}</h3><p>${escapeHtml(material.desc)}</p></div></article>`;
}

function chanceCell(chance, step) {
  return `<td><small>+${step} → +${step + 1}</small><b>${chance}%</b></td>`;
}

const FORGING = `
  <p>Raises an item one step, up to <b>+${FORGE.max}</b>. Each step makes weapons deal <b>${percent(FORGE.dmg)}</b> more damage, armour and shields give <b>${percent(FORGE.armor)}</b> more armour, and necklaces’ affixes grow <b>${percent(FORGE.aff)}</b>.</p>
  <p>It costs gold and Iron Scrap (Uniques and Legendaries need Golden Stones too), and can fail: a failed try drops the item back one step.</p>`;

const REROLL =
  '<p>Gives every affix a new number within its range; the affixes themselves stay. It can go up or down, and costs more the better the item already is. To change <i>which</i> affixes an item has, use crafting stones.</p>';

const SALVAGE =
  '<p>Breaks gear down into Iron Scrap: more for higher rarity, level and forge steps. Uniques have a 1 in 3 chance of a Golden Stone; Legendaries always give one, sometimes two.</p>';

export const forge = {
  id: 'forge',
  name: 'Forge',
  title: 'Materials, the forge and salvage',
  intro:
    'Oswin the Smith, in town, does three things with your gear. Materials don’t take bag space: they’re counted under your bag.',
  body:
    `<div class="sgrid two">${Object.entries(MATS).map(materialCard).join('')}</div>` +
    columns(box('Forge', FORGING), box('Reroll', REROLL), box('Salvage', SALVAGE)) +
    `<h3 class="sub">Chance of each forge step</h3>
    <div class="tscroll"><table class="fc"><tr>${FORGE.chance.map(chanceCell).join('')}</tr></table></div>`,
};
