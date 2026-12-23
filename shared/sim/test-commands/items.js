// Test commands that put things in the player's bag.
import { genBook } from '../../books.js';
import { GEMS, SOCKET_STACK, gemFits, gemLive, genGem, genSocket, liveGrades, pickGem } from '../../gems.js';
import { STONES, STONE_STACK, genItem, genStone } from '../../items.js';
import { ACTIVE } from '../../skills.js';

const MOST_STONES = 5000;
const MOST_GEMS = 20;
const HIGHEST_FORGING = 9;
const SET_TRIES = 200;

export const itemCommands = {
  // A piece of gear: base, r (rarity), lvl (or else the player's), up (forged to +N), leg (a Legendary's id), set (a
  // set's id, or 1 for any set).
  item(sim, player, { base, r: rarity, lvl, up, leg, set }) {
    const roll = () => genItem(+lvl || player.level, { rarity: +rarity || 0, base, cls: player.cls, leg });
    let item = roll();
    for (let tries = 1; !isOfSet(item, set) && tries < SET_TRIES; tries++) item = roll();
    if (+up) item.up = Math.min(HIGHEST_FORGING, +up);
    give(sim, player, item);
  },

  // Crafting stones: k (wyrd, graft, hollow, crown or seal), n.
  stones: giveStones,
  wyrd: giveStones,

  // Skill gems: k (or else a random one), g (grade), n.
  gem(sim, player, { k: kind, g: grade, n: count }) {
    const id = GEMS[kind] ? kind : pickGem();
    for (let index = 0; index < Math.min(+count || 1, MOST_GEMS); index++) {
      give(sim, player, genGem(id, +grade || 1));
    }
  },

  // Every gem in play that fits a skill of the player's class, at every grade in play, and a stack of each socket.
  gemkit(sim, player) {
    const skills = Object.entries(ACTIVE).filter(([, { cls }]) => cls === player.cls);
    const fitsOne = gem => skills.some(([id, skill]) => gemFits(gem, skill.kind, skill.el, id));
    for (const gem of Object.keys(GEMS)) {
      if (!gemLive(gem) || !fitsOne(gem)) continue;
      for (const grade of liveGrades()) give(sim, player, genGem(gem, grade));
    }
    const socketCount = Math.min(skills.length, SOCKET_STACK);
    give(sim, player, genSocket(1, socketCount));
    give(sim, player, genSocket(2, socketCount));
  },

  // Gem sockets: n (1 or 2, which one), q (how many).
  socket(sim, player, { n: which, q: count }) {
    give(sim, player, genSocket(+which === 2 ? 2 : 1, Math.min(+count || 1, SOCKET_STACK)));
  },

  // Skill books: s (the skill, or else the one on the right mouse button), n.
  book(sim, player, { s, n: count }) {
    const skill = ACTIVE[s] ? s : player.bar.rmb;
    if (skill) give(sim, player, genBook(skill, +count || 1));
  },
};

function give(sim, player, item) {
  sim.addToInv(player, item);
  player.dirty = true;
}

function isOfSet(item, set) {
  if (!set) return true;
  return set === 1 ? Boolean(item.set) : item.set === set;
}

function giveStones(sim, player, { k: kind, n: count }) {
  const stone = STONES[kind] ? kind : 'wyrd';
  for (let left = Math.min(+count || 10, MOST_STONES); left > 0; left -= STONE_STACK) {
    give(sim, player, genStone(stone, Math.min(left, STONE_STACK)));
  }
}
