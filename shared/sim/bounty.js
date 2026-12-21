// The bounty board (shared/bounty.js): each character's contracts of the day, taking, progress, the hunted creature and
// the pay. Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
import { BOARD, BOUNTY, bountyDay, contractText, dawnIn, rollContracts } from '../bounty.js';
import { BASES, genItem } from '../items.js';

export class BountyPart {
  // the server's clock, with the dev `time` shift (creatures.js dayPhase)
  bountyNow() {
    return Date.now() / 1000 + (this.dayShift || 0);
  }
  bountyDawnIn() {
    return Math.round(dawnIn(this.bountyNow()));
  }

  // the board as this character sees it today: new contracts at dawn; the ones taken stay
  bountyBoard(player) {
    const day = bountyDay(this.bountyNow());
    let bounty = player.bounty;
    if (!bounty) {
      bounty = player.bounty = { day: -1, lvl: player.level, posted: [], taken: [], done: 0 };
    }
    if (bounty.day !== day) {
      bounty.day = day;
      bounty.lvl = player.level;
      bounty.posted = rollContracts(player.name, player.level, day);
      player.dirty = true;
      if (bounty.seen) this.events.push({ e: 'bountynew', id: player.id });
    }
    bounty.seen = 1; // (not saved: the dawn toast only while you are on)
    // a hunt's creature missing (a save just loaded): spawn it
    for (const c of bounty.taken) {
      if (c.t === 'hunt' && !c.done && !this.ents.has(c.eid)) this.spawnHunt(player, c);
    }
    return bounty;
  }

  bountyOp(player, m) {
    if (typeof m.id !== 'string') return;
    const B = this.bountyBoard(player);
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    if (m.op === 'drop') {
      const index = B.taken.findIndex(c => c.id === m.id);
      if (index < 0) return;
      const [c] = B.taken.splice(index, 1);
      this.dropHunt(player, c);
      player.dirty = true;
      this.events.push({ e: 'bountydrop', id: player.id, title: c.title });
      return;
    }
    if (!(player.zone === 'town' && Math.hypot(player.x - BOARD.x, player.z - BOARD.z) < BOUNTY.near)) {
      return deny('Stand at the Bounty Board');
    }
    if (m.op === 'take') {
      const index = B.posted.findIndex(c => c.id === m.id);
      if (index < 0) return;
      if (B.taken.length >= BOUNTY.take) {
        return deny(`You can hold ${BOUNTY.take} contracts at a time`);
      }
      const c = B.posted[index];
      if (c.t === 'hunt' && B.taken.some(x => x.t === 'hunt' && !x.done)) {
        return deny('One hunt at a time');
      }
      B.posted.splice(index, 1);
      const T = { ...c, got: 0, done: 0 };
      B.taken.push(T);
      if (c.t === 'hunt') this.spawnHunt(player, T);
      player.dirty = true;
      this.events.push({ e: 'bountytake', id: player.id, title: c.title, text: contractText(c) });
      return;
    }
    if (m.op === 'claim') {
      const index = B.taken.findIndex(c => c.id === m.id && c.done);
      if (index < 0) return deny('That contract is not fulfilled yet');
      const [c] = B.taken.splice(index, 1);
      B.done = (B.done || 0) + 1;
      this.payBounty(player, c);
      player.dirty = true;
    }
  }

  // the pay: gold, materials, a Rare piece of your class's gear for a hunt (15% Unique), and experience; the quest
  // events show it
  payBounty(player, c) {
    const R = c.rw;
    player.gold += R.gold;
    this.events.push({ e: 'gold', id: player.id, amt: R.gold, why: 'bounty' });
    if (R.scrap || R.gstone) {
      player.mats.scrap += R.scrap || 0;
      player.mats.gstone += R.gstone || 0;
      this.events.push({ e: 'mats', id: player.id, scrap: R.scrap || 0, gstone: R.gstone || 0, why: 'bounty' });
    }
    // always his class's or anyone's (genItem favours the class only 60% of the time)
    if (R.gear) {
      const L = Math.max(1, Math.min(c.lvl, player.level));
      const r = Math.random() < 0.15 ? 2 : 1;
      let g;
      let n = 0;
      do {
        g = genItem(L, { rarity: r, cls: player.cls });
      } while (BASES[g.base]?.cls && BASES[g.base].cls !== 'any' && BASES[g.base].cls !== player.cls && ++n < 50);
      const item = this.retier(player, g);
      if (this.addToInv(player, item) !== true) {
        this.dropLoot(player.zone, player.x, player.z, { item: item, own: player.id });
      }
      this.events.push({ e: 'picked', id: player.id, n: item.name, r: item.rarity || 0 });
    }
    this.giveXp(player, R.xp);
    this.events.push({ e: 'bountyclaim', id: player.id, title: c.title });
  }

