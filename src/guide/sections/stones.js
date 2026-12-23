// The crafting stones: what each does and where they drop.
import { STONES, STONE_DROP, STONE_STACK } from '../../../shared/items.js';
import { box, columns, escapeHtml, image, list } from '../html.js';
import { percent, percentOf, sumOf } from '../numbers.js';

const ADVICE = {
  wyrd: 'Use it when an item has the right base but the wrong affixes.',
  graft: 'Use it on an item that hasn’t got all the affixes its rarity allows.',
  hollow: 'Use it to clear out a bad affix, then add a better one with a Graftstone. Which affix goes is random.',
  crown:
    'A Normal item always becomes Rare and gains affixes to match. A Rare that becomes Unique gets a new name and its name’s bonus.',
  seal: 'Drop it on an item and a small menu asks which affix to keep, showing each one’s tier. Keep your T1 and roll the rest.',
};

const allWeights = sumOf(Object.values(STONES).map(stone => stone.w));

function stoneCard([id, stone]) {
  return `<article class="stone" style="--sc:${stone.col}">
    <div class="si">${image(`/img/items/${id}stone.png`)}</div>
    <div><h3>${stone.name}</h3><p>${escapeHtml(stone.desc)}</p><p class="dim">${ADVICE[id] || ''}</p>
      <p class="odds">${percentOf(stone.w, allWeights)}% of stones found</p></div></article>`;
}

const SOURCES = list([
  `Rift Stones: ${STONE_DROP.stone.join('–')} each`,
  `Dungeon guardians: ${STONE_DROP.mini.join('–')}`,
  `Bosses: ${STONE_DROP.boss.join('–')}`,
  `Any creature: a ${percent(STONE_DROP.creature)} chance of one; elites ${percent(STONE_DROP.elite)}`,
]);

const NEVER_TOUCHED = `
  <p>A Legendary’s own two bonuses and a Unique’s name bonus always stay. Stones change affixes, not the item’s level, base damage or armour (except a Crownstone, which raises its rarity).</p>
  <p>Stones can’t be sold, and don’t work on potions, quest items or other stones.</p>`;

export const stones = {
  id: 'stones',
  name: 'Stones',
  title: 'Crafting stones',
  intro: `Stones stack up to ${STONE_STACK} in one bag slot. <b>Drag a stone onto an item</b>, in your bag or worn, to use it; while you drag, the items it can work on glow in its colour. A stone that can’t work on an item is not used up.`,
  body:
    `<div class="sgrid">${Object.entries(STONES).map(stoneCard).join('')}</div>` +
    columns(box('Where they drop', SOURCES), box('What stones never touch', NEVER_TOUCHED)),
};
