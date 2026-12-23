// ---------------------------------------------------------------- the passive tree (v4)
// In the manner of Path of Exile 2's passive tree. One class medallion in the middle; six roads leave it, one into each
// region: Intelligence at the top, then (clockwise) Dex/Int, Dexterity, Str/Dex, Strength and Int/Str. Each region is a
// web, not a spoke: a road to an inner crossroads, a fork to two middle crossroads, a road on to the outer crossroads
// and its keystone(s), with notable clusters (each a little shape of its own: a wheel, a diamond, a triangle, an arc, a
// spiral) in the gaps. Arcs join neighbouring regions at an inner and an outer crossroads, and Fortune's clusters sit
// between regions. Attribute nodes let you choose Str, Dex or Int (+3). Small nodes are v3's size, so a level-N
// character is about as strong as before: the change is in choice, not power. Raised small nodes x1.25, notables x1.5
// (counts such as +1 chain kept), masteries by hand, keystones reworked (Berserker's Oath, the best pick for every
// build, cut). Positions are tree units (x wider than y: the map fills a wide window); docs/design/combat.md §4.5.
export const REGIONS = [
  {
    key: 'int',
    name: 'Intelligence',
    col: '#4f86e8',
    glyph: 'drop',
    attr: 'int',
    ang: -90,
    small: [
      { mana: 5, manaRegen: 0.1 },
      { fireDmg: 1.2, lightDmg: 1.2, psnDmg: 1.2, frostDmg: 1.2 },
    ],
    notes: [
      { name: 'Kindling', fireDmg: 15, ignDur: 30 },
      { name: 'Static Field', lightDmg: 15, chains: 1 },
      { name: 'Creeping Rot', psnDmg: 15, psnCap: 1 },
      { name: 'Hoarfrost', frostDmg: 15, chillEff: 22 },
      { name: 'Clear Mind', cdr: 9 },
      { name: 'Wellspring', mana: 30, manaRegen: 1.5 },
    ],
    mech: [{ name: 'Quickened Mind', desc: 'Your skills recharge 15% faster.', cdr: 15 }],
    keys: [
      {
        name: 'Archmage',
        desc: 'Mind over matter: much stronger elements and a deep well of mana, but a thinner skin.',
        int: 20,
        fireDmg: 25,
        lightDmg: 25,
        psnDmg: 25,
        frostDmg: 25,
        mana: 50,
        lifePct: -8,
      },
      {
        name: 'Elemental Conduit',
        desc: 'Your burns, poisons and chills are 80% stronger and shocks last 80% longer, but your hits can never be critical (crit chance stops counting).',
        statusEff: 80,
        noCrit: 1,
      },
    ],
  },
  {
    key: 'dexint',
    name: 'Dex / Int',
    col: '#2fb5a8',
    glyph: 'bolt',
    attr: 'dex',
    ang: -30,
    small: [{ lightDmg: 1.9, psnDmg: 1.9 }, { asPct: 0.6 }, { life: 4, mana: 2.5 }],
    notes: [
      { name: 'Splinter Arrows', pierceCh: 15 },
      { name: 'Forked Path', chains: 1, lightDmg: 6 },
      { name: 'Venom Tips', psnOnHit: 15 },
      { name: 'Static Touch', shockOnHit: 12 },
      { name: 'Killer Instinct', critMulti: 22, crit: 2.2 },
    ],
    mech: [
      {
        name: 'Piercing Shots',
        desc: 'Your arrows have a 30% chance to pass through their target and hit the next enemy behind it, for 70% damage. In melee: to hit a second enemy beside it.',
        pierceCh: 30,
      },
      {
        name: 'Ricochet',
        desc: 'When your arrow kills an enemy, it has a 35% chance to fly on to the nearest enemy within 7 m.',
        ricoCh: 35,
      },
    ],
    keys: [
      {
        name: "Assassin's Mark",
        desc: 'Everything rides on the critical hit: far more of them, and far harder, but ordinary hits are weaker.',
        crit: 12,
        critMulti: 60,
        dmgPct: -10,
      },
    ],
  },
  {
    key: 'dex',
    name: 'Dexterity',
    col: '#5fbf4a',
    glyph: 'boot',
    attr: 'dex',
    ang: 30,
    small: [{ asPct: 0.8 }, { crit: 0.6 }, { life: 5 }],
    notes: [
      { name: 'Quickdraw', bowAs: 8, dex: 6 },
      { name: 'Deadeye', crit: 4, critMulti: 22 },
      { name: 'Light Step', msPct: 6, stamina: 22 },
      { name: 'Tumbler', rollCostPct: -30, stRegen: 3 },
      { name: 'Weak Spot', critMulti: 33 },
    ],
    mech: [
      { name: 'Evasion', desc: "10% chance to evade an enemy's hit completely.", evadeCh: 10 },
      {
        name: 'Twin Shot',
        desc: 'Each attack has an 18% chance to loose a second arrow at another enemy nearby (or the same one). In melee: to strike twice.',
        twinCh: 18,
      },
      {
        name: 'Second Wind',
        desc: 'A roll that takes you out of an enemy skill aimed at you gives back 35 Stamina.',
        secondWind: 35,
      },
    ],
    keys: [
      {
        name: 'Blur',
        desc: 'Faster than anything on the field, at the cost of a thinner skin.',
        asPct: 16,
        msPct: 12,
        lifePct: -12,
      },
      {
        name: 'Deadly Momentum',
        desc: 'Never stop moving: you attack 25% faster if you moved in the last second, and 10% slower if you stood still.',
        momentum: 1,
      },
    ],
  },
  {
    key: 'strdex',
    name: 'Str / Dex',
    col: '#e08a35',
    glyph: 'swords',
    attr: 'str',
    ang: 90,
    small: [{ dmgPct: 1.5 }, { asPct: 0.8 }, { life: 5 }],
    notes: [
      { name: 'Battle Rhythm', meleeAs: 9 },
      { name: 'Cleaving Edge', meleeCritMulti: 22, dmgPct: 3 },
      { name: 'Pounce', leapDmg: 30 },
      { name: 'Brutality', dmgPct: 10, flatDmg: 1.5 },
      { name: 'Warpath', dmgPct: 8, asPct: 4 },
    ],
    mech: [
      { name: 'Bloodthirst', desc: 'Every enemy you kill gives back 3% of your maximum Life.', killHeal: 3 },
      {
        name: 'Shrapnel',
        desc: '20% chance that an enemy you kill bursts apart, dealing a quarter of its maximum Life to the enemies around it (3 m).',
        burstCh: 20,
      },
    ],
    keys: [
      {
        name: "Berserker's Oath",
        desc: 'Fight with abandon: far more damage and faster attacks, but your armour counts for much less.',
        dmgPct: 15,
        asPct: 7,
        armorPct: -40,
      },
    ],
  },
  {
    key: 'str',
    name: 'Strength',
    col: '#d8473a',
    glyph: 'shield',
    attr: 'str',
    ang: 150,
    small: [{ life: 6 }, { armor: 5 }],
    notes: [
      { name: 'Iron Hide', life: 38, armor: 18 },
      { name: 'Shield Wall Drill', block: 6, shieldArmorPct: 15 },
      { name: 'Concussive Blows', stunOnHit: 15 },
      { name: 'Unyielding', lifePct: 8, regen: 1.5 },
      { name: 'Thick Skin', lifePct: 6, armorPct: 9 },
    ],
    mech: [
      {
        name: 'Last Stand',
        desc: 'When your Life falls below 30%, you recover a quarter of it at once. Once every 45 seconds.',
        lastStand: 1,
      },
      { name: 'Steadfast', desc: 'Stuns and freezes from creatures last 50% shorter.', ccReduce: 50 },
    ],
    keys: [
      {
        name: 'Unbreakable',
        desc: 'A wall of a body: far more life and armour, but you move a little slower.',
        lifePct: 18,
        armorPct: 30,
        msPct: -8,
      },
      {
        name: 'Immovable',
        desc: "Nothing moves you: you can't be stunned, frozen or knocked back, but you can't roll.",
        ccImmune: 1,
        noRoll: 1,
      },
    ],
  },
  {
    key: 'intstr',
    name: 'Int / Str',
    col: '#a35ad0',
    glyph: 'heart',
    attr: 'str',
    ang: 210,
    small: [
      { life: 4, mana: 4 },
      { fireRes: 1.9, frostRes: 1.9 },
    ],
    notes: [
      { name: 'Warding', fireRes: 12, frostRes: 12 },
      { name: 'Vigour', life: 22, mana: 22 },
      { name: 'Seismic Force', quakeArea: 12, dmgPct: 6 },
      { name: 'Bedrock', armor: 22, quakeArea: 8 },
      { name: 'Iron Will', lifePct: 4, manaRegen: 1.2 },
    ],
    mech: [
      { name: 'Thorns', desc: 'Enemies that hit you take 15% of the damage back.', thorns: 15 },
      { name: 'Spellweaver', desc: 'Your skills cost 20% less mana.', manaCostPct: -20 },
    ],
    keys: [
      {
        name: 'Blood Magic',
        desc: 'Your skills cost Life instead of Mana, and 40% less, and you regain 1% of your Life every second. You have no Mana: mana potions heal Life instead, and Mana Regeneration does nothing.',
        bloodMagic: 1,
        manaCostPct: -40,
        regenPct: 1,
      },
    ],
  },
];

