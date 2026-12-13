// Skill books (11 Dec 2026, the user: "skills levelled to 10, then M1; to level to M2 the player will need skill books with a
// chance to level the skill; M10, then P (perfect)". docs/design/combat.md "Skill ranks"). There is a book for every skill;
// reading one at M1 or above has BOOK_CHANCE to raise that skill a step, and is used up either way. A failed book costs
// nothing else. They drop from everything (BOOK_DROP): rarely from creatures and chests, often from guardians and bosses.
import { ACTIVE, M_RANK, P_RANK } from './skills.js';

export const BOOK_STACK = 99;
// the chance (%) a book works, by the M step the skill stands on: M1 -> M2 first, M10 -> P last
export const BOOK_CHANCE = [70, 65, 60, 55, 50, 45, 40, 35, 30, 25];
export const bookChance = rank => rank >= M_RANK && rank < P_RANK ? BOOK_CHANCE[rank - M_RANK] : 0;
// the chance of a book from one kill or chest (n2: of a second). stone: a Rift Stone; mini: a dungeon guardian; boss: a dungeon's or the wilds' boss
export const BOOK_DROP = { creature: { n: 0.003 }, elite: { n: 0.015 }, wood: { n: 0.02 }, iron: { n: 0.06 }, stone: { n: 0.12 }, mini: { n: 0.6 }, boss: { n: 1, n2: 0.6 } };
const OWN = 0.75;   // how often a book is for a skill you know (a mastered one M_WEIGHT times as likely); the rest are any of your class's
const M_WEIGHT = 3;

let uidN = 0; const uid = () => 'b' + Date.now().toString(36) + (uidN++).toString(36);
export const bookSkill = it => it?.slot === 'book' && it.base?.startsWith('book_') && ACTIVE[it.base.slice(5)] ? it.base.slice(5) : null;
export const isBook = it => !!bookSkill(it);
export const genBook = (s, qty = 1) => ({ uid: uid(), base: 'book_' + s, slot: 'book', cls: 'any', name: `Skill Book: ${ACTIVE[s].name}`, rarity: 2, lvl: 1, qty: Math.max(1, Math.min(qty | 0, BOOK_STACK)), stats: {}, mods: {}, value: 120 });
// the scribe's test stock (shared/world.js VENDORS 'scribe', dev servers only): one of every book, warrior's then archer's
export const bookStock = () => Object.keys(ACTIVE).map(s => genBook(s));
export const bookCount = (inv, s) => (inv || []).reduce((a, it) => a + (it?.base === 'book_' + s ? it.qty || 1 : 0), 0);
// which skill a dropped book is for
export function pickBook(cls, skills = {}) {
  const own = Object.keys(skills).filter(s => ACTIVE[s]?.cls === cls && skills[s] < P_RANK), all = Object.keys(ACTIVE).filter(s => ACTIVE[s].cls === cls);
  if (own.length && Math.random() < OWN) { const w = s => skills[s] >= M_RANK ? M_WEIGHT : 1; let r = Math.random() * own.reduce((a, s) => a + w(s), 0); for (const s of own) if ((r -= w(s)) <= 0) return s; }
  return all[Math.floor(Math.random() * all.length)];
}
export function bookDrops(kind, p) {
  const T = BOOK_DROP[kind]; if (!T || !p?.cls) return []; const out = [], one = () => out.push({ item: genBook(pickBook(p.cls, p.skills)) });
  if (Math.random() < T.n) one(); if (T.n2 && Math.random() < T.n2) one();
  return out;
}
