// Parties in the world (14 Dec 2026, docs/design/social.md): what being in one changes inside a Sim. The parties
// themselves (invites, who's in, which channel) live in the server (server/parties.js), across channels; it gives each
// Sim `partyOf(id)`: the ids of that player's party, them included, or null. Offline (one player) there are none.
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype, so `this` is the Sim.
export const PARTY = { max: 4, share: 40, bonus: 0.2 };
// class teamwork (15 Dec 2026, the user chose it from the list of ideas; docs/design/social.md): a warrior's War Cry rallies
// the party members within `rally.r` m (`rally.k` of its strength, as long); an archer's Power Shot marks its target for
// `hunt.t` s, and the archer's party members (not the archer) hit it `hunt.pct`% harder. Nothing changes for a player alone.
export const TEAM = { rally: { skills: ['warcry'], r: 15, k: 0.5 }, hunt: { skills: ['power'], t: 6, pct: 15, pvp: 6 } };   // share: metres (same zone) within which a kill is shared; bonus: each extra member adds 20%

// Experience by the level gap (14 Dec 2026, with fixed zone levels): a creature more than XP_GAP.free levels below you gives
// 15% less for each level further, down to a tenth; one more than XP_GAP.free above gives no more than one XP_GAP.free
// above would (a creature's experience grows 25% a level: setLevel, creatures.js). So a strong player can't farm the
// starting fields, and a low one gains no shortcut from a strong party member pulling creatures far above them.
export const XP_GAP = { free: 5, drop: 0.15, floor: 0.1 };
export function xpFor(you, lvl, xp) {
  const under = you - lvl - XP_GAP.free, over = lvl - you - XP_GAP.free;
  if (under > 0) return Math.max(1, Math.round(xp * Math.max(XP_GAP.floor, 1 - XP_GAP.drop * under)));
  if (over > 0) return Math.max(1, Math.round(xp * (1 + 0.25 * (you + XP_GAP.free - 1)) / (1 + 0.25 * (lvl - 1))));
  return xp;
}
export class PartyPart {
  // the party members in this world near p (p first), alive; just [p] when p is on their own
  partyNear(p, r = PARTY.share) {
    const ids = this.partyOf?.(p.id); if (!ids || ids.length < 2) return [p];
    const out = [p]; for (const id of ids) { if (id === p.id) continue; const q = this.ents.get(id);
      if (q && q.kind === 'player' && q.hp > 0 && q.zone === p.zone && Math.hypot(q.x - p.x, q.z - p.z) <= r) out.push(q); }
    return out;
  }
  // War Cry: half its buff to each party member within TEAM.rally.r (not a Beacon's: that already gives it in full)
  rally(p, s, buff) {
    if (!TEAM.rally.skills.includes(s)) return; const near = this.partyNear(p, TEAM.rally.r); if (near.length < 2) return; const to = [];
    for (const q of near) { if (q === p || q.buffs.some(b => b.s === s && b.k !== TEAM.rally.k)) continue;   // (their own War Cry, or a Beacon's: already stronger)
      q.buffs = q.buffs.filter(b => b.s !== s); q.buffs.push({ s, t: buff.t, d: buff.d, k: TEAM.rally.k, from: p.id, stats: Object.fromEntries(Object.entries(buff.stats).map(([a, v]) => [a, Math.round(v * TEAM.rally.k)])) }); this.recalc(q); to.push(q.id); }
    if (to.length) this.events.push({ e: 'beacon', id: p.id, s, r: TEAM.rally.r, to, rally: 1 });
  }
  // Power Shot: the target is the party's quarry for TEAM.hunt.t s (only when the archer has a party near)
  huntMark(p, s, t) {
    if (!t || !TEAM.hunt.skills.includes(s) || this.partyNear(p).length < 2) return;
    if (!(t.fx?.hunt?.t > 0)) this.events.push({ e: 'fx', id: t.id, k: 'hunt' }); (t.fx ||= {}).hunt = { t: TEAM.hunt.t, by: p.id };
  }
  // how much harder `by` hits t: their party's quarry, marked by another member
  huntBonus(t, by) {
    const H = t.fx?.hunt; if (!(H?.t > 0) || !by || by.kind !== 'player' || by.id === H.by || !this.sameParty(by, this.ents.get(H.by))) return 1;
    return 1 + (t.kind === 'player' ? TEAM.hunt.pvp : TEAM.hunt.pct) / 100;
  }
  sameParty(a, b) { if (!a || !b || a === b) return false; const ids = this.partyOf?.(a.id); return !!ids && ids.includes(b.id); }
  // a kill: its experience is split among the members near the killer, with 20% more for each extra one (two players
  // get 60% each, three 47%, four 40%), and it counts for everyone's quests ("kill 5 wolves"). The killer's own
  // perks, kill count, bounty and loot stay theirs (combat.js).
  partyKill(by, t) {
    const near = this.partyNear(by), n = near.length, base = n > 1 ? Math.ceil(t.xp * (1 + PARTY.bonus * (n - 1)) / n) : t.xp;
    for (const q of near) { this.giveXp(q, xpFor(q.level, t.level, base)); if (q !== by) { this.qEvent(q, 'kill', { kind: t.kind }); this.qEvent(q, 'loot', { kind: t.kind, zone: t.zone, x: t.x, z: t.z }); } }
  }
}