  // a kill counts for the killer's contracts: a cull or a beast by kind, a hunt only its own named creature (which then
  // stays dead)
  bountyKill(by, t) {
    const bounty = by.bounty;
    if (!bounty) return;
    for (const c of bounty.taken) {
      if (c.done) continue;
      if (c.t === 'hunt') {
        if (t.hunt !== by.id || t.huntC !== c.id) continue;
        t.temp = 1;
      } else if (t.kind !== c.k || t.hunt) continue; // (a hunted creature doesn't count as one of its kind)
      c.got = (c.got || 0) + 1;
      by.dirty = true;
      if (c.got >= c.n) {
        c.done = 1;
        this.events.push({ e: 'bountydone', id: by.id, title: c.title });
      } else {
        this.events.push({ e: 'bountyprog', id: by.id, title: c.title, n: c.got, goal: c.n });
      }
    }
  }

  // the hunted creature: spawned for the hunter at its kind's spawn point, a level above like an elite, with
  // BOUNTY.hunt's life and bite (setLevel in creatures.js) and its name on its label; it comes back like any wild
  // creature until the hunter kills it
  spawnHunt(player, c) {
    const lvl = Math.max(1, c.lvl + BOUNTY.hunt.up);
    const creature = this.spawnEnemy(
      { kind: c.k, x: c.sx, z: c.sz, lvl: [lvl, lvl], up: BOUNTY.hunt.up, pack: c.pack || undefined },
      'town',
    );
    creature.hunt = player.id;
    creature.huntC = c.id;
    creature.huntName = c.name;
    creature.name = c.name;
    this.setLevel(creature, lvl);
    creature.hp = creature.maxHp;
    c.eid = creature.id;
  }

  dropHunt(player, c) {
    if (c.t !== 'hunt') return;
    const entity = this.ents.get(c.eid);
    if (entity && entity.hunt === player.id) this.ents.delete(entity.id);
  }

  // where the hunter's living target is, for the map
  huntPos(player) {
    const c = player.bounty?.taken.find(x => x.t === 'hunt' && !x.done);
    const e = c && this.ents.get(c.eid);
    return e && e.hp > 0 ? [+e.x.toFixed(1), +e.z.toFixed(1)] : null;
  }

  // what the save keeps: ids and progress; the contracts themselves come back from the seed (restore)
  bountySave(player) {
    const bounty = player.bounty;
    return (
      bounty && {
        day: bounty.day,
        lvl: bounty.lvl,
        posted: bounty.posted.map(c => c.id),
        taken: bounty.taken.map(c => ({ id: c.id, lvl: c.lvl, got: c.got || 0, done: c.done || 0 })),
        done: bounty.done || 0,
      }
    );
  }

  bountyRestore(player, b, num) {
    if (!b || typeof b !== 'object') return;
    const byId = (id, lvl) => {
      const d = +String(id).split('-')[0];
      return Number.isFinite(d) && d >= 0 ? rollContracts(player.name, lvl, d).find(c => c.id === id) : null;
    };
    const lvl = num(b.lvl, player.level, 1, 100);
    const posted = (Array.isArray(b.posted) ? b.posted : []).map(id => byId(id, lvl)).filter(Boolean);
    const taken = (Array.isArray(b.taken) ? b.taken : [])
      .map(t => {
        const c = t && byId(t.id, num(t.lvl, lvl, 1, 100));
        return c && { ...c, got: num(t.got, 0, 0, 999), done: num(t.done, 0, 0, 1) };
      })
      .filter(Boolean)
      .slice(0, BOUNTY.take);
    // (a hunt's creature is spawned by bountyBoard, once the player is in the world: not for a character-select
    // preview)
    player.bounty = { day: num(b.day, -1, -1, 1e8), lvl, posted, taken, done: num(b.done, 0, 0, 1e6) };
  }
}
