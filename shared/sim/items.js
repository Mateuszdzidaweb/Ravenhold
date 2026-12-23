// The bag, worn gear, vendors, the forge, salvage, crafting stones, potions and dropping loot.
// Part of the Sim (shared/sim.js, split): these methods are copied onto Sim.prototype, so `this` is the Sim and they
// call each other and the rest of it as before.
import {
  FAM_MANY,
  GEMS,
  MAX_SOCKETS,
  SOCKET_STACK,
  TRADE,
  devStock,
  gemFam,
  gemFits,
  gemId,
  gemLive,
  gemWhere,
  isGem,
  isSocketItem,
  tradeGems,
} from '../gems.js';
import { ACTIVE, M_RANK, P_RANK } from '../skills.js';
import { BOOK_STACK, bookChance, bookSkill, bookStock } from '../books.js';
import { baseZone } from '../dungeon.js';
import {
  POTION_TIERS,
  POTION_TIME,
  SLOTS,
  STASH_SIZE,
  STASH_TABS,
  STASH_TAB_COST,
  STONES,
  STONE_STACK,
  addAffix,
  affixRoom,
  affixTier,
  beltCap,
  buyPrice,
  canEquip,
  canForge,
  canReroll,
  canSalvage,
  isTwoHanded,
  canStash,
  canStone,
  forgeChance,
  forgeCost,
  forgeMats,
  genPotion,
  itemName,
  itemQuality,
  potionAmount,
  potionTier,
  raiseRarity,
  randomAffixes,
  removeAffix,
  rerollAffixes,
  rerollCost,
  rerollValues,
  salvageYield,
  sellPrice,
  upOf,
  isStack,
} from '../items.js';
import { walkable } from '../path.js';
import { canLock, isLocked, lockedMessage, setLocked } from '../item-lock.js';
import { STASH, VENDORS } from '../world.js';
import { INV_SIZE } from './character.js';
import { rnd } from './maths.js';