export const FORTUNE = {
  key: 'fortune',
  name: 'Fortune',
  col: '#d8b44a',
  glyph: 'gem',
  attr: 'int',
  small: [{ mf: 2, gf: 3 }],
  notes: [
    { name: 'Treasure Hunter', mf: 14, gf: 22 },
    { name: 'Thrifty Pockets', hpPots: 1, gf: 8 },
    { name: 'Golden Touch', gf: 38 },
  ],
  mech: [
    { name: 'Lucky Strike', desc: '6% chance that a hit deals double damage.', luckyHit: 6 },
    { name: 'Thrifty', desc: '25% chance that a potion you drink is not used up.', potionKeep: 25 },
  ],
  keys: [
    {
      name: "Fate's Favour",
      desc: 'The world turns your way: rarer loot, more gold, and the odd lucky strike.',
      mf: 35,
      gf: 45,
      crit: 3,
    },
  ],
};

// (index 6: Fortune)
export const ALL_REGIONS = [...REGIONS, FORTUNE];
// an attribute node: +3 to the attribute you choose
export const ATTR_PICK = 3;
// the class medallion's radius (tree units)
export const MEDALLION = 150;
// half-width and half-height of the drawing
export const TREE_W = 1560;
export const TREE_H = 1000;

const HUB = { life: 6 }; // every crossroads: a little life, so every build finds some on its way
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '');
const statsOf = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'name' && k !== 'desc'));
export const PASSIVES = { root: { x: 0, y: 0, name: 'Medallion', stats: {}, links: [], kind: 'root' } };

