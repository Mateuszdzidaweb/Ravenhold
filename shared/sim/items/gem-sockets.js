// Gem sockets and the gems in them (shared/gems.js): opening a skill's sockets, setting gems and taking them out. Part
// of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import {
  FAM_MANY,
  gemFam,
  gemFits,
  gemId,
  gemLive,
  GEMS,
  gemWhere,
  isGem,
  isSocketItem,
  MAX_SOCKETS,
} from '../../gems.js';
import { ACTIVE } from '../../skills.js';
import { deny } from './deny.js';
import { tradeGemsIn } from './gem-trade.js';
import { dropAtFeet } from './moving.js';

const OPERATIONS = { socket: openSocket, set: setGem, unset: takeGemOut };

const FAMILY_NAMES = { el: 'an element', sig: 'a signature' };

const changesShape = gem => !!GEMS[gemId(gem)].mods(1).shape;

export class GemSocketsPart {
  // `request`: { op, s: the skill, i: a cell of the bag, k: one of the skill's sockets }.
  gemOp(player, request) {
    const { op, s: skill } = request;
    if (op === 'trade') {
      tradeGemsIn(this, player, request);
      return;
    }
    if (!ACTIVE[skill] || !player.skills?.[skill]) {
      deny(this, player, 'Learn the skill first');
      return;
    }
    player.sockets ||= {};
    player.gems ||= {};
    player.gems[skill] ||= new Array(MAX_SOCKETS).fill(null);
    if (!Object.hasOwn(OPERATIONS, op)) return;
    const event = OPERATIONS[op](this, player, request);
    if (!event) return;
    this.events.push({ e: 'gem', id: player.id, op, s: skill, ...event });
    this.recalc(player);
    this.qEvent(player, 'gem');
  }

  // A skill's gems back to the bag, or to the ground when it is full: when the tree is reset.
  unsocketAll(player, skill) {
    for (const gem of player.gems?.[skill] || []) {
      if (gem && !this.addToInv(player, gem)) dropAtFeet(this, player, gem);
    }
    if (player.gems) delete player.gems[skill];
  }
}

// Each operation returns what to tell the client, or nothing when it did nothing.

// A Gem Socket I opens the first, a Gem Socket II the second.
function openSocket(sim, player, { s: skill, i }) {
  const item = player.inv[i];
  if (!isSocketItem(item)) return null;
  const { name } = ACTIVE[skill];
  const open = player.sockets[skill] | 0;
  const opens = item.base === 'socket1' ? 1 : 2;
  if (open >= MAX_SOCKETS) return deny(sim, player, `${name} has both its sockets`);
  if (opens < open + 1) return deny(sim, player, `${name} has its first socket: the second needs a Gem Socket II`);
  if (opens > open + 1) return deny(sim, player, `${name} needs a Gem Socket I first`);
  player.sockets[skill] = open + 1;
  item.qty--;
  if (item.qty <= 0) player.inv[i] = null;
  return { n: open + 1 };
}

function setGem(sim, player, { s: skill, i, k: socket }) {
  const gem = player.inv[i];
  if (!isGem(gem)) return null;
  const reason = whyNotSocket(player, skill, socket) || whyNotGem(skill, gem, player.gems[skill]);
  if (reason) return deny(sim, player, reason);
  player.gems[skill][socket] = gem;
  player.inv[i] = null;
  return { name: gem.name, g: gem.g };
}

function whyNotSocket(player, skill, socket) {
  const open = player.sockets[skill] | 0;
  if (!open) return `${ACTIVE[skill].name} has no socket yet: use a Gem Socket I on it`;
  if (!Number.isInteger(socket) || socket < 0 || socket >= open) return 'That socket is not open';
  if (player.gems[skill][socket]) return 'That socket holds a gem: take it out first';
  return null;
}

// `held`: the skill's sockets, with null where there is no gem.
function whyNotGem(skill, gem, held) {
  const { name, kind, el: element } = ACTIVE[skill];
  const id = gemId(gem);
  const others = held.filter(Boolean);
  if (others.some(other => other.base === gem.base)) return `${name} already holds a ${gem.name}`;
  if (!gemLive(id)) return `${gem.name}s are set aside for now`;
  if (!gemFits(id, kind, element, skill)) {
    const isForSome = GEMS[id]?.skills || GEMS[id]?.el;
    return isForSome ? `A ${gem.name} fits ${gemWhere(id)}` : `A ${gem.name} does nothing on ${name}`;
  }
  const family = gemFam(gem);
  const sameFamily = family && !FAM_MANY.has(family) && others.find(other => gemFam(other) === family);
  if (sameFamily) {
    const what = FAMILY_NAMES[family] || `a ${family}`;
    return `${name} already holds ${what} gem, the ${sameFamily.name}: take it out first`;
  }
  const shaping = changesShape(gem) && others.find(changesShape);
  if (shaping) {
    return `${name} already holds a gem that changes how it shoots, the ${shaping.name}: take it out first`;
  }
  return null;
}

function takeGemOut(sim, player, { s: skill, k: socket }) {
  if (!Number.isInteger(socket)) return null; // a list has more than its cells: 'length', for one
  const held = player.gems[skill];
  const gem = held[socket];
  if (!gem) return null;
  const free = player.inv.indexOf(null);
  if (free < 0) return deny(sim, player, 'Inventory full');
  player.inv[free] = gem;
  held[socket] = null;
  if (!held.some(Boolean)) delete player.gems[skill];
  return { name: gem.name };
}
