// The bag, worn gear, vendors, the forge, salvage, crafting stones, potions and dropping loot.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { FAM_MANY, GEMS, MAX_SOCKETS, SOCKET_STACK, TRADE, devStock, gemFam, gemFits, gemId, gemLive, gemWhere, isGem, isSocketItem, tradeGems } from '../gems.js';
import { ACTIVE, M_RANK, P_RANK } from '../skills.js';
import { BOOK_STACK, bookChance, bookSkill, bookStock } from '../books.js';
import { baseZone } from '../dungeon.js';
import { POTION_TIERS, POTION_TIME, SLOTS, STASH_SIZE, STASH_TABS, STASH_TAB_COST, STONES, STONE_STACK, addAffix, affixRoom, affixTier, beltCap, buyPrice, canEquip, canForge, canReroll, canSalvage, canStash, canStone, forgeChance, forgeCost, forgeMats, genPotion, itemName, itemQuality, potionAmount, potionTier, raiseRarity, randomAffixes, removeAffix, rerollAffixes, rerollCost, rerollValues, salvageYield, sellPrice, upOf, isStack } from '../items.js';
import { walkable } from '../path.js';
import { canLock, isLocked, lockedMessage, setLocked } from '../item-lock.js';
import { STASH, VENDORS } from '../world.js';
import { INV_SIZE, rnd } from './common.js';

