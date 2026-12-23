// Legendaries, the bonuses in Uniques' names, and sets.
import { ENEMY } from '../../../shared/bestiary.js';
import { itemIconUrl } from '../../../shared/item-icons.js';
import { AFFIXES, BASES, LEGENDARIES, RARITY, SETS, SET_CHANCE, UNIQUE_BONUS } from '../../../shared/items.js';
import { box, columns, escapeHtml, image } from '../html.js';
import { gearName } from '../names.js';
import { percent, range } from '../numbers.js';

const LEGENDARY = 3;
const UNIQUE = 2;
const ICON_LEVEL = 13; // for one with no level of its own
const CLASS_NAMES = { archer: 'Archers', warrior: 'Warriors' };

function legendaryCard([id, legendary]) {
  const { name, desc, base, boss } = legendary;
  const source = boss ? ` · only from ${escapeHtml(ENEMY[boss]?.name || boss)}` : '';
  return `<article class="leg"><div class="gi">${image(legendaryIcon(id, legendary))}</div>
    <div class="gb"><h3>${escapeHtml(name)}</h3>
      <p class="who">${escapeHtml(gearName(base.replace(/^a_/, '')))} · ${wearers(legendary)}${source}</p>
      <p class="fx">${escapeHtml(desc)}</p>
      <div class="can">${fixedBonuses(legendary)}<span class="chip more">+ 2 random affixes</span></div>
    </div></article>`;
}

function legendaryIcon(id, legendary) {
  const base = legendary.bases ? legendary.bases.at(-1) : legendary.base;
  const level = legendary.minLevel || ICON_LEVEL;
  return itemIconUrl(base, level, LEGENDARY, BASES[base].cls || 'archer', { ...legendary, leg: id });
}

function wearers({ base, bases }) {
  const className = bases ? null : BASES[base].cls;
  return CLASS_NAMES[className] ?? 'Both classes';
}

function fixedBonuses({ fixed = {} }) {
  return Object.entries(fixed)
    .map(([key, bounds]) => {
      const { el: element, label } = AFFIXES[key];
      return `<span class="chip${element ? ` el-${element}` : ''}">${escapeHtml(label(range(bounds)))}</span>`;
    })
    .join('');
}

function setBox(set) {
  const pieces = Object.values(set.pieces).map(escapeHtml);
  const level = set.minLevel ? ` · Level ${set.minLevel}+` : '';
  const bonuses = Object.entries(set.text)
    .map(([count, text]) => `<li><b>${count} pieces:</b> ${escapeHtml(text)}</li>`)
    .join('');
  return `<div class="box set" style="--sc:${set.color}"><h3>${escapeHtml(set.name)}</h3>
    <p class="who">${CLASS_NAMES[set.cls]} · ${RARITY[set.rarity ?? UNIQUE].name} · ${pieces.length} pieces${level}</p>
    <p>${pieces.join(' · ')}</p><ul>${bonuses}</ul></div>`;
}

const nameBonusRows = Object.entries(UNIQUE_BONUS)
  .map(([suffix, key]) => {
    const bonus = AFFIXES[key].label('#');
    return `<tr><td><i>…${escapeHtml(suffix)}</i></td><td>${escapeHtml(bonus)}</td></tr>`;
  })
  .join('');

const NAME_BONUSES = `<div class="box"><h3 class="r2">Unique name bonuses</h3>
  <p>A Unique’s name says which bonus it always carries, on top of its random affixes (if its type can roll that affix).</p>
  <table class="ub">${nameBonusRows}</table></div>`;

const SET_PIECES = `
  <p>Runebound pieces enter the Archer’s regular Legendary pool at item level 15. They have two fixed bonuses and two random affixes. Find their models and stats in <a href="#gear">Gear</a>.</p>
  <p>Each matching Unique set has a ${percent(SET_CHANCE)} chance on a Unique of its type for its class. Set bonuses stack as you equip more pieces.</p>`;

export const legendaries = {
  id: 'legendary',
  name: 'Legendaries',
  title: 'Legendaries, Uniques and sets',
  intro:
    'A <b class="r3">Legendary</b> is always the same hand-made item: its name, its special effect and its two own bonuses never change, and it rolls two random affixes besides. Some only drop from one boss.',
  body:
    `<div class="ggrid">${Object.entries(LEGENDARIES).map(legendaryCard).join('')}</div>` +
    columns(NAME_BONUSES, ...Object.values(SETS).map(setBox), box('Set pieces', SET_PIECES)),
};
