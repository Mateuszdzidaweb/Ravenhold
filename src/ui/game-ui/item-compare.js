// What changes if you equip an item instead of the one you wear, line by line (green gained, red lost).
import { AFFIXES, LEGENDARIES, forged } from '../../../shared/items.js';
import { esc } from './dom.js';

const sign = change => (change > 0 ? '+' : '−');
const signed = change => sign(change) + Math.abs(change);
const roundToHundredths = value => Math.round(value * 100) / 100;

const changeHtml = (change, text) => `<div class="tdiff ${change > 0 ? 'up' : 'down'}">${text}</div>`;

// a bonus's label with the change's sign in front of its number
function affixChangeText(key, change) {
  const text = AFFIXES[key].label(Math.abs(change));
  if (text.includes('+')) return text.replace('+', sign(change));
  return text.replace(/\d+(\.\d+)?/, number => sign(change) + number);
}

const averageDamage = stats => ((stats.dmgMin || 0) + (stats.dmgMax || 0)) / 2;

// Each function below gives [change, text] pairs; a change of 0 isn't shown.
function weaponChanges(item, worn) {
  const now = forged(item);
  const before = forged(worn);
  if (now.dmgMin == null && before.dmgMin == null) return [];
  const damage = Math.round(averageDamage(now) - averageDamage(before));
  const speed = roundToHundredths((item.stats?.aps || 0) - (worn.stats?.aps || 0));
  return [
    [damage, `${signed(damage)} average Damage`],
    [speed, `${signed(speed)} Attacks per second`],
  ];
}

function bodyChanges(item, worn) {
  const now = forged(item);
  const before = forged(worn);
  const armour = (now.armor || 0) - (before.armor || 0);
  const life = (now.imp?.life || 0) - (before.imp?.life || 0);
  const mana = (now.imp?.mana || 0) - (before.imp?.mana || 0);
  return [
    [armour, `${signed(armour)} Armour`],
    [life, `${signed(life)} maximum Life`],
    [mana, `${signed(mana)} maximum Mana`],
  ];
}

function affixChanges(item, worn) {
  const now = forged(item).mods;
  const before = forged(worn).mods;
  const keys = new Set([...Object.keys(now), ...Object.keys(before)]);
  return [...keys]
    .filter(key => AFFIXES[key])
    .map(key => {
      const change = roundToHundredths((now[key] || 0) - (before[key] || 0));
      return [change, affixChangeText(key, change)];
    });
}

function legendaryChanges(item, worn) {
  if (item.leg === worn.leg) return [];
  const lost = LEGENDARIES[worn.leg];
  const gained = LEGENDARIES[item.leg];
  const changes = [];
  if (lost) changes.push([-1, `Lose ${esc(lost.name)}'s effect`]);
  if (gained) changes.push([1, `Gain ${esc(gained.name)}'s effect`]);
  return changes;
}

export function comparisonHtml(item, worn) {
  const changes = [
    ...weaponChanges(item, worn),
    ...bodyChanges(item, worn),
    ...affixChanges(item, worn),
    ...legendaryChanges(item, worn),
  ];
  const lines = changes.filter(([change]) => change).map(([change, text]) => changeHtml(change, text));
  return `<div class="tsep"></div><div class="tcmp">If you equip this</div>${
    lines.join('') || '<div class="tdiff">No change</div>'
  }`;
}

// while an item is compared with what you wear, that equipped slot glows in the Character window
export function markCompared(slot) {
  document.querySelectorAll('.eq.cmp').forEach(cell => cell.classList.remove('cmp'));
  if (slot) document.querySelectorAll(`.eq[data-i="${slot}"]`).forEach(cell => cell.classList.add('cmp'));
}
