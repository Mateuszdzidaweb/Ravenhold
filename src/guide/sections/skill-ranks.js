// Skill ranks, mastery and the books that raise it.
import { BOOK_CHANCE, BOOK_DROP } from '../../../shared/books.js';

function bookStep(chance, index) {
  const next = index + 1 < BOOK_CHANCE.length ? `M${index + 2}` : 'P';
  return `M${index + 1} to ${next} <b>${chance}%</b>`;
}

const chanceFrom = source => `${BOOK_DROP[source].n * 100}%`;

const RULES = [
  'There is a book for every skill. Right-click one in your bag, or use the button in the Skills window. It is used up whether or not it works.',
  `The chance it works: ${BOOK_CHANCE.map(bookStep).join(', ')}.`,
  `Where they drop: bosses always (often two), dungeon guardians ${chanceFrom('mini')}, Rift Stones ${chanceFrom('stone')}, iron chests ${chanceFrom('iron')}, wooden chests ${chanceFrom('wood')}, elites ${chanceFrom('elite')}, other enemies ${chanceFrom('creature')}. Most are for skills you know.`,
  'Resetting the tree gives back the skill points. What books taught is remembered: reach M1 again and it returns.',
];

export const skillRanks = {
  id: 'ranks',
  name: 'Skill ranks',
  title: 'Skill ranks and skill books',
  intro:
    'A skill starts weak and grows with you. Skill points take it from rank 1 to <b>10</b>, one point and one character level a rank; one more point masters it, at <b>M1</b>, with no level needed. From there only <b>skill books</b> raise it, to <b>M10</b> and at last <b>P</b>: perfect. A mastered skill looks better, and a perfect one better still.',
  body: `<ul class="plain">${RULES.map(rule => `<li>${rule}</li>`).join('')}</ul>`,
};