export class ItemsPart {
  // ------------------------------------------------------------ inventory / vendors
  invOp(p, m) {
    // places: the bag ({c:'inv', i}), what you wear ({c:'eq', i: slot}) and the stash ({c:'st', t: tab, i}), only at the chest
    const ST = this.stashOf(p), deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
    const get = a => a.c === 'inv' ? p.inv[a.i] : a.c === 'eq' ? p.equip[a.i] : a.c === 'st' ? ST.tabs[a.t][a.i] : null;
    const set = (a, v) => { if (a.c === 'inv') p.inv[a.i] = v; else if (a.c === 'st') ST.tabs[a.t][a.i] = v; else p.equip[a.i] = v; };
    const valid = a => a && ((a.c === 'inv' && a.i >= 0 && a.i < INV_SIZE) || (a.c === 'eq' && SLOTS.includes(a.i)) || (a.c === 'st' && ST && Number.isInteger(a.t) && a.t >= 0 && a.t < ST.tabs.length && Number.isInteger(a.i) && a.i >= 0 && a.i < STASH_SIZE));
    const fits = (it, a) => !it || a.c === 'inv' || (a.c === 'st' && canStash(it)) || (it.slot === a.i && canEquip(it, p.cls, p.level));
    const nearVendor = v => { const V = VENDORS.find(x => x.id === v); return V && p.zone === 'town' && Math.hypot(p.x - V.x, p.z - V.z) < 4.5 ? V : null; };
    const nearStash = () => baseZone(p.zone) === STASH.zone;   // anywhere in your house: it's yours alone
    const touched = (...a) => { if (a.some(x => x?.c === 'st')) this.stashChanged(p); };
    if ([m.a, m.b].some(a => a?.c === 'st') || m.op === 'deposit' || m.op === 'withdraw' || m.op === 'stashTab') {   // anything in the stash: only at the chest
      if (!ST) return deny('You have no stash here');
      if (!nearStash()) return deny('Your stash is in your house, by the market square');
    }
    if (m.op === 'move') {
      if (!valid(m.a) || !valid(m.b)) return;
      const A = get(m.a), B = get(m.b); if (!A) return;
      if ((A.slot === 'stone' || A.slot === 'socket' || A.slot === 'book') && B?.slot === A.slot && B.base === A.base) {   // a stone or gem socket dropped on a stack of its kind: they merge
        const CAP = A.slot === 'stone' ? STONE_STACK : A.slot === 'book' ? BOOK_STACK : SOCKET_STACK, n = Math.min(A.qty, CAP - B.qty); if (n <= 0) return; B.qty += n; A.qty -= n; if (A.qty <= 0) set(m.a, null); p.dirty = true; touched(m.a, m.b); return; }
      if (A.slot === 'stone' && B) {   // a stone dropped on another kind (they swap) or an item (it works on it)
        if (B.slot !== 'stone') { this.useStone(p, m.a, A, m.b, B, m.key, () => set(m.a, null)); touched(m.a, m.b); return; }
      }
      if ((m.a.c === 'st' || m.b.c === 'st') && (!fits(A, m.b) || !fits(B, m.a))) return deny([A, B].some(x => x?.slot === 'potion') ? 'Potions stay on your belt' : 'That cannot go in the stash');
      if (A.slot === 'stone' && m.b.c === 'eq') { this.events.push({ e: 'deny', id: p.id, msg: `Drop the ${A.name} on an item` }); return; }
      if (!fits(A, m.b) || !fits(B, m.a)) { this.events.push({ e: 'deny', id: p.id, msg: !canEquip(A, p.cls, p.level) ? (A.lvl > p.level ? `Requires level ${A.lvl}` : 'Your class cannot use this') : 'Cannot place there' }); return; }
      // two-handed weapons and shields exclude each other
      if (m.b.c === 'eq' && m.b.i === 'weapon' && (A.base === 'sword2' || A.base === 'hammer' || A.base === 'bow' || A.base === 'crossbow') && p.equip.offhand) {
        if (!this.addToInv(p, p.equip.offhand)) return; p.equip.offhand = null;
      }
      // a shield onto a two-handed weapon (28 Nov 2026): the weapon goes to the bag, so a warrior can switch between a sword and
      // shield and a two-hander either way round; only a full bag refuses (an archer's bow has no one-handed kin: refused as before)
      if (m.b.c === 'eq' && m.b.i === 'offhand' && p.equip.weapon && ['sword2', 'hammer', 'bow', 'crossbow'].includes(p.equip.weapon.base)) {
        if (p.equip.weapon.base === 'bow' || p.equip.weapon.base === 'crossbow') { this.events.push({ e: 'deny', id: p.id, msg: 'Needs a one-handed weapon' }); return; }
        if (!this.addToInv(p, p.equip.weapon)) { this.events.push({ e: 'deny', id: p.id, msg: 'No room in the bag for your two-handed weapon' }); return; } p.equip.weapon = null;
      }
      set(m.a, B); set(m.b, A); this.recalc(p); touched(m.a, m.b);
      if (m.b.c === 'eq' || m.a.c === 'eq') this.qEvent(p, 'equip');
      if (m.b.c === 'st' && m.a.c !== 'st') this.qEvent(p, 'stash');   // something put away in the stash (quests)
    } else if (m.op === 'stone') {   // a Sealstone, after choosing the affix to keep in the picker
      if (!valid(m.a) || !valid(m.b)) return; const A = get(m.a), B = get(m.b); if (A?.slot !== 'stone' || !B) return;
      this.useStone(p, m.a, A, m.b, B, m.key, () => set(m.a, null)); touched(m.a, m.b);
    } else if (m.op === 'deposit') {   // right-click in the bag at the stash: into the open tab (stones onto their stacks first), else any tab with room
      const A = p.inv[m.i]; if (!A || !Number.isInteger(m.i)) return; if (!canStash(A)) return deny(A.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot go in the stash');
      const t0 = Number.isInteger(m.tab) && m.tab >= 0 && m.tab < ST.tabs.length ? m.tab : 0, order = [t0, ...ST.tabs.keys()].filter((t, k, a) => a.indexOf(t) === k);
      if (A.slot === 'stone') for (const t of order) for (const B of ST.tabs[t]) if (A.qty > 0 && B?.slot === 'stone' && B.base === A.base && B.qty < STONE_STACK) { const n = Math.min(A.qty, STONE_STACK - B.qty); B.qty += n; A.qty -= n; }
      if (A.qty === 0) { p.inv[m.i] = null; p.dirty = true; this.stashChanged(p); this.qEvent(p, 'stash'); return; }
      for (const t of order) { const j = ST.tabs[t].indexOf(null); if (j >= 0) { ST.tabs[t][j] = A; p.inv[m.i] = null; p.dirty = true; this.stashChanged(p); this.qEvent(p, 'stash'); return; } }
      p.dirty = true; this.stashChanged(p); deny('Your stash is full');
    } else if (m.op === 'withdraw') {   // right-click in the stash: into the bag (stones onto their stacks first)
      const a = { c: 'st', t: m.tab, i: m.i }; if (!valid(a)) return; const A = get(a); if (!A) return;   // (`tab`, not `t`: that's the message's type)
      if (A.slot === 'stone') { const r = this.addToInv(p, A); if (r === true) set(a, null); else if (r === false) return deny('Inventory full'); }
      else { const j = p.inv.indexOf(null); if (j < 0) return deny('Inventory full'); p.inv[j] = A; set(a, null); }
      p.dirty = true; this.stashChanged(p);
    } else if (m.op === 'stashTab') {   // buy the next tab
      const n = ST.tabs.length; if (n >= STASH_TABS) return deny('Your stash has every tab');
      const cost = STASH_TAB_COST[n]; if (p.gold < cost) return deny(`A new stash tab costs ${cost} gold`);
      p.gold -= cost; ST.tabs.push(new Array(STASH_SIZE).fill(null)); p.dirty = true; this.stashChanged(p);
      this.events.push({ e: 'stashtab', id: p.id, n: ST.tabs.length, cost });
    } else if (m.op === 'equip') { // right-click: send to its slot
      const A = p.inv[m.i]; if (!A) return;
      if (A.slot === 'potion') return this.drink(p, A.base);
      if (A.slot === 'book') return this.readBook(p, bookSkill(A));
      if (A.slot === 'stone') { this.events.push({ e: 'deny', id: p.id, msg: `Drag the ${A.name} onto an item` }); return; }
      this.invOp(p, { op: 'move', a: { c: 'inv', i: m.i }, b: { c: 'eq', i: A.slot } });
    } else if (m.op === 'unequip') {
      const A = p.equip[m.slot]; if (!A) return; const i = p.inv.indexOf(null); if (i < 0) return;
      p.inv[i] = A; p.equip[m.slot] = null; this.recalc(p);
    } else if (m.op === 'lock') {   // the padlock (shared/item-lock.js); the uid makes sure it's the item the player saw
      if (!valid(m.a)) return;
      const A = get(m.a);
      if (!canLock(A, isStack) || A.uid !== m.uid) return;
      setLocked(A, !!m.on);
      touched(m.a);
      p.dirty = true;
    } else if (m.op === 'drop') {
      if (!valid(m.a)) return; const A = get(m.a); if (!A) return;
      if (isLocked(A)) return deny(lockedMessage('drop'));
      set(m.a, null); this.recalc(p);
      this.dropLoot(p.zone, p.x + rnd(-0.6, 0.6), p.z + rnd(-0.6, 0.6), { item: A, own: p.id });   // yours alone (personal loot): trade to give it
    } else if (m.op === 'sell') {
      if (!nearVendor(m.v)) return; const A = p.inv[m.i]; if (!A) return;
      if (m.uid !== undefined && A.uid !== m.uid) return deny('Your bag changed. Choose the item again');   // a confirmation left open
      if (isLocked(A)) return deny(lockedMessage('sell'));
      if (A.slot === 'stone' || A.slot === 'socket') { this.events.push({ e: 'deny', id: p.id, msg: `${A.slot === 'stone' ? 'Stones' : 'Gem sockets'} cannot be sold` }); return; }
      p.inv[m.i] = null; p.gold += sellPrice(A); p.dirty = true; this.events.push({ e: 'gold', id: p.id, amt: sellPrice(A), why: 'sold' }); this.qEvent(p, 'sell');
    } else if (m.op === 'forge') {   // Oswin's anvil: pay, roll; success +1, failure -1 (shared/items.js FORGE)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(m.a)) return; const A = get(m.a); if (!canForge(A)) return deny(A && upOf(A) >= 9 ? 'That item is fully forged' : 'That cannot be forged');
      const cost = forgeCost(A), need = forgeMats(A), have = p.mats; if (p.gold < cost) return deny(`Forging costs ${cost} gold`);
      if (have.scrap < need.scrap) return deny(`Forging needs ${need.scrap} Iron Scrap (you have ${have.scrap})`);
      if (have.gstone < need.gstone) return deny(`Forging needs ${need.gstone} Golden Stone${need.gstone > 1 ? 's' : ''} (you have ${have.gstone})`);
      const before = upOf(A), ok = Math.random() * 100 < forgeChance(A); p.gold -= cost; have.scrap -= need.scrap; have.gstone -= need.gstone;
      A.up = ok ? before + 1 : Math.max(0, before - 1); if (!A.up) delete A.up;
      if (m.a.c === 'eq') this.recalc(p); p.dirty = true;
      this.events.push({ e: 'forge', id: p.id, ok, from: before, up: upOf(A), name: itemName(A), cost, uid: A.uid }); this.qEvent(p, 'forge');
    } else if (m.op === 'salvage' || m.op === 'salvageAll' || m.op === 'salvageList') {   // Oswin breaks gear down into materials (shared/items.js salvageYield)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to salvage');
      const idx = m.op === 'salvage' ? (Number.isInteger(m.i) && m.i >= 0 && m.i < p.inv.length ? [m.i] : [])
        : m.op === 'salvageList' ? salvagePicks(p, m.list)   // the Salvage tab's chosen items (17 Nov 2026)
        : p.inv.map((it, i) => i).filter(i => canSalvage(p.inv[i]) && p.inv[i].rarity <= 1);   // "all": every Normal and Rare in the bag
      const got = { scrap: 0, gstone: 0, n: 0 };
      for (const i of idx) { const it = p.inv[i]; if (!canSalvage(it)) continue; const y = salvageYield(it);
        got.scrap += y.scrap; got.gstone += y.gstone + (Math.random() < y.chance ? 1 : 0); got.n++; p.inv[i] = null; }
      if (!got.n && m.op === 'salvage' && isLocked(p.inv[m.i])) return deny(lockedMessage('salvage'));
      if (!got.n) return deny(m.op === 'salvage' ? 'That cannot be salvaged' : m.op === 'salvageList' ? 'Choose items to salvage' : 'No Normal or Rare items in your bag');
      p.mats.scrap += got.scrap; p.mats.gstone += got.gstone; p.dirty = true;
      this.events.push({ e: 'salvage', id: p.id, ...got }); for (let k = 0; k < got.n; k++) this.qEvent(p, 'salvage');
    } else if (m.op === 'reroll') {   // Oswin rolls every affix of an item again, within its range (shared/items.js rerollValues)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(m.a)) return; const A = get(m.a); if (!A || !canReroll(A)) return deny('That item has nothing to reroll');
      const cost = rerollCost(A); if (p.gold < cost) return deny(`Rerolling costs ${cost} gold`);
      const from = itemQuality(A); p.gold -= cost; rerollValues(A);
      if (m.a.c === 'eq') this.recalc(p); p.dirty = true;
      this.events.push({ e: 'reroll', id: p.id, from, to: itemQuality(A), name: itemName(A), cost, uid: A.uid });
    } else if (m.op === 'buy') {
      const V = nearVendor(m.v); if (!V) return;
      // Mira's potions: [Small healing, Small mana, Medium healing, Medium mana, Large healing, Large mana], and past them,
      // on a dev server only, her test stock of gem sockets and skill gems (shared/gems.js devStock; 21 Nov 2026)
      if (V.kind === 'books') {   // the scribe's test books (shared/books.js bookStock): dev servers only, DEV_PRICE each, any number
        const it = this.dev && bookStock()[m.i | 0]; if (!it) return; const price = buyPrice(it);
        if (p.gold < price) { this.events.push({ e: 'deny', id: p.id, msg: 'Not enough gold' }); return; }
        if (this.addToInv(p, it) !== true) { this.events.push({ e: 'deny', id: p.id, msg: 'Inventory full' }); return; }
        p.gold -= price; p.dirty = true; return;
      }
      const POTS = POTION_TIERS.length * 2, test = V.kind === 'potions' && m.i >= POTS; if (test && !this.dev) return;
      const tier = V.kind === 'potions' && !test ? (m.i >> 1) + 1 : 0, it = test ? devStock()[m.i - POTS] : V.kind === 'potions' ? POTION_TIERS[tier - 1] && genPotion(m.i % 2 ? 'mp_potion' : 'hp_potion', 1, tier) : p.vendor[m.i]; if (!it) return;
      if (V.kind !== 'potions' && m.uid != null && it.uid !== m.uid) { this.events.push({ e: 'deny', id: p.id, msg: 'That item has just gone from the stock' }); return; }   // the shop names the item it showed (17 Nov 2026)
      if (tier && p.level < POTION_TIERS[tier - 1].lvl) { this.events.push({ e: 'deny', id: p.id, msg: `${POTION_TIERS[tier - 1].size} bottles from level ${POTION_TIERS[tier - 1].lvl}` }); return; }
      const price = buyPrice(it); if (p.gold < price) { this.events.push({ e: 'deny', id: p.id, msg: 'Not enough gold' }); return; }
      if (this.addToInv(p, it) !== true) { this.events.push({ e: 'deny', id: p.id, msg: it.slot === 'potion' ? `Your belt holds ${beltCap(p.equip, it.base)} ${it.base === 'hp_potion' ? 'healing' : 'mana'} potions` : 'Inventory full' }); return; }
      if (tier) p.ptier[it.base] = Math.max(p.ptier[it.base] || 1, tier);   // that's your size now
      p.gold -= price; if (V.kind !== 'potions') p.vendor.splice(m.i, 1); p.dirty = true; this.qEvent(p, 'buy');
    }
  }
  // a skill book read (shared/books.js): one book of that skill from the bag, and a chance to raise it a step (M1 up to P)
  readBook(p, s) {
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), A = ACTIVE[s], r = p.skills[s] || 0; if (!A) return;
    const i = p.inv.findIndex(it => it?.slot === 'book' && it.base === 'book_' + s); if (i < 0) return deny(`You have no book of ${A.name}`);
    if (A.cls !== p.cls) return deny('That book is for another class');
    if (!r) return deny(`You don't know ${A.name}`);
    if (r >= P_RANK) return deny(`${A.name} is perfect already`);
    if (r < M_RANK) return deny(`${A.name} must reach M1 first (rank ${r} of 10)`);
    const it = p.inv[i], ok = Math.random() * 100 < bookChance(r); if ((it.qty = (it.qty || 1) - 1) <= 0) p.inv[i] = null;
    if (ok) p.skills[s] = r + 1; p.dirty = true;
    this.events.push({ e: 'book', id: p.id, s, ok: ok ? 1 : 0, r: p.skills[s], left: p.inv.reduce((a, x) => a + (x?.base === 'book_' + s ? x.qty : 0), 0) });
  }
  // a crafting stone used on an item (shared/items.js STONES): one stone from the stack when it does something (a Crownstone
  // that crumbles is used up too); nothing is used when it can't work on that item. `key`: the affix a Sealstone keeps
  useStone(p, from, A, to, B, key, clear = () => { if (from.c === 'inv') p.inv[from.i] = null; }) {   // clear: empties the stone's cell once the stack is used up
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), kind = A.base, S = STONES[kind];
    if (!S) return; if (!canStone(B)) return deny(`A ${S.name} works only on gear`);
    const ev = { e: 'stone', id: p.id, kind, uid: B.uid };
    if (kind === 'wyrd') { rerollAffixes(B, p.cls); ev.res = 'reroll'; }
    else if (kind === 'seal') { if (!randomAffixes(B).includes(key)) return deny('Choose the affix to keep'); rerollAffixes(B, p.cls, key); ev.res = 'seal'; ev.k = key; ev.v = B.mods[key]; }
    else if (kind === 'graft') { if (affixRoom(B) <= 0) return deny(B.rarity === 0 ? 'A Normal item holds 1 affix: a Crownstone makes it Rare' : 'That item has no room for another affix'); const k = addAffix(B, p.cls); if (!k) return deny('No affix left that it could take'); ev.res = 'add'; ev.k = k; ev.v = B.mods[k]; }
    else if (kind === 'hollow') { const v0 = { ...B.mods }, k = removeAffix(B); if (!k) return deny('That item has no affix a Hollowstone can take'); ev.res = 'remove'; ev.k = k; ev.v = v0[k]; }
    else if (kind === 'crown') { if (B.rarity >= 2 || B.leg || B.set) return deny('A Crownstone works on Normal and Rare items'); const r = raiseRarity(B, p.cls); ev.res = r === 0 ? 'crumble' : r === 1 ? 'rare' : 'unique'; }
    A.qty--; if (A.qty <= 0) clear();
    if (to.c === 'eq') this.recalc(p); p.dirty = true;
    if (ev.k && ev.res === 'add') ev.t = affixTier(B, ev.k);
    if (ev.res === 'reroll' || ev.res === 'seal' || ev.res === 'rare' || ev.res === 'unique') ev.ts = randomAffixes(B).filter(k => k !== ev.k).map(k => affixTier(B, k)).filter(Boolean).sort();   // the new rolls' tiers, best first
    this.events.push({ ...ev, name: itemName(B), r: B.rarity, n: Object.keys(B.mods).length, left: Math.max(0, A.qty) }); this.qEvent(p, 'craft');
  }
  // ---- gem sockets and skill gems (shared/gems.js): m.s the skill; 'socket' uses the Gem Socket item at bag cell m.i on it
  // (I opens the first socket, II the second); 'set' puts the gem at bag cell m.i into open socket m.k; 'unset' takes it out
  gemOp(p, m) {
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), s = m.s, A = ACTIVE[s];
    if (m.op === 'trade') {   // the gem trader (shared/gems.js tradeGems; shared/world.js VENDORS kind 'gems'): TRADE.n gems from the bag, in distinct cells, for one new gem; the three are gone for good
      const V = VENDORS.find(x => x.id === m.v); if (!V || V.kind !== 'gems' || p.zone !== 'town' || Math.hypot(p.x - V.x, p.z - V.z) >= 4.5) return;
      const idx = Array.isArray(m.i) ? m.i.map(Number) : []; if (idx.length !== TRADE.n || new Set(idx).size !== TRADE.n || idx.some(i => !Number.isInteger(i) || i < 0 || i >= p.inv.length) || !idx.every(i => isGem(p.inv[i]))) return deny(`Choose three gems`);
      const gems = idx.map(i => p.inv[i]), it = tradeGems(gems, p.cls); for (const i of idx) p.inv[i] = null; this.addToInv(p, it); p.dirty = true;   // (three cells just freed: it fits)
      this.events.push({ e: 'trade', id: p.id, v: V.id, from: gems.map(g => ({ base: g.base, g: g.g, name: g.name })), to: { base: it.base, g: it.g, name: it.name, uid: it.uid } }); return; }
    if (!A || !p.skills?.[s]) return deny('Learn the skill first');
    p.sockets ||= {}; p.gems ||= {};
    const slots = p.gems[s] ||= [null, null], n = p.sockets[s] | 0, i = Number.isInteger(m.i) ? m.i : -1, k = Number.isInteger(m.k) ? m.k : -1;
    if (m.op === 'socket') {
      const it = p.inv[i]; if (!isSocketItem(it)) return; const want = it.base === 'socket1' ? 1 : 2;
      if (n >= MAX_SOCKETS) return deny(`${A.name} has both its sockets`);
      if (want !== n + 1) return deny(want === 1 ? `${A.name} has its first socket: the second needs a Gem Socket II` : `${A.name} needs a Gem Socket I first`);
      p.sockets[s] = n + 1; it.qty--; if (it.qty <= 0) p.inv[i] = null;
      this.events.push({ e: 'gem', id: p.id, op: 'socket', s, n: n + 1 });
    } else if (m.op === 'set') {
      const it = p.inv[i]; if (!isGem(it)) return;
      if (k < 0 || k >= n) return deny(n ? 'That socket is not open' : `${A.name} has no socket yet: use a Gem Socket I on it`);
      if (slots[k]) return deny('That socket holds a gem: take it out first');
      if (slots.some(g => g && g.base === it.base)) return deny(`${A.name} already holds a ${it.name}`);
      if (!gemLive(gemId(it))) return deny(`${it.name}s are set aside for now`);   // (GEM_FAMS_LIVE: only some families are in play)
      if (!gemFits(gemId(it), A.kind, A.el, s)) return deny(GEMS[gemId(it)]?.skills || GEMS[gemId(it)]?.el ? `A ${it.name} fits ${gemWhere(gemId(it))}` : `A ${it.name} does nothing on ${A.name}`);   // (a transform gem: only on the kinds of skill it works on; a signature gem: one skill)
      const fam = gemFam(it), held = fam && !FAM_MANY.has(fam) && slots.find(g => g && gemFam(g) === fam); if (held) return deny(`${A.name} already holds ${fam === 'el' ? 'an element' : fam === 'sig' ? 'a signature' : 'a ' + fam} gem, the ${held.name}: take it out first`);   // (strike and arrow gems stack freely)
      const shp = GEMS[gemId(it)].mods(1).shape && slots.find(g => g && GEMS[gemId(g)].mods(1).shape); if (shp) return deny(`${A.name} already holds a gem that changes how it shoots, the ${shp.name}: take it out first`);   // (one shot shape a skill: Pierce, or the set-aside Rain and Salvo)
      slots[k] = it; p.inv[i] = null; this.events.push({ e: 'gem', id: p.id, op: 'set', s, name: it.name, g: it.g });
    } else if (m.op === 'unset') {
      const it = slots[k]; if (!it) return; const j = p.inv.indexOf(null); if (j < 0) return deny('Inventory full');
      p.inv[j] = it; slots[k] = null; if (!slots.some(Boolean)) delete p.gems[s]; this.events.push({ e: 'gem', id: p.id, op: 'unset', s, name: it.name });
    } else return;
    this.recalc(p); p.dirty = true; this.qEvent(p, 'gem');
  }
  // a skill's gems back to the bag (the ground at your feet when it's full): when the tree is reset
  unsocketAll(p, s) {
    for (const it of p.gems?.[s] || []) if (it && !this.addToInv(p, it)) this.dropLoot(p.zone, p.x + rnd(-0.6, 0.6), p.z + rnd(-0.6, 0.6), { item: it, own: p.id });
    if (p.gems) delete p.gems[s];
  }
  drink(p, base) {
    if (p.potCd > 0 || p.hp <= 0) return;
    let i = -1; p.inv.forEach((x, j) => { if (x && x.base === base && (i < 0 || potionTier(x) > potionTier(p.inv[i]))) i = j; });   // the biggest bottle first
    if (i < 0) { this.events.push({ e: 'deny', id: p.id, msg: base === 'hp_potion' ? 'No healing potions' : 'No mana potions' }); return; }
    const it = p.inv[i], keep = p.S.potionKeep > 0 && Math.random() * 100 < p.S.potionKeep;   // Thrifty (passive tree): sometimes not used up
    if (keep) this.events.push({ e: 'potkeep', id: p.id }); else { it.qty--; if (it.qty <= 0) p.inv[i] = null; } p.potCd = 0.8; p.dirty = true;
    this.qEvent(p, 'potion');
    // it restores over POTION_TIME seconds (the light part of the bar on screen); another drunk meanwhile adds to it
    const life = base === 'hp_potion' || p.S.bloodMagic;   // (Blood Magic, the passive tree: mana potions heal life)
    const H = life ? (p.hotHp ||= { left: 0, rate: 0 }) : (p.hotMp ||= { left: 0, rate: 0 }), amt = potionAmount(it, life ? p.maxHp : p.maxMp);
    const R = p.S.leg?.remedy;   // The Bitter Remedy: 40% faster, and Chill shaken off and kept off for 4 s
    H.left += amt; H.rate = Math.max(H.rate, H.left / (POTION_TIME / (R ? 1.4 : 1)));
    if (R) { if (p.fx?.chill) { p.fx.chill = null; this.events.push({ e: 'fx', id: p.id, k: 'unchill' }); } p.chillProof = this.time + 4; }
    this.events.push({ e: base === 'hp_potion' ? 'heal' : 'mana', id: p.id, amt });
  }
  dropLoot(zone, x, z, d) {
    const g = this.grids[zone]; if (!walkable(g, x, z)) { x += rnd(-0.5, 0.5); z += rnd(-0.5, 0.5); }
    const id = 'l' + this.nextId++, l = { id, zone, x, z, ...d, t: d.rune ? 1e9 : 180 }; this.loot.set(id, l);
    this.events.push({ e: 'drop', id, x, z, r: d.item ? d.item.rarity : d.rune ? 3 : -1, ...(d.own && { o: d.own }), ...(d.item && d.item.slot !== 'potion' && d.item.slot !== 'stone' ? { g: 1 } : {}) });   // g: gear (the client's loot filter)
    return l;
  }
}

// the Salvage tab's chosen items: [[bag index, item uid], ...]. An item is taken only if it's still in that cell (the bag may
// have changed since the player chose), at most once, and only bag items (worn gear is never in the bag list)
function salvagePicks(p, list) {
  if (!Array.isArray(list)) return [];
  const out = new Set();
  for (const e of list.slice(0, p.inv.length)) { if (!Array.isArray(e)) continue; const [i, uid] = e; if (Number.isInteger(i) && i >= 0 && i < p.inv.length && typeof uid === 'string' && p.inv[i]?.uid === uid) out.add(i); }
  return [...out];
}
