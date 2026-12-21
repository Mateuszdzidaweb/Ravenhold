// The bounty board by the east gate. Three contracts a day for each character, rolled at dawn from the creatures that
// live at your level: a cull (so many of a kind), a big beast (one or two of the tougher kinds) and a hunt (a named
// creature, spawned for you when you take the contract and marked on your map). The rewards are claimed back at the
// board: gold and experience for every contract, Iron Scrap for a cull, a Golden Stone for a beast and a Rare piece of
// your class's gear for a hunt. Shared by the server (shared/sim/bounty.js rolls, tracks and pays) and the client (the
// board window, the tracker and the map markers).
import { DAY, ENEMY_SPAWNS, VENDORS, regionAt, regionsOf } from './world.js';
import { ENEMY } from './sim/common.js';
import { seedOf } from './items.js';
import { questGold as G, questXp as X } from './quest-pay.js';

// dawn: 6:00 as a share of the day; fit: how far from your level a kind may live
export const BOUNTY = { n: 3, take: 3, dawn: 0.25, fit: 2, near: 4.5, hunt: { hp: 2.5, dmg: 1.3, up: 1 } };
export const BOARD = VENDORS.find(vendor => vendor.kind === 'board');

// the kinds the board hires you for: the cull's and the beast's titles, who posts them, and the names a hunted one can
// bear
export const CONTRACTS = {
  wolf: { cull: 'The Grey Packs', by: 'the Town Watch', names: ['Greymaw', 'Old Scar', 'Mooncaller', 'Lamefoot'] },
  wolf_black: {
    cull: 'The Black Pack',
    by: "the Carters' Guild",
    names: ['Nightjaw', 'Sootfang', 'the Widow', 'Ashgrin'],
  },
  dire_wolf: {
    cull: 'Dire Straits',
    big: 'A Dire Wolf',
    by: "the Carters' Guild",
    names: ['Harrow', 'Bonegnaw', 'Old Red', 'Gravemaw'],
  },
  blight_wolf: {
    cull: 'Blight on the Road',
    by: 'Mira the Herbalist',
    names: ['Rotmaw', 'the Weeping Wolf', 'Blackspittle', 'Carrion'],
  },
  frost_wolf: {
    cull: 'Frost on the Ridge',
    by: 'the Town Watch',
    names: ['Rimefang', 'Whitegrin', 'the Hoar Wolf', 'Sleet'],
  },
  bandit: {
    cull: 'Marauders on the Road',
    by: 'the Harbourmaster',
    names: ['Red Tam', 'Hollis the Knife', 'One-Ear Wat', 'Gill Sallow'],
  },
  goblin: {
    cull: 'Goblins by the Water',
    by: 'the Town Watch',
    names: ['Nettlegrin', 'Snagtooth', 'Mudwick', 'Old Gristle'],
  },
  skeleton: {
    cull: 'The Restless Dead',
    by: 'Brother Aldous',
    names: ['the Hollow Sergeant', 'Bonewright', 'the Nameless', 'Sir Mouldering'],
  },
  goblin_chief: { big: 'The Goblin Boss', by: 'the Town Watch', names: ['Grubthane', 'King Muck', 'Skullbiter'] },
  skeleton_warden: {
    big: 'Wardens of the Barrow',
    by: 'Brother Aldous',
    names: ['Old Shieldbones', 'the Barrow Warden', 'Rustbuckler'],
  },
  zombie: {
    cull: 'The Rotting Dead',
    by: 'Brother Aldous',
    names: ['Old Rotgut', 'the Ashen Farmer', 'Sallowskin', 'the Long Dead'],
  },
  skeleton_archer: {
    cull: 'Bows in the Barrow',
    by: 'Brother Aldous',
    names: ['the Grey Fletcher', 'Hollowstring', 'Bone-Eye'],
  },
  wraith: {
    cull: 'Shades among the Graves',
    by: 'Brother Aldous',
    names: ['the Hollow Reaper', 'Greyshroud', 'the Weeping Hood', 'Old Mourner'],
  },
  skeleton_knight: {
    big: 'The Grave Knight',
    by: 'Brother Aldous',
    names: ['Sir Aldric the Unburied', 'the Rusted Oath', 'Lord Hollowhelm'],
  },
  captain: {
    big: "A Captain's Head",
    by: 'the Town Watch',
    names: ['Black Marrick', 'Captain Sorrel', 'Dunstan Vane'],
  },
  pack_leader: {
    big: "The Pack's Head",
    by: "the Carters' Guild",
    names: ['Greymaw the Elder', 'Thornback', 'Howlrender'],
  },
  bear: {
    big: 'A Bear in the Fields',
    by: "the Carters' Guild",
    names: ['Bramblejaw', 'Old Grumm', 'Hollowtooth', 'Ironhide'],
  },
  bear_black: {
    big: 'The Black Bear',
    by: 'Oswin the Smith',
    names: ['Sootback', 'Grimpaw', 'the Hill Widow', 'Cinderhide'],
  },
  ash_bear: { big: 'Ash and Claw', by: 'Oswin the Smith', names: ['Emberhide', 'Scorch', 'the Burnt One', 'Kilnback'] },
  cave_bear: { big: 'The Cave Bear', by: 'the Town Watch', names: ['Deepmaw', 'Old Hollow', 'Stonehide'] },
  storm_bear: { big: 'Stormhide', by: 'the Harbourmaster', names: ['Thunderback', 'Galehide', 'the Ridge Lord'] },
};

