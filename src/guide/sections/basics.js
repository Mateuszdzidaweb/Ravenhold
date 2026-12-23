// How gear works: rarity, level, class, tiers and quality.
import { AFFIX_TIERS, RARITY, RARITY_WEIGHTS, RES_CAP, TIER_COL } from '../../../shared/items.js';
import { box, columns } from '../html.js';
import { percent, percentOf, range, sumOf } from '../numbers.js';

const NORMAL = 0;
const UNIQUE = 2;
const LEGENDARY = 3;

const allWeights = sumOf(RARITY_WEIGHTS);

function rarityCard(rarity, index) {
  return `<div class="rcard r${index}"><h3>${rarity.name}</h3>
    <p>${affixCount(rarity, index)}</p>
    <p>${strength(rarity)}</p>
    <p class="odds">${odds(index)}</p></div>`;
}

function affixCount({ affixes }, index) {
  const count = index === LEGENDARY ? '2 of its own + 2' : range(affixes);
  const word = index === NORMAL ? 'affix' : 'affixes';
  return `<b>${count}</b> ${word}${index === UNIQUE ? ', plus its name’s bonus' : ''}`;
}

function strength({ baseMul, affMul }) {
  const base = baseMul > 1 ? `+${percent(baseMul - 1)} base damage or armour` : 'Plain base damage or armour';
  return affMul > 1 ? `${base}; affixes ${percent(affMul - 1)} stronger` : base;
}

function odds(index) {
  const weight = RARITY_WEIGHTS[index];
  const share = `${percentOf(weight, allWeights)}% of gear drops`;
  return index === LEGENDARY ? `${share} (1 in ${Math.round(allWeights / weight)})` : share;
}

function tierRow() {
  const tiers = Array.from({ length: AFFIX_TIERS }, (_, index) => index + 1);
  return tiers.map(tier => `<span style="color:${TIER_COL[tier]}">T${tier}</span>`).join(' ');
}

const LEVEL = `
  <p>An item’s level is also the level you need to wear it. Gear drops within 3 levels of the creature that dropped it, and higher-level gear rolls bigger numbers on everything.</p>
  <p>The name of a Normal or Unique item tells you its band: <i>Short Bow</i> is level 1–4, <i>Warden Bow</i> 17 and up.</p>`;

const CLASS = `
  <p><b>Archers</b> use bows, crossbows and leather armour. <b>Warriors</b> use swords, hammers, shields and plate. Necklaces and belts are for both.</p>
  <p>Fire, Lightning, Poison and Frost affixes follow the archer’s skill tree, so they only roll on archer gear.</p>`;

const TIERS = `
  <p>Every affix shows its <b>tier</b>: where its number sits in what it could have rolled on that item. <b>T1</b> is the top fifth, <b>T${AFFIX_TIERS}</b> the bottom. A T1 roll is worth keeping: seal it with a Sealstone and roll the rest.</p>
  <p class="qrow">${tierRow()}</p>
  <p>The small % in the corner of an item is all its rolls together: 0% means every affix rolled its lowest, 100% its highest. An empty affix slot counts as 0%, so only an item with all the affixes its rarity allows can be 100%; a <b>Graftstone</b> fills one.</p>`;

const RESISTANCES = `
  <p>Some creatures strike partly with an element, and armour does nothing against that part. <b>Frost</b>: Frostfang Glacier's creatures and the Frostfang wolves (icy-blue numbers when you're hit). <b>Fire</b>: the Ashen Bears and the Hollow Deep's cultists and king (orange numbers). <b>Frost Resistance</b> and <b>Fire Resistance</b> take their share off; Frost Resistance also makes Chill wear off sooner. They roll on armour, shields, necklaces and rings, and stop at <b>${RES_CAP}%</b>.</p>`;

const FINDING = `
  <p><b>Item Rarity</b> raises the chance of everything better than Normal: +50% makes each of them roughly half as likely again. <b>Gold found</b> raises the gold you pick up.</p>
  <p>Elites drop better loot, and bosses better still.</p>`;

export const basics = {
  id: 'basics',
  name: 'Basics',
  title: 'How gear works',
  intro:
    'Every piece of gear has a type (bow, helmet, belt…), a rarity, a level and a few random <b>affixes</b>: the bonus lines under its base stats. Hover an item in your bag to see all of it.',
  body:
    `<div class="rgrid">${RARITY.map(rarityCard).join('')}</div>` +
    columns(
      box('Item level', LEVEL),
      box('Class', CLASS),
      box('Tiers and quality', TIERS),
      box('Resistances', RESISTANCES),
      box('Item Rarity and Gold found', FINDING),
    ),
};
