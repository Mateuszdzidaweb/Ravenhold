// The crafting stones used on an item (STONES in shared/items.js). A stone is used up when it does something, even a
// Crownstone that crumbles; one that can't work on the item is kept.
import {
  addAffix,
  affixRoom,
  affixTier,
  canStone,
  itemName,
  raiseRarity,
  randomAffixes,
  removeAffix,
  rerollAffixes,
  STONES,
} from '../../items.js';
import { deny } from './deny.js';

const UNIQUE = 2; // `rarity`
const CROWN_RESULTS = ['crumble', 'rare']; // by what raiseRarity returns: anything more is a unique item

// Each returns what happened, for the client: `res`, with the affix `k` and its value `v` where there is one. Or the
// reason it can't: { reason }.
const EFFECTS = {
  wyrd(item, player) {
    rerollAffixes(item, player.cls);
    return { res: 'reroll' };
  },
  seal(item, player, kept) {
    if (!randomAffixes(item).includes(kept)) return { reason: 'Choose the affix to keep' };
    rerollAffixes(item, player.cls, kept);
    return { res: 'seal', k: kept, v: item.mods[kept] };
  },
  graft(item, player) {
    if (affixRoom(item) <= 0) {
      const isNormal = item.rarity === 0;
      return {
        reason: isNormal
          ? 'A Normal item holds 1 affix: a Crownstone makes it Rare'
          : 'That item has no room for another affix',
      };
    }
    const added = addAffix(item, player.cls);
    if (!added) return { reason: 'No affix left that it could take' };
    return { res: 'add', k: added, v: item.mods[added] };
  },
  hollow(item) {
    const before = { ...item.mods };
    const removed = removeAffix(item);
    if (!removed) return { reason: 'That item has no affix a Hollowstone can take' };
    return { res: 'remove', k: removed, v: before[removed] };
  },
  crown(item, player) {
    if (item.rarity >= UNIQUE || item.leg || item.set) return { reason: 'A Crownstone works on Normal and Rare items' };
    return { res: CROWN_RESULTS[raiseRarity(item, player.cls)] || 'unique' };
  },
};

const NEW_ROLLS = new Set(['reroll', 'seal', 'rare', 'unique']);

// The stone at `from` on the item at `to`. `key`: the affix a Sealstone keeps.
export function useStone(sim, player, { from, to, key }, places) {
  const stone = places.get(from);
  const item = places.get(to);
  const kind = stone.base;
  if (!STONES[kind]) return;
  if (!canStone(item)) {
    deny(sim, player, `A ${STONES[kind].name} works only on gear`);
    return;
  }
  const result = EFFECTS[kind](item, player, key);
  if (result.reason) {
    deny(sim, player, result.reason);
    return;
  }
  stone.qty--;
  if (stone.qty <= 0) places.set(from, null);
  if (to.c === 'eq') sim.recalc(player);
  player.dirty = true;
  sim.events.push({
    e: 'stone',
    id: player.id,
    kind,
    uid: item.uid,
    ...result,
    ...describeTiers(item, result),
    name: itemName(item),
    r: item.rarity,
    n: Object.keys(item.mods).length,
    left: Math.max(0, stone.qty),
  });
  sim.qEvent(player, 'craft');
}

// How good the new rolls are: `t` for one added, `ts` for all of them, best first.
function describeTiers(item, { res, k: affix }) {
  if (res === 'add') return { t: affixTier(item, affix) };
  if (!NEW_ROLLS.has(res)) return {};
  const rolled = randomAffixes(item).filter(other => other !== affix);
  return {
    ts: rolled
      .map(other => affixTier(item, other))
      .filter(Boolean)
      .sort(),
  };
}