{
  // EX: the web is stretched sideways to fill a wide window
  const D = Math.PI / 180;
  const EX = 1.5;
  const link = (a, b) => {
    if (a === b || PASSIVES[a].links.includes(b)) return;
    PASSIVES[a].links.push(b);
    PASSIVES[b].links.push(a);
  };
  // a little deterministic wobble, so the web looks drawn rather than ruled (hashed from the id: the same every load)
  const wob = (id, amt) => {
    let h = 2166136261;
    for (const c of id) {
      h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    }
    return (((h >>> 0) % 1000) / 1000 - 0.5) * 2 * amt;
  };
  const at = (A, r, da) => [Math.cos((A + da) * D) * r * EX, Math.sin((A + da) * D) * r];
  const put = (id, [x, y], o, j = 6) => {
    PASSIVES[id] = { x: Math.round(x + wob(id + 'x', j)), y: Math.round(y + wob(id + 'y', j)), links: [], ...o };
    return id;
  };
  // a node of a region: small (its two small stat sets in turn), attr, notable, mech or keystone
  let smallN = 0;
  const small = (id, pos, R, k) =>
    put(id, pos, { name: R.name, stats: R.small[smallN++ % R.small.length], region: k, kind: 'small' });
  const attr = (id, pos, R, k) => put(id, pos, { name: 'Attribute', attr: R.attr, stats: {}, region: k, kind: 'attr' });
  const chain = (from, to, pts, R, k, pre, kinds = []) => {
    let p = from;
    pts.forEach((pos, index) => {
      const id = (kinds[index] === 'attr' ? attr : small)(`${pre}${index}`, pos, R, k);
      link(p, id);
      p = id;
    });
    link(p, to);
  };
  // a notable cluster: shape s around the notable at (cx, cy), turned by rot; returns its entry node
  const cluster = (pre, [cx, cy], s, rot, N, R, k) => {
    const n = put(`n_${slug(N.name)}`, [cx, cy], { name: N.name, stats: statsOf(N), region: k, kind: 'notable' }, 2);
    const P = (px, py) => [cx + px * Math.cos(rot) - py * Math.sin(rot), cy + px * Math.sin(rot) + py * Math.cos(rot)];
    const ids = [];
    if (s === 'wheel') {
      for (let q = 0; q < 4; q++) {
        ids.push((q === 2 ? attr : small)(`${pre}${q}`, P(Math.cos(q * 90 * D) * 48, Math.sin(q * 90 * D) * 48), R, k));
      }
      for (let q = 0; q < 4; q++) {
        link(ids[q], ids[(q + 1) % 4]);
      }
      link(ids[0], n);
      link(ids[2], n);
      return ids[0];
    }
    if (s === 'diamond') {
      ids.push(small(`${pre}0`, P(-62, 0), R, k), small(`${pre}1`, P(0, -36), R, k), small(`${pre}2`, P(0, 36), R, k));
      link(ids[0], ids[1]);
      link(ids[0], ids[2]);
      link(ids[1], n);
      link(ids[2], n);
      PASSIVES[n].x = Math.round(P(28, 0)[0]);
      PASSIVES[n].y = Math.round(P(28, 0)[1]);
      link(n, attr(`${pre}3`, P(72, 0), R, k));
      return ids[0];
    }
    if (s === 'triangle') {
      for (let q = 0; q < 3; q++) {
        ids.push(
          (q === 1 ? attr : small)(
            `${pre}${q}`,
            P(Math.cos((q * 120 + 180) * D) * 50, Math.sin((q * 120 + 180) * D) * 50),
            R,
            k,
          ),
        );
      }
      for (let q = 0; q < 3; q++) {
        link(ids[q], ids[(q + 1) % 3]);
        link(ids[q], n);
      }
      return ids[0];
    }
    if (s === 'arc') {
      for (let q = 0; q < 4; q++) {
        const t = (200 + q * 45) * D;
        ids.push((q === 3 ? attr : small)(`${pre}${q}`, P(Math.cos(t) * 56, Math.sin(t) * 56), R, k));
      }
      for (let q = 0; q < 3; q++) {
        link(ids[q], ids[q + 1]);
      }
      link(ids[1], n);
      link(ids[2], n);
      return ids[0];
    }
    // spiral: a curl of four into the notable
    for (let q = 0; q < 4; q++) {
      const t = (180 + q * 70) * D;
      const r = 66 - q * 11;
      ids.push((q === 3 ? attr : small)(`${pre}${q}`, P(Math.cos(t) * r, Math.sin(t) * r), R, k));
    }
    for (let q = 0; q < 3; q++) {
      link(ids[q], ids[q + 1]);
    }
    link(ids[3], n);
    return ids[0];
  };
  const SHAPES = ['wheel', 'diamond', 'triangle', 'arc', 'spiral', 'wheel'];
  REGIONS.forEach((region, index) => {
    const A = region.ang;
    const K = region.key;
    const notes = region.notes;
    // the road out of the medallion to the inner crossroads
    const e = small(`${K}_e`, at(A, MEDALLION + 30, 0), region, index);
    link('root', e);
    const h1 = put(`${K}_h1`, at(A, 330, 0), { name: 'Crossroads', stats: HUB, region: index, kind: 'hub' });
    chain(e, h1, [at(A, 252, 0)], region, index, `${K}_p`, ['attr']);
    // the fork to the two middle crossroads, and on to the outer one
    const h2L = put(`${K}_h2l`, at(A, 540, -15), { name: 'Crossroads', stats: HUB, region: index, kind: 'hub' });
    const h2R = put(`${K}_h2r`, at(A, 540, 15), { name: 'Crossroads', stats: HUB, region: index, kind: 'hub' });
    const h3 = put(`${K}_h3`, at(A, 760, 0), { name: 'Crossroads', stats: HUB, region: index, kind: 'hub' });
    chain(h1, h2L, [at(A, 405, -8), at(A, 470, -13)], region, index, `${K}_fl`, ['small', 'attr']);
    chain(h1, h2R, [at(A, 405, 8), at(A, 470, 13)], region, index, `${K}_fr`, ['small', 'attr']);
    chain(h2L, h3, [at(A, 615, -12), at(A, 690, -7)], region, index, `${K}_gl`, ['small', 'attr']);
    chain(h2R, h3, [at(A, 615, 12), at(A, 690, 7)], region, index, `${K}_gr`, ['small', 'attr']);
    // the keystone(s), beyond the outer crossroads
    region.keys.forEach((key, i) => {
      let da;
      if (region.keys.length === 1) {
        da = 0;
      } else if (i) {
        da = 7;
      } else {
        da = -7;
      }
      const ks = put(
        `k_${slug(key.name)}`,
        at(A, 925, da),
        { name: key.name, desc: key.desc, stats: statsOf(key), region: index, kind: 'keystone' },
        0,
      );
      chain(h3, ks, [at(A, 840, da * 0.6)], region, index, `${K}_k${i}`);
    });
    // the notable clusters in the gaps
    const C = [
      [at(A, 455, 0), h1, []],
      [at(A, 505, -22), `${K}_fl1`, [at(A, 450, -19)]],
      [at(A, 505, 22), `${K}_fr1`, [at(A, 450, 19)]],
      [at(A, 655, 0), `${K}_gl0`, []],
      [at(A, 850, -21), h2L, [at(A, 700, -19)]],
      [at(A, 850, 21), h2R, [at(A, 700, 19)]],
    ];
    notes.forEach((note, j) => {
      if (j > 5) return;
      const [pos, from, via] = C[j];
      const rot = (A + [90, 0, 180, 90, -20, 20][j]) * D;
      const entry = cluster(`${K}_c${j}`, pos, SHAPES[(j + index) % SHAPES.length], rot, note, region, index);
      if (via.length) chain(from, entry, via, region, index, `${K}_c${j}v`);
      else link(from, entry);
    });
    // the playstyle nodes: beyond the outer clusters (or off the fork where those are taken)
    const MP = [
      [at(A, 850, 21), h2R, [at(A, 700, 19)]],
      [at(A, 562, 0), h2L, []],
      [at(A, 1000, 27), null, []],
    ];
    const freeMP = notes.length > 5 ? MP.slice(1) : MP;
    let first = null;
    region.mech.forEach((M, i) => {
      const [pos, f0, via] = freeMP[i];
      const from = f0 || first;
      const m = put(
        `m_${slug(M.name)}`,
        pos,
        { name: M.name, desc: M.desc, stats: statsOf(M), region: index, kind: 'mech' },
        2,
      );
      first ||= m;
      if (via.length) chain(from, m, via, region, index, `${K}_m${i}v`);
      else link(from, m);
    });
  });
  // between neighbouring regions: an inner and an outer crossroads, each joined to both
  const F = FORTUNE;
  const FK = 6;
  REGIONS.forEach((region, index) => {
    const nb = REGIONS[(index + 1) % 6];
    const A = region.ang + 30;
    const K = `${region.key}_${nb.key}`;
    const b1 = put(`${K}_b1`, at(A, 390, 0), { name: 'Crossroads', stats: HUB, region: index, kind: 'hub' });
    chain(`${region.key}_h1`, b1, [at(A, 352, -21), at(A, 372, -11)], region, index, `${K}_ia`, ['small', 'attr']);
    chain(b1, `${nb.key}_h1`, [at(A, 372, 11), at(A, 352, 21)], nb, (index + 1) % 6, `${K}_ib`);
    const b2 = put(`${K}_b2`, at(A, 720, 0), { name: 'Crossroads', stats: HUB, region: (index + 1) % 6, kind: 'hub' });
    chain(`${region.key}_h2r`, b2, [at(A, 620, -9)], region, index, `${K}_oa`);
    chain(b2, `${nb.key}_h2l`, [at(A, 620, 9)], nb, (index + 1) % 6, `${K}_ob`, ['attr']);
    // Fortune, out between the regions beyond the outer crossroads: a cluster beyond every other one, its two playstyle
    // nodes and its keystone beyond the rest
    if (index % 2 === 0) {
      const j = index / 2;
      const entry = cluster(
        `fort_c${j}`,
        at(A, 880, 0),
        ['triangle', 'arc', 'diamond'][j],
        (A + 90) * D,
        F.notes[j],
        F,
        FK,
      );
      chain(b2, entry, [at(A, 795, 0)], F, FK, `fort_c${j}v`);
    } else {
      const j = (index - 1) / 2;
      const M = j < 2 ? F.mech[j] : F.keys[0];
      const id = j < 2 ? `m_${slug(M.name)}` : `k_${slug(M.name)}`;
      put(
        id,
        at(A, j < 2 ? 860 : 900, 0),
        { name: M.name, desc: M.desc, stats: statsOf(M), region: FK, kind: j < 2 ? 'mech' : 'keystone' },
        0,
      );
      chain(b2, id, [at(A, j < 2 ? 795 : 810, 0)], F, FK, `fort_x${j}`);
    }
  });
}

