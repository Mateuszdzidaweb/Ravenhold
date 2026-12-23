// What a gem is made of:
//   name, col, glow   col is its colour on the page, glow the light it gives off on the ground
//   w                 its weight when a gem is picked at random
//   fam               its family (fits.js); a tuning gem has none
//   cls               the class it is for, when its skills don't say so
//   kinds, not        the kinds of skill it works on (skill-kinds.js), and the skills among them it doesn't
//   el, needEl        works on skills of that element, or of any element
//   skills            works on these skills only: { id: name }
//   grades            its numbers at grades I, II and III: { damage: [0.3, 0.45, 0.6] }
//   mods              the numbers -> what it changes, by the keys of NO_GEMS (mods.js)
//   desc, descFor     the numbers -> its text, on its own and in a given skill
// In the finished gem, mods, desc and descFor take a grade in place of the numbers.
import { clampGrade } from './grades.js';

export function gem({ grades = {}, mods, desc, descFor, ...rest }) {
  const byGrade = [0, 1, 2].map(index =>
    Object.fromEntries(Object.entries(grades).map(([name, values]) => [name, values[index]])),
  );
  const numbersAt = grade => byGrade[clampGrade(grade) - 1];
  return {
    ...rest,
    mods: (grade, skillId) => mods(numbersAt(grade), skillId),
    desc: grade => desc(numbersAt(grade)),
    ...(descFor && { descFor: (grade, skill, skillId) => descFor(numbersAt(grade), skill, skillId) }),
  };
}

export const percent = share => Math.round(share * 100);
