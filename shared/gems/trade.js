// Gems over a counter: Idony the Lapidary's trade, and the test stock on a dev server.
import { gemsFor, pickByWeight } from './drops.js';
import { clampGrade, GRADE_CAP, liveGrades } from './grades.js';
import { liveGems } from './in-play.js';
import { gemId, genGem, genSocket } from './items.js';

export const TRADE = { n: 3 }; // gems for one

// Idony's gem for the ones handed in: one of the customer's class, of none of those kinds unless there is no other, at
// the lowest of their grades.
export function tradeGems(gems, cls = null) {
  const handedIn = new Set(gems.map(gemId));
  const all = gemsFor(cls);
  const others = all.filter(id => !handedIn.has(id));
  const id = pickByWeight(others.length ? others : all);
  return genGem(id, Math.min(GRADE_CAP, ...gems.map(gem => clampGrade(gem.g))));
}

export const DEV_PRICE = 10; // gold

// What Mira also sells on a dev server (RAVENHOLD_DEV=1), so that every gem can be tried.
export const devStock = () => [
  genSocket(1),
  genSocket(2),
  ...liveGems().flatMap(id => liveGrades().map(grade => genGem(id, grade))),
];
