// The numbers of the fights that have a script of their own (dungeons.js): bosses, guardians, and the casters that keep
// their distance. Times are in seconds, distances in metres.

// The Sim's method that runs each one's fight; it returns true if the creature acted this tick.
export const BOSS_AI = {
  candle_wraith: 'tickCandle',
  rime_caster: 'tickCaster',
  skeleton_archer: 'tickCaster',
  hollow_king: 'tickHollow',
  frost_colossus: 'tickColossus',
  crystal_matron: 'tickMatron',
  bridge_warden: 'tickWarden',
  pale_herald: 'tickHerald',
};

// The Glacial Colossus fights in three phases, by his life:
//   from 100%   slams, and icicles that fall ICICLE_T after their red circles show
//   from 60%    ice armour takes ARMOUR of the damage, until he comes within ARMOUR_REACH of a burning brazier; it is
//               back ARMOUR_BACK later
//   from 30%    a whiteout of WHITEOUT_T every WHITEOUT_EVERY (you see only round yourself), Shard Golems, and faster
//               swings (FAST times the wait)
// After ENRAGE_T his blows are ENRAGE_DMG times as hard.
export const COLOSSUS = {
  ICICLE_T: 1.2,
  ICICLE_R: 1.7,
  ARMOUR: 0.7,
  ARMOUR_REACH: 2.6,
  ARMOUR_BACK: 20,
  WHITEOUT_EVERY: 25,
  WHITEOUT_T: 8,
  ENRAGE_T: 420,
  ENRAGE_DMG: 2.5,
  FAST: 0.7,
};

// The Candlewarden: a scythe sweep round itself, candles that burst under you and to either side `t` after they are
// lit, and wraiths called at two thirds and one third of its life. mult: times its blow; cd: the least and most
// between two.
export const CANDLE = {
  SWEEP: { cd: [7, 9], r: 4.5, t: 1.2, mult: 1.8 },
  FLAMES: { cd: [6, 8], n: 3, r: 2.2, t: 1.3, spread: 3.2, mult: 1.2, range: 14 },
  WRAITHS: 3,
};

// The casters aim for AIM, then the missile flies at SPEED up to RANGE and hits the first player within R of it. They
// back off from anyone inside BACK.
// The Rime Caster shows a red line and throws along it.
export const RIME = { AIM: 0.45, SPEED: 10, RANGE: 11, R: 0.6, BACK: 4.5 };
// The Bone Archer shows no line: it turns with you as it draws, and aims where you will be up to LEAD later.
export const ARROW = { AIM: 0.4, SPEED: 20, RANGE: 17, R: 0.6, BACK: 5.5, LEAD: 0.6 };

// The Crystal Matron's pillars: the share of damage she is spared while one stands, and the time until she grows more.
export const MATRON_SHIELD = 0.85;
export const PILLAR_REGROW = 30;
