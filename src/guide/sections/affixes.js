// The table of every affix: its numbers, what it is good for and where it rolls.
import { AFFIXES, BASES, RARITY, affixBounds } from '../../../shared/items.js';
import { ATTR } from '../../../shared/skills.js';
import { escapeHtml, table } from '../html.js';
import { GEAR_TYPES, gearName } from '../names.js';
import { percent, range } from '../numbers.js';
import { affixUse } from './affix-uses.js';

const CLASSES = ['archer', 'warrior'];
const LOW_LEVEL = 1;
const HIGH_LEVEL = 30;
const VERY_RARE = 0.3; // chance to roll, against an ordinary affix
const COLUMNS = ['Affix', `Level ${LOW_LEVEL}`, `Level ${HIGH_LEVEL}`, 'Archer', 'Warrior', 'Rolls on'];

const GROUPS = withTheRest([
  ['Life and defence', ['life', 'mana', 'armor', 'frostRes', 'fireRes', 'regen', 'manaRegen', 'block']],
  ['Offence', ['flatDmg', 'dmgPct', 'asPct', 'crit', 'critMulti', 'lifeOnHit', 'manaOnHit']],
  ['Status chances (any skill)', ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']],
  ['Movement and stamina', ['msPct', 'stamina', 'stRegen', 'stRegenPct']],
  ['Attributes', ['str', 'dex', 'int', 'allAttr']],
  ['Loot', ['mf', 'gf']],
  ['Potions', ['hpPots', 'mpPots']],
  ['Archer elements', elementAffixesOf('archer')],
  ['Warrior paths', elementAffixesOf('warrior')],
]);

function elementAffixesOf(className) {
  return Object.keys(AFFIXES).filter(key => AFFIXES[key].el && AFFIXES[key].cls === className);
}

// So that a new affix shows up without being added here.
function withTheRest(groups) {
  const listed = new Set(groups.flatMap(([, keys]) => keys));
  const rest = Object.keys(AFFIXES).filter(key => !listed.has(key));
  return rest.length ? [...groups, ['Other', rest]] : groups;
}

function groupRows([title, keys]) {
  const rows = keys.filter(key => AFFIXES[key]).map(key => affixRow(key, title));
  return `<tbody><tr class="grp"><th colspan="${COLUMNS.length}">${title}</th></tr>${rows.join('')}</tbody>`;
}

function affixRow(key, groupTitle) {
  const { el: element, label } = AFFIXES[key];
  const className = element ? `an el-${element}` : 'an';
  return `<tr data-q="${escapeHtml(searchText(key, groupTitle))}">
    <td class="${className}">${escapeHtml(label('#'))}${note(key)}</td>
    <td class="num">${numbersAt(key, LOW_LEVEL)}</td><td class="num">${numbersAt(key, HIGH_LEVEL)}</td>
    ${CLASSES.map(name => useCell(affixUse(key, name))).join('')}
    <td class="on">${rollsOn(key)}</td></tr>`;
}

function searchText(key, groupTitle) {
  const { el: element, label } = AFFIXES[key];
  const uses = CLASSES.map(name => {
    const { role, text } = affixUse(key, name);
    return `${name} ${role ?? ''} ${text}`;
  });
  return [label('#'), groupTitle, element || '', ...uses].join(' ').toLowerCase();
}

function note(key) {
  const { w: weight } = AFFIXES[key];
  const notes = [];
  if (weight < 1) notes.push(weight <= VERY_RARE ? 'very rare' : 'rarer');
  if (ATTR[key]) notes.push(`each point: ${ATTR[key].desc}`);
  if (key === 'allAttr') notes.push('Strength, Dexterity and Intelligence each');
  return notes.length ? `<small class="nt">${escapeHtml(notes.join(' · '))}</small>` : '';
}

function numbersAt(key, level) {
  const affix = AFFIXES[key];
  return range(affixBounds(key, level, affix.r, 1)) + (affix.pct ? '%' : '');
}

function useCell({ role, text }) {
  if (!role) return `<td class="for for-no">${escapeHtml(text)}</td>`;
  const initial = role[0].toLowerCase(); // the class guide.css colours it by
  return `<td class="for for-${initial}"><b>${role}</b> ${escapeHtml(text)}</td>`;
}

function rollsOn(key) {
  const types = GEAR_TYPES.filter(type => AFFIXES[key].on.includes(type) && fitsClass(AFFIXES[key], type));
  if (types.length === GEAR_TYPES.length) return 'Any item';
  return types.map(gearName).join(', ') || '<span class="none">nothing at the moment</span>';
}

// An archer's affix is no use on a warrior's gear, except where leather is made of that type too.
function fitsClass(affix, type) {
  const hasLeather = BASES[`a_${type}`];
  return affix.cls !== 'archer' || BASES[type].cls !== 'warrior' || hasLeather;
}

export const affixes = {
  id: 'affixes',
  name: 'Affixes',
  title: 'Affixes',
  intro: `Each item picks its affixes at random from its type’s list, never the same one twice. The <b>Archer</b> and <b>Warrior</b> columns say what each one does for that class, and whether it is for <b>damage</b>, <b>survival</b> or <b>utility</b>: look for the damage ones to hit harder, the survival ones (Strength, Life, Armour, Evasion) to last longer. The <b>#</b> is the rolled number: the table shows what it can be on a Normal or Rare item at level ${LOW_LEVEL} and level ${HIGH_LEVEL}. Life and Armour grow the most with level; Attack Speed and the crits barely grow, so a low-level item can still roll them well (Uniques roll ${percent(RARITY[2].affMul - 1)} higher, Legendaries ${percent(RARITY[3].affMul - 1)}).`,
  body:
    '<input id="afind" type="search" placeholder="Find an affix…" aria-label="Find an affix">' +
    table('aff', COLUMNS, GROUPS.map(groupRows).join('')),
};