export const TREE_NODES = Object.keys(PASSIVES).length;
export const regionOf = n => ALL_REGIONS[n?.region];

// what a node gives you: an attribute node gives +3 to the attribute you picked for it (or its region's)
export const nodeStats = (id, pick) => {
  const passive = PASSIVES[id];
  if (!passive) return {};
  return passive.kind === 'attr' ? { [pick || passive.attr]: ATTR_PICK } : passive.stats;
};

// `id` may come from a player's message, or an old save: a list of one id would read as that id, but count as a node
// of its own each time it is taken.
export const isPassive = id => typeof id === 'string' && Object.hasOwn(PASSIVES, id);

export const canAllocate = (have, id) =>
  !have.has(id) && isPassive(id) && PASSIVES[id].links.some(link => have.has(link));

// the shortest way from what you have to a node: the nodes you'd take, in order (empty if you have it; null if
// unreachable)
export function routeTo(have, id) {
  if (!PASSIVES[id] || have.has(id)) return have.has(id) ? [] : null;
  const prev = new Map();
  const q = [];
  for (const h of have) {
    prev.set(h, null);
    q.push(h);
  }
  for (let index = 0; index < q.length; index++) {
    const c = q[index];
    if (c === id) break;
    for (const link of PASSIVES[c].links) {
      if (!prev.has(link)) {
        prev.set(link, c);
        q.push(link);
      }
    }
  }
  if (!prev.has(id)) return null;
  const path = [];
  for (let c = id; c != null && !have.has(c); c = prev.get(c)) {
    path.unshift(c);
  }
  return path;
}

// can a node be given back? Only if everything else you have still joins the medallion without it
export function canRefund(have, id) {
  if (id === 'root' || !have.has(id)) return false;
  const seen = new Set(['root']);
  const q = ['root'];
  for (let index = 0; index < q.length; index++) {
    for (const link of PASSIVES[q[index]].links) {
      if (link !== id && have.has(link) && !seen.has(link)) {
        seen.add(link);
        q.push(link);
      }
    }
  }
  return seen.size === have.size - 1;
}

// gold for giving back one node (in town)
export const refundCost = p => 5 * p.level;
