// Reading a skill book (shared/books.js): a chance to raise a mastered skill a step, from M1 up to P. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { bookChance } from '../../books.js';
import { ACTIVE, M_RANK, P_RANK } from '../../skills.js';
import { deny } from './deny.js';

export class BooksPart {
  readBook(player, skill) {
    if (!ACTIVE[skill]) return;
    const base = `book_${skill}`;
    const index = player.inv.findIndex(item => item?.slot === 'book' && item.base === base);
    const reason = index < 0 ? `You have no book of ${ACTIVE[skill].name}` : whyNotRead(player, skill);
    if (reason) {
      deny(this, player, reason);
      return;
    }
    const book = player.inv[index];
    const rank = player.skills[skill];
    const ok = Math.random() * 100 < bookChance(rank);
    book.qty = (book.qty || 1) - 1;
    if (book.qty <= 0) player.inv[index] = null;
    if (ok) player.skills[skill] = rank + 1;
    player.dirty = true;
    this.events.push({
      e: 'book',
      id: player.id,
      s: skill,
      ok: ok ? 1 : 0,
      r: player.skills[skill],
      left: player.inv.reduce((count, item) => count + (item?.base === base ? item.qty : 0), 0),
    });
  }
}

function whyNotRead(player, skill) {
  const { name, cls } = ACTIVE[skill];
  const rank = player.skills[skill] || 0;
  if (cls !== player.cls) return 'That book is for another class';
  if (!rank) return `You don't know ${name}`;
  if (rank >= P_RANK) return `${name} is perfect already`;
  if (rank < M_RANK) return `${name} must reach M1 first (rank ${rank} of 10)`;
  return null;
}