// beasts hunted one at a time; the rest two
const ONE = new Set(['captain', 'pack_leader', 'cave_bear', 'storm_bear', 'goblin_chief', 'skeleton_knight']);
export const kindName = k => ENEMY[k]?.name || k;
export const plural = name => (/Wolf$/.test(name) ? name.replace(/Wolf$/, 'Wolves') : name + 's');
// the day number: a new one at dawn (t: seconds, the server's clock with its dev shift); and the seconds to the next
// dawn
export const bountyDay = t => Math.floor(t / DAY.len - BOUNTY.dawn);
export const dawnIn = t => ((BOUNTY.dawn - ((t / DAY.len) % 1) + 1) % 1) * DAY.len;
// how far a kind's levels are from L (0 when it lives at L): its nearest spawn point
const fitOf = (k, L) =>
  ENEMY_SPAWNS.reduce((b, s) => (s.kind === k ? Math.min(b, Math.max(0, s.lvl[0] - L, L - s.lvl[1])) : b), 99);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the day's three contracts for a character of level L: the same for the same name, day and level (a reconnect shows
// the same board)
export function rollContracts(name, L, day) {
  const R = mulberry(seedOf(`${name}|bounty|${day}|${L}`));
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const all = Object.keys(CONTRACTS).filter(key => ENEMY_SPAWNS.some(enemySpawn => enemySpawn.kind === key));
  const near = (ks, fit) => {
    const f = ks.map(k => [k, fitOf(k, L)]);
    const best = Math.min(...f.map(x => x[1]));
    return f.filter(x => x[1] <= Math.max(best, fit)).map(x => x[0]);
  };
  // the cull and the hunt are everyday work: kinds that live at your level when there are any; the beast may live up to
  // three levels off. The three are of different kinds when the wilds allow it (a kill counts for every contract of its
  // kind otherwise)
  const tight = ks => {
    const at = ks.filter(k => fitOf(k, L) === 0);
    return at.length ? at : near(ks, BOUNTY.fit);
  };
  const not = (ks, k) => {
    const r = ks.filter(x => x !== k);
    return r.length ? r : ks;
  };
  const cullK = pick(tight(all.filter(k => CONTRACTS[k].cull)));
  const bigK = pick(
    not(
      near(
        all.filter(k => CONTRACTS[k].big),
        BOUNTY.fit + 1,
      ),
      cullK,
    ),
  );
  const huntK = pick(not(not(tight(all), cullK), bigK));
  const where = k => regionsOf([k], L)[0]?.name || null;
  // the hunted one's spawn: one of its kind's spawn points nearest your level
  const spots = ENEMY_SPAWNS.filter(enemySpawn => enemySpawn.kind === huntK);
  const bestFit = Math.min(...spots.map(spot => Math.max(0, spot.lvl[0] - L, L - spot.lvl[1])));
  const spot = pick(spots.filter(spot => Math.max(0, spot.lvl[0] - L, L - spot.lvl[1]) === bestFit));
  const contract = CONTRACTS[huntK];
  const hname = pick(contract.names);
  return [
    {
      id: `${day}-0`,
      t: 'cull',
      k: cullK,
      n: Math.min(14, 8 + Math.floor(L / 3)),
      lvl: L,
      title: CONTRACTS[cullK].cull,
      by: CONTRACTS[cullK].by,
      where: where(cullK),
      rw: { gold: G(L, 1.2), xp: X(L, 0.25), scrap: 3 + Math.floor(L / 4) },
    },
    {
      id: `${day}-1`,
      t: 'big',
      k: bigK,
      n: ONE.has(bigK) || L < 4 ? 1 : 2,
      lvl: L,
      title: CONTRACTS[bigK].big,
      by: CONTRACTS[bigK].by,
      where: where(bigK),
      rw: { gold: G(L, 1.6), xp: X(L, 0.3), gstone: 1 },
    },
    {
      id: `${day}-2`,
      t: 'hunt',
      k: huntK,
      n: 1,
      lvl: L,
      title: `Wanted: ${hname}`,
      by: contract.by,
      name: hname,
      sx: spot.x,
      sz: spot.z,
      pack: spot.pack || null,
      where: regionAt(spot.x, spot.z)?.name || where(huntK),
      rw: { gold: G(L, 2), xp: X(L, 0.4), gear: 1 },
    },
  ];
}

// what a contract asks, in words
export function contractText(c) {
  const N = kindName(c.k);
  if (c.t === 'cull') return `Kill ${c.n} ${plural(N)}`;
  if (c.t === 'big') return c.n === 1 ? `Bring down a ${N}` : `Bring down ${c.n} ${plural(N)}`;
  return `Hunt ${c.name}, a ${N} harrying ${c.where || 'the wilds'}`;
}
