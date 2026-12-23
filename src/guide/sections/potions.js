// The potions and the belt.
import { BELT, POTION_TIERS, POTION_TIME } from '../../../shared/items.js';
import { box, columns, image, table } from '../html.js';
import { percent } from '../numbers.js';

const COLUMNS = ['Bottle', 'From level', 'Healing Potion', 'Mana Potion'];

function bottleRow({ size, lvl, hp: [lifeShare, life], mp: [manaShare, mana] }, index) {
  const pictures = image(`/img/potions/hp_${index + 1}.webp`) + image(`/img/potions/mp_${index + 1}.webp`);
  return `<tr><td><span class="pots">${pictures}</span> ${size}</td><td class="num">${lvl}</td>
    <td>${percent(lifeShare)} of life +${life}</td><td>${percent(manaShare)} of mana +${mana}</td></tr>`;
}

const YOUR_BELT = `<p>You carry up to <b>${BELT}</b> of each kind. Belts can roll <i>+1 or +2 to maximum Healing (or Mana) Potions</i> to carry more.</p>`;

const BIGGER_BOTTLES =
  '<p>Mira sells bigger bottles once you reach their level. After you buy one, that size is yours: every potion you find or are given from then on is that size too.</p>';

export const potions = {
  id: 'potions',
  name: 'Potions',
  title: 'Potions',
  intro: `Drink a Healing Potion with <b>Q</b> and a Mana Potion with <b>E</b> (both keys can be changed in Settings). A potion restores over ${POTION_TIME} seconds, and being hit doesn’t stop it.`,
  body:
    table('aff pt', COLUMNS, `<tbody>${POTION_TIERS.map(bottleRow).join('')}</tbody>`) +
    columns(box('Your belt', YOUR_BELT), box('Bigger bottles', BIGGER_BOTTLES)),
};
