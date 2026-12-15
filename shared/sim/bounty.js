// The bounty board (shared/bounty.js): each character's contracts of the day, taking, progress, the hunted creature and the pay.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
import { BOARD, BOUNTY, bountyDay, contractText, dawnIn, rollContracts } from '../bounty.js';
import { BASES, genItem } from '../items.js';

export class BountyPart {
  bountyNow() { return Date.now() / 1000 + (this.dayShift || 0); }   // the server's clock, with the dev `time` shift (creatures.js dayPhase)
  bountyDawnIn() { return Math.round(dawnIn(this.bountyNow())); }
  // the board as this character sees it today: new contracts at dawn; the ones taken stay
  bountyBoard(p) {
    const day = bountyDay(this.bountyNow()); let B = p.bounty;
    if (!B) B = p.bounty = { day: -1, lvl: p.level, posted: [], taken: [], done: 0 };
    if (B.day !== day) { B.day = day; B.lvl = p.level; B.posted = rollContracts(p.name, p.level, day); p.dirty = true; if (B.seen) this.events.push({ e: 'bountynew', id: p.id }); }
    B.seen = 1;   // (not saved: the dawn toast only while you are on)
    for (const c of B.taken) if (c.t === 'hunt' && !c.done && !this.ents.has(c.eid)) this.spawnHunt(p, c);   // a hunt's creature missing (a save just loaded): spawn it
    return B;
  }
  bountyOp(p, m) {
    if (typeof m.id !== 'string') return;
    const B = this.bountyBoard(p), deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
    if (m.op === 'drop') { const i = B.taken.findIndex(c => c.id === m.id); if (i < 0) return; const [c] = B.taken.splice(i, 1); this.dropHunt(p, c); p.dirty = true; this.events.push({ e: 'bountydrop', id: p.id, title: c.title }); return; }
    if (!(p.zone === 'town' && Math.hypot(p.x - BOARD.x, p.z - BOARD.z) < BOUNTY.near)) return deny('Stand at the Bounty Board');
    if (m.op === 'take') {
      const i = B.posted.findIndex(c => c.id === m.id); if (i < 0) return;
      if (B.taken.length >= BOUNTY.take) return deny(`You can hold ${BOUNTY.take} contracts at a time`);
      const c = B.posted[i]; if (c.t === 'hunt' && B.taken.some(x => x.t === 'hunt' && !x.done)) return deny('One hunt at a time');
      B.posted.splice(i, 1); const T = { ...c, got: 0, done: 0 }; B.taken.push(T); if (c.t === 'hunt') this.spawnHunt(p, T);
      p.dirty = true; this.events.push({ e: 'bountytake', id: p.id, title: c.title, text: contractText(c) }); return;
    }
    if (m.op === 'claim') {
      const i = B.taken.findIndex(c => c.id === m.id && c.done); if (i < 0) return deny('That contract is not fulfilled yet');
      const [c] = B.taken.splice(i, 1); B.done = (B.done || 0) + 1; this.payBounty(p, c); p.dirty = true;
    }
  }
  // the pay: gold, materials, a Rare piece of your class's gear for a hunt (15% Unique), and experience; the quest events show it
  payBounty(p, c) {
    const R = c.rw; p.gold += R.gold; this.events.push({ e: 'gold', id: p.id, amt: R.gold, why: 'bounty' });
    if (R.scrap || R.gstone) { p.mats.scrap += R.scrap || 0; p.mats.gstone += R.gstone || 0; this.events.push({ e: 'mats', id: p.id, scrap: R.scrap || 0, gstone: R.gstone || 0, why: 'bounty' }); }
    if (R.gear) { const L = Math.max(1, Math.min(c.lvl, p.level)), r = Math.random() < 0.15 ? 2 : 1; let g, n = 0; do g = genItem(L, { rarity: r, cls: p.cls }); while (BASES[g.base]?.cls && BASES[g.base].cls !== 'any' && BASES[g.base].cls !== p.cls && ++n < 50);   // always his class's or anyone's (genItem favours the class only 60% of the time)
      const it = this.retier(p, g); if (this.addToInv(p, it) !== true) this.dropLoot(p.zone, p.x, p.z, { item: it, own: p.id }); this.events.push({ e: 'picked', id: p.id, n: it.name, r: it.rarity || 0 }); }
    this.giveXp(p, R.xp); this.events.push({ e: 'bountyclaim', id: p.id, title: c.title });
  }
  // a kill counts for the killer's contracts: a cull or a beast by kind, a hunt only its own named creature (which then stays dead)
  bountyKill(by, t) {
    const B = by.bounty; if (!B) return;
    for (const c of B.taken) { if (c.done) continue;
      if (c.t === 'hunt') { if (t.hunt !== by.id || t.huntC !== c.id) continue; t.temp = 1; }
      else if (t.kind !== c.k || t.hunt) continue;   // (a hunted creature doesn't count as one of its kind)
      c.got = (c.got || 0) + 1; by.dirty = true;
      if (c.got >= c.n) { c.done = 1; this.events.push({ e: 'bountydone', id: by.id, title: c.title }); } else this.events.push({ e: 'bountyprog', id: by.id, title: c.title, n: c.got, goal: c.n });
    }
  }
  // the hunted creature: spawned for the hunter at its kind's spawn point, a level above like an elite, with BOUNTY.hunt's life and
  // bite (setLevel in creatures.js) and its name on its label; it comes back like any wild creature until the hunter kills it
  spawnHunt(p, c) {
    const lvl = Math.max(1, c.lvl + BOUNTY.hunt.up), e = this.spawnEnemy({ kind: c.k, x: c.sx, z: c.sz, lvl: [lvl, lvl], up: BOUNTY.hunt.up, pack: c.pack || undefined }, 'town');
    e.hunt = p.id; e.huntC = c.id; e.huntName = c.name; e.name = c.name; this.setLevel(e, lvl); e.hp = e.maxHp; c.eid = e.id;
  }
  dropHunt(p, c) { if (c.t !== 'hunt') return; const e = this.ents.get(c.eid); if (e && e.hunt === p.id) this.ents.delete(e.id); }
  // where the hunter's living target is, for the map
  huntPos(p) { const c = p.bounty?.taken.find(x => x.t === 'hunt' && !x.done), e = c && this.ents.get(c.eid); return e && e.hp > 0 ? [+e.x.toFixed(1), +e.z.toFixed(1)] : null; }
  // what the save keeps: ids and progress; the contracts themselves come back from the seed (restore)
  bountySave(p) { const B = p.bounty; return B && { day: B.day, lvl: B.lvl, posted: B.posted.map(c => c.id), taken: B.taken.map(c => ({ id: c.id, lvl: c.lvl, got: c.got || 0, done: c.done || 0 })), done: B.done || 0 }; }
  bountyRestore(p, b, num) {
    if (!b || typeof b !== 'object') return;
    const byId = (id, lvl) => { const d = +String(id).split('-')[0]; return Number.isFinite(d) && d >= 0 ? rollContracts(p.name, lvl, d).find(c => c.id === id) : null; };
    const lvl = num(b.lvl, p.level, 1, 100), posted = (Array.isArray(b.posted) ? b.posted : []).map(id => byId(id, lvl)).filter(Boolean);
    const taken = (Array.isArray(b.taken) ? b.taken : []).map(t => { const c = t && byId(t.id, num(t.lvl, lvl, 1, 100)); return c && { ...c, got: num(t.got, 0, 0, 999), done: num(t.done, 0, 0, 1) }; }).filter(Boolean).slice(0, BOUNTY.take);
    p.bounty = { day: num(b.day, -1, -1, 1e8), lvl, posted, taken, done: num(b.done, 0, 0, 1e6) };   // (a hunt's creature is spawned by bountyBoard, once the player is in the world: not for a character-select preview)
  }
}
