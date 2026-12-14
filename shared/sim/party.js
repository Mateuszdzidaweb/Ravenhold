// Parties in the world (14 Dec 2026, docs/design/social.md): what being in one changes inside a Sim. The parties
// themselves (invites, who's in, which channel) live in the server (server/parties.js), across channels; it gives each
// Sim `partyOf(id)`: the ids of that player's party, them included, or null. Offline (one player) there are none.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
export const PARTY = { max: 4, share: 40, bonus: 0.2 };   // share: metres (same zone) within which a kill is shared; bonus: each extra member adds 20%

export class PartyPart {
  // the party members in this world near p (p first), alive; just [p] when p is on their own
  partyNear(p, r = PARTY.share) {
    const ids = this.partyOf?.(p.id); if (!ids || ids.length < 2) return [p];
    const out = [p]; for (const id of ids) { if (id === p.id) continue; const q = this.ents.get(id);
      if (q && q.kind === 'player' && q.hp > 0 && q.zone === p.zone && Math.hypot(q.x - p.x, q.z - p.z) <= r) out.push(q); }
    return out;
  }
  sameParty(a, b) { if (!a || !b || a === b) return false; const ids = this.partyOf?.(a.id); return !!ids && ids.includes(b.id); }
  // a kill: its experience is split among the members near the killer, with 20% more for each extra one (two players
  // get 60% each, three 47%, four 40%), and it counts for everyone's quests ("kill 5 wolves"). The killer's own
  // perks, kill count, bounty and loot stay theirs (combat.js).
  partyKill(by, t) {
    const near = this.partyNear(by), n = near.length, xp = n > 1 ? Math.ceil(t.xp * (1 + PARTY.bonus * (n - 1)) / n) : t.xp;
    for (const q of near) { this.giveXp(q, xp); if (q !== by) { this.qEvent(q, 'kill', { kind: t.kind }); this.qEvent(q, 'loot', { kind: t.kind, zone: t.zone, x: t.x, z: t.z }); } }
  }
}
