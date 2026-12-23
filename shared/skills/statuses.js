// What the statuses do. Times are in seconds and `share` is of the hit's damage; the rest is in percent.
export const TALENT = {
  ignite: { share: 0.6, dur: 4 },
  chain: { share: 0.6, range: 5 }, // metres
  // `per`: more damage taken for each stack (`pvp`: from players), up to `max`. The first stuns for `stun` and charges
  // the enemy: the next hit on it does `next` more.
  shock: { per: 4, pvp: 2, max: 5, dur: 4, stun: 0.5, next: 40 },
  poison: { share: 0.4, dur: 4, cap: 6 },
  // `freeze`: how long a chilled enemy freezes. `immune`: how long before it can again. `frozenDmg`: more damage taken
  // while frozen.
  chill: { slow: 0.25, dur: 2, freezeChance: 10, freeze: 2.5, immune: 4, frozenDmg: 50 },
  // `immune`: how long after a stun (`chanceImm`: after a lucky one). `elite`: an elite's longest. `boss`: a boss's
  // share of it.
  stun: { immune: 3, chanceImm: 1, elite: 1, boss: 0.5 },
};