export class ItemsPart {
  // ------------------------------------------------------------ inventory / vendors
  invOp(player, item) {
    // places: the bag ({c:'inv', i}), what you wear ({c:'eq', i: slot}) and the stash ({c:'st', t: tab, i}), only at
    // the chest
    const ST = this.stashOf(player);
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const get = a => {
      if (a.c === 'inv') return player.inv[a.i];
      if (a.c === 'eq') return player.equip[a.i];
      return a.c === 'st' ? ST.tabs[a.t][a.i] : null;
    };
    const set = (a, v) => {
      if (a.c === 'inv') {
        player.inv[a.i] = v;
      } else if (a.c === 'st') ST.tabs[a.t][a.i] = v;
      else player.equip[a.i] = v;
    };
    const valid = a =>
      a &&
      ((a.c === 'inv' && Number.isInteger(a.i) && a.i >= 0 && a.i < INV_SIZE) ||
        (a.c === 'eq' && SLOTS.includes(a.i)) ||
        (a.c === 'st' &&
          ST &&
          Number.isInteger(a.t) &&
          a.t >= 0 &&
          a.t < ST.tabs.length &&
          Number.isInteger(a.i) &&
          a.i >= 0 &&
          a.i < STASH_SIZE));
    const fits = (item, a) =>
      !item ||
      a.c === 'inv' ||
      (a.c === 'st' && canStash(item)) ||
      (item.slot === a.i && canEquip(item, player.cls, player.level));
    const nearVendor = v => {
      const vendor = VENDORS.find(x => x.id === v);
      return vendor && player.zone === 'town' && Math.hypot(player.x - vendor.x, player.z - vendor.z) < 4.5
        ? vendor
        : null;
    };
    const nearStash = () => baseZone(player.zone) === STASH.zone; // anywhere in your house: it's yours alone
    const touched = (...a) => {
      if (a.some(x => x?.c === 'st')) this.stashChanged(player);
    };
    if (item.i !== undefined && !Number.isInteger(item.i)) return;
    if (
      [item.a, item.b].some(a => a?.c === 'st') ||
      item.op === 'deposit' ||
      item.op === 'withdraw' ||
      item.op === 'stashTab'
    ) {
      // anything in the stash: only at the chest
      if (!ST) return deny('You have no stash here');
      if (!nearStash()) return deny('Your stash is in your house, by the market square');
    }
    if (item.op === 'move') {
      if (!valid(item.a) || !valid(item.b)) return;
      const A = get(item.a);
      const B = get(item.b);
      if (!A) return;
      if ((A.slot === 'stone' || A.slot === 'socket' || A.slot === 'book') && B?.slot === A.slot && B.base === A.base) {
        // a stone or gem socket dropped on a stack of its kind: they merge
        let CAP;
        if (A.slot === 'stone') {
          CAP = STONE_STACK;
        } else if (A.slot === 'book') {
          CAP = BOOK_STACK;
        } else {
          CAP = SOCKET_STACK;
        }
        const n = Math.min(A.qty, CAP - B.qty);
        if (n <= 0) return;
        B.qty += n;
        A.qty -= n;
        if (A.qty <= 0) set(item.a, null);
        player.dirty = true;
        touched(item.a, item.b);
        return;
      }
      if (A.slot === 'stone' && B) {
        // a stone dropped on another kind (they swap) or an item (it works on it)
        if (B.slot !== 'stone') {
          this.useStone(player, item.a, A, item.b, B, item.key, () => set(item.a, null));
          touched(item.a, item.b);
          return;
        }
      }
      if ((item.a.c === 'st' || item.b.c === 'st') && (!fits(A, item.b) || !fits(B, item.a))) {
        return deny(
          [A, B].some(x => x?.slot === 'potion') ? 'Potions stay on your belt' : 'That cannot go in the stash',
        );
      }
      if (A.slot === 'stone' && item.b.c === 'eq') {
        this.events.push({ e: 'deny', id: player.id, msg: `Drop the ${A.name} on an item` });
        return;
      }
      if (!fits(A, item.b) || !fits(B, item.a)) {
        this.events.push({
          e: 'deny',
          id: player.id,
          msg: !canEquip(A, player.cls, player.level)
            ? A.lvl > player.level
              ? `Requires level ${A.lvl}`
              : 'Your class cannot use this'
            : 'Cannot place there',
        });
        return;
      }
      if (!this.makeRoomInHands(player, item, A, B)) return;
      if (B || get(item.a) === A) set(item.a, B);
      set(item.b, A);
      this.recalc(player);
      touched(item.a, item.b);
      if (item.b.c === 'eq' || item.a.c === 'eq') this.qEvent(player, 'equip');
      // something put away in the stash (quests)
      if (item.b.c === 'st' && item.a.c !== 'st') this.qEvent(player, 'stash');
    } else if (item.op === 'stone') {
      // a Sealstone, after choosing the affix to keep in the picker
      if (!valid(item.a) || !valid(item.b)) return;
      const A = get(item.a);
      const B = get(item.b);
      if (A?.slot !== 'stone' || !B) return;
      this.useStone(player, item.a, A, item.b, B, item.key, () => set(item.a, null));
      touched(item.a, item.b);
    } else if (item.op === 'deposit') {
      // right-click in the bag at the stash: into the open tab (stones onto their stacks first), else any tab with room
      const A = player.inv[item.i];
      if (!A || !Number.isInteger(item.i)) return;
      if (!canStash(A)) {
        return deny(A.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot go in the stash');
      }
      const t0 = Number.isInteger(item.tab) && item.tab >= 0 && item.tab < ST.tabs.length ? item.tab : 0;
      const order = [t0, ...ST.tabs.keys()].filter((t, index, a) => a.indexOf(t) === index);
      if (A.slot === 'stone') {
        for (const t of order) {
          for (const item of ST.tabs[t]) {
            if (A.qty > 0 && item?.slot === 'stone' && item.base === A.base && item.qty < STONE_STACK) {
              const n = Math.min(A.qty, STONE_STACK - item.qty);
              item.qty += n;
              A.qty -= n;
            }
          }
        }
      }
      if (A.qty === 0) {
        player.inv[item.i] = null;
        player.dirty = true;
        this.stashChanged(player);
        this.qEvent(player, 'stash');
        return;
      }
      for (const t of order) {
        const j = ST.tabs[t].indexOf(null);
        if (j >= 0) {
          ST.tabs[t][j] = A;
          player.inv[item.i] = null;
          player.dirty = true;
          this.stashChanged(player);
          this.qEvent(player, 'stash');
          return;
        }
      }
      player.dirty = true;
      this.stashChanged(player);
      deny('Your stash is full');
    } else if (item.op === 'withdraw') {
      // right-click in the stash: into the bag (stones onto their stacks first)
      // (`tab`, not `t`: that's the message's type)
      const a = { c: 'st', t: item.tab, i: item.i };
      if (!valid(a)) return;
      const A = get(a);
      if (!A) return;
      if (A.slot === 'stone') {
        const r = this.addToInv(player, A);
        if (r === true) {
          set(a, null);
        } else if (r === false) return deny('Inventory full');
      } else {
        const j = player.inv.indexOf(null);
        if (j < 0) return deny('Inventory full');
        player.inv[j] = A;
        set(a, null);
      }
      player.dirty = true;
      this.stashChanged(player);
    } else if (item.op === 'stashTab') {
      // buy the next tab
      const n = ST.tabs.length;
      if (n >= STASH_TABS) return deny('Your stash has every tab');
      const cost = STASH_TAB_COST[n];
      if (player.gold < cost) return deny(`A new stash tab costs ${cost} gold`);
      player.gold -= cost;
      ST.tabs.push(new Array(STASH_SIZE).fill(null));
      player.dirty = true;
      this.stashChanged(player);
      this.events.push({ e: 'stashtab', id: player.id, n: ST.tabs.length, cost });
    } else if (item.op === 'equip') {
      // right-click: send to its slot
      const A = player.inv[item.i];
      if (!A) return;
      if (A.slot === 'potion') return this.drink(player, A.base);
      if (A.slot === 'book') return this.readBook(player, bookSkill(A));
      if (A.slot === 'stone') {
        this.events.push({ e: 'deny', id: player.id, msg: `Drag the ${A.name} onto an item` });
        return;
      }
      this.invOp(player, { op: 'move', a: { c: 'inv', i: item.i }, b: { c: 'eq', i: A.slot } });
    } else if (item.op === 'unequip') {
      const A = SLOTS.includes(item.slot) && player.equip[item.slot];
      if (!A) return;
      const i = player.inv.indexOf(null);
      if (i < 0) return;
      player.inv[i] = A;
      player.equip[item.slot] = null;
      this.recalc(player);
    } else if (item.op === 'lock') {
      // the padlock (shared/item-lock.js); the uid makes sure it's the item the player saw
      if (!valid(item.a)) return;
      const A = get(item.a);
      if (!canLock(A, isStack) || A.uid !== item.uid) return;
      setLocked(A, !!item.on);
      touched(item.a);
      player.dirty = true;
    } else if (item.op === 'drop') {
      if (!valid(item.a)) return;
      const A = get(item.a);
      if (!A) return;
      if (isLocked(A)) return deny(lockedMessage('drop'));
      set(item.a, null);
      this.recalc(player);
      // yours alone (personal loot): trade to give it
      this.dropLoot(player.zone, player.x + rnd(-0.6, 0.6), player.z + rnd(-0.6, 0.6), { item: A, own: player.id });
    } else if (item.op === 'sell') {
      if (!nearVendor(item.v)) return;
      const A = player.inv[item.i];
      if (!A) return;
      // a confirmation left open
      if (item.uid !== undefined && A.uid !== item.uid) {
        return deny('Your bag changed. Choose the item again');
      }
      if (isLocked(A)) return deny(lockedMessage('sell'));
      if (A.slot === 'stone' || A.slot === 'socket') {
        this.events.push({
          e: 'deny',
          id: player.id,
          msg: `${A.slot === 'stone' ? 'Stones' : 'Gem sockets'} cannot be sold`,
        });
        return;
      }
      player.inv[item.i] = null;
      player.gold += sellPrice(A);
      player.dirty = true;
      this.events.push({ e: 'gold', id: player.id, amt: sellPrice(A), why: 'sold' });
      this.qEvent(player, 'sell');
    } else if (item.op === 'forge') {
      // Oswin's anvil: pay, roll; success +1, failure -1 (shared/items.js FORGE)
      const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(item.a)) return;
      const A = get(item.a);
      if (!canForge(A)) {
        return deny(A && upOf(A) >= 9 ? 'That item is fully forged' : 'That cannot be forged');
      }
      const cost = forgeCost(A);
      const need = forgeMats(A);
      const have = player.mats;
      if (player.gold < cost) return deny(`Forging costs ${cost} gold`);
      if (have.scrap < need.scrap) {
        return deny(`Forging needs ${need.scrap} Iron Scrap (you have ${have.scrap})`);
      }
      if (have.gstone < need.gstone) {
        return deny(`Forging needs ${need.gstone} Golden Stone${need.gstone > 1 ? 's' : ''} (you have ${have.gstone})`);
      }
      const before = upOf(A);
      const ok = Math.random() * 100 < forgeChance(A);
      player.gold -= cost;
      have.scrap -= need.scrap;
      have.gstone -= need.gstone;
      A.up = ok ? before + 1 : Math.max(0, before - 1);
      if (!A.up) delete A.up;
      if (item.a.c === 'eq') this.recalc(player);
      player.dirty = true;
      this.events.push({
        e: 'forge',
        id: player.id,
        ok,
        from: before,
        up: upOf(A),
        name: itemName(A),
        cost,
        uid: A.uid,
      });
      this.qEvent(player, 'forge');
    } else if (item.op === 'salvage' || item.op === 'salvageAll' || item.op === 'salvageList') {
      // Oswin breaks gear down into materials (shared/items.js salvageYield)
      const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to salvage');
      const idx =
        item.op === 'salvage'
          ? Number.isInteger(item.i) && item.i >= 0 && item.i < player.inv.length
            ? [item.i]
            : []
          : item.op === 'salvageList'
          ? salvagePicks(player, item.list) // the Salvage tab's chosen items
          : // "all": every Normal and Rare in the bag
            player.inv.map((item, index) => index).filter(i => canSalvage(player.inv[i]) && player.inv[i].rarity <= 1);
      const got = { scrap: 0, gstone: 0, n: 0 };
      for (const i of idx) {
        const item = player.inv[i];
        if (!canSalvage(item)) continue;
        const y = salvageYield(item);
        got.scrap += y.scrap;
        got.gstone += y.gstone + (Math.random() < y.chance ? 1 : 0);
        got.n++;
        player.inv[i] = null;
      }
      if (!got.n && item.op === 'salvage' && isLocked(player.inv[item.i])) {
        return deny(lockedMessage('salvage'));
      }
      if (!got.n) {
        return deny(
          item.op === 'salvage'
            ? 'That cannot be salvaged'
            : item.op === 'salvageList'
            ? 'Choose items to salvage'
            : 'No Normal or Rare items in your bag',
        );
      }
      player.mats.scrap += got.scrap;
      player.mats.gstone += got.gstone;
      player.dirty = true;
      this.events.push({ e: 'salvage', id: player.id, ...got });
      for (let k = 0; k < got.n; k++) {
        this.qEvent(player, 'salvage');
      }
    } else if (item.op === 'reroll') {
      // Oswin rolls every affix of an item again, within its range (shared/items.js rerollValues)
      const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(item.a)) return;
      const A = get(item.a);
      if (!A || !canReroll(A)) return deny('That item has nothing to reroll');
      const cost = rerollCost(A);
      if (player.gold < cost) return deny(`Rerolling costs ${cost} gold`);
      const from = itemQuality(A);
      player.gold -= cost;
      rerollValues(A);
      if (item.a.c === 'eq') this.recalc(player);
      player.dirty = true;
      this.events.push({ e: 'reroll', id: player.id, from, to: itemQuality(A), name: itemName(A), cost, uid: A.uid });
    } else if (item.op === 'buy') {
      const V = nearVendor(item.v);
      if (!V) return;
      // Mira's potions: [Small healing, Small mana, Medium healing, Medium mana, Large healing, Large mana], and past
      // them, on a dev server only, her test stock of gem sockets and skill gems (shared/gems.js devStock)
      if (V.kind === 'books') {
        // the scribe's test books (shared/books.js bookStock): dev servers only, DEV_PRICE each, any number
        const it = this.dev && bookStock()[item.i | 0];
        if (!it) return;
        const price = buyPrice(it);
        if (player.gold < price) {
          this.events.push({ e: 'deny', id: player.id, msg: 'Not enough gold' });
          return;
        }
        if (this.addToInv(player, it) !== true) {
          this.events.push({ e: 'deny', id: player.id, msg: 'Inventory full' });
          return;
        }
        player.gold -= price;
        player.dirty = true;
        return;
      }
      const POTS = POTION_TIERS.length * 2;
      const test = V.kind === 'potions' && item.i >= POTS;
      if (test && !this.dev) return;
      const tier = V.kind === 'potions' && !test ? (item.i >> 1) + 1 : 0;
      let it;
      if (test) {
        it = devStock()[item.i - POTS];
      } else if (V.kind === 'potions') {
        it = POTION_TIERS[tier - 1] && genPotion(item.i % 2 ? 'mp_potion' : 'hp_potion', 1, tier);
      } else {
        it = player.vendor[item.i];
      }
      if (!it) return;
      // the shop names the item it showed
      if (V.kind !== 'potions' && item.uid != null && it.uid !== item.uid) {
        this.events.push({ e: 'deny', id: player.id, msg: 'That item has just gone from the stock' });
        return;
      }
      if (tier && player.level < POTION_TIERS[tier - 1].lvl) {
        this.events.push({
          e: 'deny',
          id: player.id,
          msg: `${POTION_TIERS[tier - 1].size} bottles from level ${POTION_TIERS[tier - 1].lvl}`,
        });
        return;
      }
      const price = buyPrice(it);
      if (player.gold < price) {
        this.events.push({ e: 'deny', id: player.id, msg: 'Not enough gold' });
        return;
      }
      if (this.addToInv(player, it) !== true) {
        this.events.push({
          e: 'deny',
          id: player.id,
          msg:
            it.slot === 'potion'
              ? `Your belt holds ${beltCap(player.equip, it.base)} ${
                  it.base === 'hp_potion' ? 'healing' : 'mana'
                } potions`
              : 'Inventory full',
        });
        return;
      }
      // that's your size now
      if (tier) player.ptier[it.base] = Math.max(player.ptier[it.base] || 1, tier);
      player.gold -= price;
      if (V.kind !== 'potions') player.vendor.splice(item.i, 1);
      player.dirty = true;
      this.qEvent(player, 'buy');
    }
  }

  // a skill book read (shared/books.js): one book of that skill from the bag, and a chance to raise it a step (M1 up to
  // P)
  readBook(player, s) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const skill = ACTIVE[s];
    const r = player.skills[s] || 0;
    if (!skill) return;
    const index = player.inv.findIndex(item => item?.slot === 'book' && item.base === 'book_' + s);
    if (index < 0) return deny(`You have no book of ${skill.name}`);
    if (skill.cls !== player.cls) return deny('That book is for another class');
    if (!r) return deny(`You don't know ${skill.name}`);
    if (r >= P_RANK) return deny(`${skill.name} is perfect already`);
    if (r < M_RANK) return deny(`${skill.name} must reach M1 first (rank ${r} of 10)`);
    const item = player.inv[index];
    const ok = Math.random() * 100 < bookChance(r);
    if ((item.qty = (item.qty || 1) - 1) <= 0) player.inv[index] = null;
    if (ok) player.skills[s] = r + 1;
    player.dirty = true;
    this.events.push({
      e: 'book',
      id: player.id,
      s,
      ok: ok ? 1 : 0,
      r: player.skills[s],
      left: player.inv.reduce((a, x) => a + (x?.base === 'book_' + s ? x.qty : 0), 0),
    });
  }

  // a crafting stone used on an item (shared/items.js STONES): one stone from the stack when it does something (a
  // Crownstone that crumbles is used up too); nothing is used when it can't work on that item. `key`: the affix a
  // Sealstone keeps
  // clear: empties the stone's cell once the stack is used up
  useStone(
    player,
    from,
    A,
    to,
    item,
    key,
    clear = () => {
      if (from.c === 'inv') player.inv[from.i] = null;
    },
  ) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const kind = A.base;
    const stone = STONES[kind];
    if (!stone) return;
    if (!canStone(item)) return deny(`A ${stone.name} works only on gear`);
    const event = { e: 'stone', id: player.id, kind, uid: item.uid };
    if (kind === 'wyrd') {
      rerollAffixes(item, player.cls);
      event.res = 'reroll';
    } else if (kind === 'seal') {
      if (!randomAffixes(item).includes(key)) return deny('Choose the affix to keep');
      rerollAffixes(item, player.cls, key);
      event.res = 'seal';
      event.k = key;
      event.v = item.mods[key];
    } else if (kind === 'graft') {
      if (affixRoom(item) <= 0) {
        return deny(
          item.rarity === 0
            ? 'A Normal item holds 1 affix: a Crownstone makes it Rare'
            : 'That item has no room for another affix',
        );
      }
      const k = addAffix(item, player.cls);
      if (!k) return deny('No affix left that it could take');
      event.res = 'add';
      event.k = k;
      event.v = item.mods[k];
    } else if (kind === 'hollow') {
      const v0 = { ...item.mods };
      const k = removeAffix(item);
      if (!k) return deny('That item has no affix a Hollowstone can take');
      event.res = 'remove';
      event.k = k;
      event.v = v0[k];
    } else if (kind === 'crown') {
      if (item.rarity >= 2 || item.leg || item.set) {
        return deny('A Crownstone works on Normal and Rare items');
      }
      const r = raiseRarity(item, player.cls);
      if (r === 0) {
        event.res = 'crumble';
      } else if (r === 1) {
        event.res = 'rare';
      } else {
        event.res = 'unique';
      }
    }
    A.qty--;
    if (A.qty <= 0) clear();
    if (to.c === 'eq') this.recalc(player);
    player.dirty = true;
    if (event.k && event.res === 'add') event.t = affixTier(item, event.k);
    // the new rolls' tiers, best first
    if (event.res === 'reroll' || event.res === 'seal' || event.res === 'rare' || event.res === 'unique') {
      event.ts = randomAffixes(item)
        .filter(k => k !== event.k)
        .map(k => affixTier(item, k))
        .filter(Boolean)
        .sort();
    }
    this.events.push({
      ...event,
      name: itemName(item),
      r: item.rarity,
      n: Object.keys(item.mods).length,
      left: Math.max(0, A.qty),
    });
    this.qEvent(player, 'craft');
  }

  // ---- gem sockets and skill gems (shared/gems.js): m.s the skill; 'socket' uses the Gem Socket item at bag cell m.i
  // on it
  // (I opens the first socket, II the second); 'set' puts the gem at bag cell m.i into open socket m.k; 'unset' takes
  // it out
  gemOp(player, m) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    const s = m.s;
    const skill = ACTIVE[s];
    if (m.op === 'trade') {
      // the gem trader (shared/gems.js tradeGems; shared/world.js VENDORS kind 'gems'): TRADE.n gems from the bag, in
      // distinct cells, for one new gem; the three are gone for good
      const vendor = VENDORS.find(x => x.id === m.v);
      if (
        !vendor ||
        vendor.kind !== 'gems' ||
        player.zone !== 'town' ||
        Math.hypot(player.x - vendor.x, player.z - vendor.z) >= 4.5
      ) {
        return;
      }
      const idx = Array.isArray(m.i) ? m.i.map(Number) : [];
      if (
        idx.length !== TRADE.n ||
        new Set(idx).size !== TRADE.n ||
        idx.some(i => !Number.isInteger(i) || i < 0 || i >= player.inv.length) ||
        !idx.every(i => isGem(player.inv[i]))
      ) {
        return deny(`Choose three gems`);
      }
      // (three cells just freed: it fits)
      const gems = idx.map(i => player.inv[i]);
      const item = tradeGems(gems, player.cls);
      for (const i of idx) {
        player.inv[i] = null;
      }
      this.addToInv(player, item);
      player.dirty = true;
      this.events.push({
        e: 'trade',
        id: player.id,
        v: vendor.id,
        from: gems.map(g => ({ base: g.base, g: g.g, name: g.name })),
        to: { base: item.base, g: item.g, name: item.name, uid: item.uid },
      });
      return;
    }
    if (!skill || !player.skills?.[s]) return deny('Learn the skill first');
    player.sockets ||= {};
    player.gems ||= {};
    const slots = (player.gems[s] ||= [null, null]);
    const n = player.sockets[s] | 0;
    const i = Number.isInteger(m.i) ? m.i : -1;
    const k = Number.isInteger(m.k) ? m.k : -1;
    if (m.op === 'socket') {
      const item = player.inv[i];
      if (!isSocketItem(item)) return;
      const want = item.base === 'socket1' ? 1 : 2;
      if (n >= MAX_SOCKETS) return deny(`${skill.name} has both its sockets`);
      if (want !== n + 1) {
        return deny(
          want === 1
            ? `${skill.name} has its first socket: the second needs a Gem Socket II`
            : `${skill.name} needs a Gem Socket I first`,
        );
      }
      player.sockets[s] = n + 1;
      item.qty--;
      if (item.qty <= 0) player.inv[i] = null;
      this.events.push({ e: 'gem', id: player.id, op: 'socket', s, n: n + 1 });
    } else if (m.op === 'set') {
      const item = player.inv[i];
      if (!isGem(item)) return;
      if (k < 0 || k >= n) {
        return deny(n ? 'That socket is not open' : `${skill.name} has no socket yet: use a Gem Socket I on it`);
      }
      if (slots[k]) return deny('That socket holds a gem: take it out first');
      if (slots.some(slot => slot && slot.base === item.base)) {
        return deny(`${skill.name} already holds a ${item.name}`);
      }
      // (GEM_FAMS_LIVE: only some families are in play)
      if (!gemLive(gemId(item))) return deny(`${item.name}s are set aside for now`);
      // (a transform gem: only on the kinds of skill it works on; a signature gem: one skill)
      if (!gemFits(gemId(item), skill.kind, skill.el, s)) {
        return deny(
          GEMS[gemId(item)]?.skills || GEMS[gemId(item)]?.el
            ? `A ${item.name} fits ${gemWhere(gemId(item))}`
            : `A ${item.name} does nothing on ${skill.name}`,
        );
      }
      // (strike and arrow gems stack freely)
      const fam = gemFam(item);
      const held = fam && !FAM_MANY.has(fam) && slots.find(slot => slot && gemFam(slot) === fam);
      if (held) {
        return deny(
          `${skill.name} already holds ${
            fam === 'el' ? 'an element' : fam === 'sig' ? 'a signature' : 'a ' + fam
          } gem, the ${held.name}: take it out first`,
        );
      }
      // (one shot shape a skill: Pierce, or the set-aside Rain and Salvo)
      const shp = GEMS[gemId(item)].mods(1).shape && slots.find(slot => slot && GEMS[gemId(slot)].mods(1).shape);
      if (shp) {
        return deny(`${skill.name} already holds a gem that changes how it shoots, the ${shp.name}: take it out first`);
      }
      slots[k] = item;
      player.inv[i] = null;
      this.events.push({ e: 'gem', id: player.id, op: 'set', s, name: item.name, g: item.g });
    } else if (m.op === 'unset') {
      const slot = slots[k];
      if (!slot) return;
      const j = player.inv.indexOf(null);
      if (j < 0) return deny('Inventory full');
      player.inv[j] = slot;
      slots[k] = null;
      if (!slots.some(Boolean)) delete player.gems[s];
      this.events.push({ e: 'gem', id: player.id, op: 'unset', s, name: slot.name });
    } else {
      return;
    }
    this.recalc(player);
    player.dirty = true;
    this.qEvent(player, 'gem');
  }

  // a skill's gems back to the bag (the ground at your feet when it's full): when the tree is reset
  unsocketAll(player, s) {
    for (const item of player.gems?.[s] || []) {
      if (item && !this.addToInv(player, item)) {
        this.dropLoot(player.zone, player.x + rnd(-0.6, 0.6), player.z + rnd(-0.6, 0.6), {
          item: item,
          own: player.id,
        });
      }
    }
    if (player.gems) delete player.gems[s];
  }

  // A two-handed weapon and a shield can't be worn together: the one worn goes to the bag as the other is put on. It
  // takes the place in the bag that the new one leaves, else a free one. False when there is none. (`move`: from place
  // `a`, holding itemA, to place `b`, holding itemB.)
  makeRoomInHands(player, move, itemA, itemB) {
    const isPuttingOn = move.b.c === 'eq';
    const putOn = isPuttingOn ? itemA : itemB;
    const slot = isPuttingOn ? move.b.i : move.a.i;
    if (!putOn || (!isPuttingOn && move.a.c !== 'eq')) return true;

    let otherSlot = null;
    if (slot === 'weapon' && isTwoHanded(putOn)) otherSlot = 'offhand';
    if (slot === 'offhand' && isTwoHanded(player.equip.weapon)) otherSlot = 'weapon';
    const other = otherSlot && player.equip[otherSlot];
    if (!other) return true;

    const leavesPlaceInBag = isPuttingOn && move.a.c === 'inv' && !itemB;
    if (leavesPlaceInBag) player.inv[move.a.i] = null;
    if (!this.addToInv(player, other)) {
      const what = otherSlot === 'offhand' ? 'shield' : 'two-handed weapon';
      this.events.push({ e: 'deny', id: player.id, msg: `No room in the bag for your ${what}` });
      return false;
    }
    player.equip[otherSlot] = null;
    return true;
  }

  drink(player, base) {
    if (player.potCd > 0 || player.hp <= 0) return;
    // the biggest bottle first
    let i = -1;
    player.inv.forEach((x, index) => {
      if (x && x.base === base && (i < 0 || potionTier(x) > potionTier(player.inv[i]))) i = index;
    });
    if (i < 0) {
      this.events.push({
        e: 'deny',
        id: player.id,
        msg: base === 'hp_potion' ? 'No healing potions' : 'No mana potions',
      });
      return;
    }
    // Thrifty (passive tree): sometimes not used up
    const item = player.inv[i];
    const keep = player.S.potionKeep > 0 && Math.random() * 100 < player.S.potionKeep;
    if (keep) {
      this.events.push({ e: 'potkeep', id: player.id });
    } else {
      item.qty--;
      if (item.qty <= 0) player.inv[i] = null;
    }
    player.potCd = 0.8;
    player.dirty = true;
    this.qEvent(player, 'potion');
    // it restores over POTION_TIME seconds (the light part of the bar on screen); another drunk meanwhile adds to it
    const life = base === 'hp_potion' || player.S.bloodMagic; // (Blood Magic, the passive tree: mana potions heal life)
    const H = life ? (player.hotHp ||= { left: 0, rate: 0 }) : (player.hotMp ||= { left: 0, rate: 0 });
    const amt = potionAmount(item, life ? player.maxHp : player.maxMp);
    const remedy = player.S.leg?.remedy; // The Bitter Remedy: 40% faster, and Chill shaken off and kept off for 4 s
    H.left += amt;
    H.rate = Math.max(H.rate, H.left / (POTION_TIME / (remedy ? 1.4 : 1)));
    if (remedy) {
      if (player.fx?.chill) {
        player.fx.chill = null;
        this.events.push({ e: 'fx', id: player.id, k: 'unchill' });
      }
      player.chillProof = this.time + 4;
    }
    this.events.push({ e: base === 'hp_potion' ? 'heal' : 'mana', id: player.id, amt });
  }

  dropLoot(zone, x, z, d) {
    const grid = this.grids[zone];
    if (!walkable(grid, x, z)) {
      x += rnd(-0.5, 0.5);
      z += rnd(-0.5, 0.5);
    }
    const id = 'l' + this.nextId++;
    const l = { id, zone, x, z, ...d, t: d.rune ? 1e9 : 180 };
    this.loot.set(id, l);
    this.events.push({
      e: 'drop',
      id,
      x,
      z,
      r: d.item ? d.item.rarity : d.rune ? 3 : -1,
      ...(d.own && { o: d.own }),
      ...(d.item && d.item.slot !== 'potion' && d.item.slot !== 'stone' ? { g: 1 } : {}),
    }); // g: gear (the client's loot filter)
    return l;
  }
}

// the Salvage tab's chosen items: [[bag index, item uid], ...]. An item is taken only if it's still in that cell (the
// bag may have changed since the player chose), at most once, and only bag items (worn gear is never in the bag list)
function salvagePicks(player, list) {
  if (!Array.isArray(list)) return [];
  const out = new Set();
  for (const e of list.slice(0, player.inv.length)) {
    if (!Array.isArray(e)) continue;
    const [i, uid] = e;
    if (
      Number.isInteger(i) &&
      i >= 0 &&
      i < player.inv.length &&
      typeof uid === 'string' &&
      player.inv[i]?.uid === uid
    ) {
      out.add(i);
    }
  }
  return [...out];
}
