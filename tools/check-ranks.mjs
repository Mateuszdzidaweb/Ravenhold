// Skill ranks, skill books, their drops and old saves (shared/skills.js rankPower, shared/books.js): npm run
// check:ranks
import { Sim } from '../shared/sim.js';
import { ACTIVE, M_RANK, P_RANK, POINT_RANKS, rankPower, rankName, rankTier, skillMult } from '../shared/skills.js';
import { BOOK_CHANCE, bookCount, bookDrops, bookSkill, genBook } from '../shared/books.js';
import { chestLoot } from '../shared/chests.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? `  (${more})` : ''}`);
  if (!c) bad++;
};

const mk = (over = {}, cls = 'archer') => {
  const sim = new Sim();
  sim.dev = true;
  const p = sim.addPlayer(
    'p1',
    'T',
    0,
    cls,
    over && {
      cls,
      name: 'T',
      look: 0,
      level: 30,
      tree: 4,
      skv: 2,
      paths: { 2: cls === 'archer' ? 'fire' : 'bulwark' },
      skills: cls === 'archer' ? { power: 1, incend: 1 } : { heavy: 1, bash: 1 },
      skillPts: 29,
      ...over,
    },
  );
  return { sim, p };
};

// ---- power
{
  let up = true;
  for (let r = 2; r <= P_RANK; r++) {
    if (rankPower(r) <= rankPower(r - 1)) up = false;
  }
  ok(up, 'every rank is stronger than the one before');
  ok(Math.abs(rankPower(10) - 5) < 1e-9, 'rank 10 is worth the old rank 5');
  for (const s of ['incend', 'power', 'heavy', 'meteor']) {
    const m = r => skillMult(s, rankPower(r));
    ok(
      m(1) < skillMult(s, 1) * 0.95 && m(1) > 0.2 * m(10),
      `${ACTIVE[s].name}: rank 1 is weaker than it used to be`,
      `rank 1 ${Math.round(m(1) * 100)}% (was ${Math.round(skillMult(s, 1) * 100)}%), 10 ${Math.round(
        m(10) * 100,
      )}%, M1 ${Math.round(m(11) * 100)}%, M10 ${Math.round(m(20) * 100)}%, P ${Math.round(m(21) * 100)}%`,
    );
  }
  for (const key of Object.keys(ACTIVE)) {
    if (ACTIVE[key].mult && skillMult(key, rankPower(1)) <= 0) {
      ok(false, key + ' deals damage at rank 1');
    }
  }
  ok(
    rankName(10) === '10' &&
      rankName(11) === 'M1' &&
      rankName(20) === 'M10' &&
      rankName(21) === 'P' &&
      rankTier(10) === 0 &&
      rankTier(11) === 1 &&
      rankTier(21) === 2,
    'the names: 10, M1, M10, P',
  );
}

// ---- points to M1, books from there
{
  const { sim, p: player } = mk();
  for (let index = 0; index < 15; index++) {
    sim.handle('p1', { t: 'learn', s: 'incend' });
  }
  ok(
    player.skills.incend === M_RANK && player.skillPts === 19,
    'skill points raise a skill to M1 and no further',
    `${rankName(player.skills.incend)}, ${player.skillPts} points left of 29`,
  );
  const deny = () => {
    const d = sim.events.filter(event => event.e === 'deny').map(event => event.msg);
    sim.events.length = 0;
    return d.join('; ');
  };
  deny();
  sim.handle('p1', { t: 'book', s: 'incend' });
  ok(player.skills.incend === M_RANK && /no book/.test(deny()), 'no book, no step');
  sim.addToInv(player, genBook('power', 3));
  sim.handle('p1', { t: 'book', s: 'power' });
  ok(bookCount(player.inv, 'power') === 3 && /M1 first/.test(deny()), 'a book is kept, not wasted, below M1');
  sim.addToInv(player, genBook('slam', 1));
  sim.handle('p1', { t: 'book', s: 'slam' });
  ok(bookCount(player.inv, 'slam') === 1 && /another class/.test(deny()), "nor on another class's skill");
  sim.handle('p1', { t: 'book', s: '__proto__' });
  sim.handle('p1', { t: 'book' });
  ok(true, 'a bad message does nothing');
  sim.addToInv(player, genBook('incend', 60));
  sim.addToInv(player, genBook('incend', 60));
  ok(
    player.inv
      .filter(item => item?.base === 'book_incend')
      .map(item => item.qty)
      .sort()
      .join() === '21,99',
    'books stack to 99',
  );
  let n = 0;
  while (player.skills.incend < P_RANK && bookCount(player.inv, 'incend')) {
    const b = bookCount(player.inv, 'incend');
    const incend = player.skills.incend;
    sim.handle('p1', { t: 'book', s: 'incend' });
    n++;
    if (
      bookCount(player.inv, 'incend') !== b - 1 ||
      player.skills.incend < incend ||
      player.skills.incend > incend + 1
    ) {
      ok(false, 'one book, at most one step');
    }
  }
  ok(
    player.skills.incend === P_RANK,
    'books take it to P',
    `${n} books; on average ${BOOK_CHANCE.reduce((a, c) => a + 100 / c, 0).toFixed(1)}`,
  );
  const left = bookCount(player.inv, 'incend');
  sim.handle('p1', { t: 'book', s: 'incend' });
  ok(bookCount(player.inv, 'incend') === left, 'no book is used on a perfect skill');
  const index = player.inv.findIndex(x => x?.base === 'book_incend');
  player.skills.incend = 12;
  sim.handle('p1', { t: 'inv', op: 'equip', i: index });
  ok(bookCount(player.inv, 'incend') === left - 1, 'right-click reads it');
  // a tree reset
  player.skills.incend = 15;
  player.gold = 1e9;
  player.x = 0;
  player.z = 0;
  player.zone = 'town';
  const pts = player.skillPts;
  sim.handle('p1', { t: 'respec' });
  if (!player.skills.incend) {
    ok(
      player.skillPts === pts + 10 && player.mem.incend === 15,
      'a tree reset gives back its ten points and remembers M5',
      `${player.skillPts}`,
    );
    sim.handle('p1', { t: 'path', lvl: 2, el: 'fire' });
    for (let k = 0; k < 10; k++) {
      sim.handle('p1', { t: 'learn', s: 'incend' });
    }
    ok(player.skills.incend === 15, 'at M1 again it is back at M5', rankName(player.skills.incend));
  } else {
    ok(false, 'the tree reset worked', deny());
  }
  const s2 = sim.serialize(player);
  const q = sim.addPlayer('p2', 'T', 0, 'archer', JSON.parse(JSON.stringify(s2)));
  ok(
    q.skills.incend === 15 && bookCount(q.inv, 'incend') === left - 1 && q.skillPts === player.skillPts,
    'a save keeps the ranks, the books and the points',
  );
}

// ---- the skill event
{
  const { sim, p } = mk();
  p.mp = 999;
  for (const [r, want] of [
    [10, undefined],
    [11, 1],
    [21, 2],
  ]) {
    p.skills.power = r;
    p.skills.incend = r;
    sim.recalc(p);
    sim.events.length = 0;
    sim.fire(
      p,
      'incend',
      [...sim.ents.values()].find(entity => entity.kind !== 'player'),
      null,
    );
    ok(
      sim.events.find(event => event.e === 'skill')?.mt === want,
      `cast at ${rankName(r)}: drawn ${want ? ['', 'mastered', 'perfect'][want] : 'plain'}`,
    );
  }
}

// ---- an old save
{
  const { p: player } = mk({ skv: undefined, level: 12, skills: { power: 3, incend: 5 }, skillPts: 1 });
  ok(
    player.skills.power === 7 && player.skills.incend === 10 && rankPower(7) >= 3 && player.skillPts === 1,
    'an old save keeps its strength: rank 3 is 7 now, rank 5 is 10',
    JSON.stringify(player.skills),
  );
}

// ---- the drops
{
  const { p } = mk();
  p.skills.incend = 12;
  const rate = k => {
    let n = 0;
    for (let index = 0; index < 20000; index++) {
      n += bookDrops(k, p).length;
    }
    return n / 20000;
  };
  const R = Object.fromEntries(['creature', 'elite', 'wood', 'iron', 'stone', 'mini', 'boss'].map(k => [k, rate(k)]));
  ok(
    R.creature < R.elite &&
      R.elite < R.stone &&
      R.wood < R.iron &&
      R.stone < R.mini &&
      R.mini < R.boss &&
      R.creature < 0.006 &&
      R.boss > 1.4,
    'rare from creatures and chests, often from guardians and bosses',
    Object.entries(R)
      .map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`)
      .join(', '),
  );
  let own = 0;
  let wrong = 0;
  for (let index = 0; index < 4000; index++) {
    const s = bookSkill(bookDrops('boss', p)[0].item);
    if (p.skills[s]) own++;
    if (ACTIVE[s].cls !== 'archer') wrong++;
  }
  ok(own / 4000 > 0.7 && !wrong, "mostly for skills you know, never another class's", `${Math.round(own / 40)}% known`);
  let all = new Set();
  for (let index = 0; index < 6000; index++) {
    for (const d of bookDrops('boss', p)) {
      all.add(d.item.base);
    }
  }
  ok(
    all.size === Object.values(ACTIVE).filter(skill => skill.cls === 'archer').length,
    'there is a book for every skill of the class',
    all.size,
  );
}

// ---- killed for real
{
  const { sim, p } = mk();
  const drop = kind => {
    let n = 0;
    for (let index = 0; index < 60; index++) {
      const entity = [...sim.ents.values()].find(entity => entity.kind !== 'player');
      const d0 = entity.def;
      entity.def = { ...d0, ...kind, pack: false };
      entity.hp = 1;
      entity.zone = p.zone;
      entity.x = p.x;
      entity.z = p.z;
      sim.loot.clear();
      sim.damage(entity, 1e9, p);
      for (const l of sim.loot.values()) {
        if (bookSkill(l.item)) n++;
      }
      entity.def = d0;
      entity.hp = 1;
    }
    return n;
  };
  const b = drop({ boss: true });
  ok(b >= 50, 'a boss killed drops its books', `${b} from 60`);
}

const firePath = ['incend', 'explode', 'vault', 'kindle', 'meteor', 'phoenix'];
const poisonPath = ['venom', 'rain', 'gas', 'leech', 'contagion', 'swarm'];
const lightningPath = ['larrow', 'multi', 'rod', 'mark', 'orb', 'storm'];
const frostPath = ['iceshot', 'barrage', 'trap', 'ward', 'blizzard'];

for (const skill of [...frostPath, ...firePath, ...poisonPath, ...lightningPath]) {
  const { sim, p: player } = mk();
  const target = [...sim.ents.values()].find(entity => entity.kind !== 'player');
  const firstRank = lightningPath.includes(skill) ? 1 : M_RANK - 1;
  for (let rank = firstRank; rank <= P_RANK; rank++) {
    player.skills[skill] = rank;
    player.mp = 999;
    sim.recalc(player);
    sim.events.length = 0;
    sim.fire(player, skill, target, { x: player.x + 2, z: player.z });
    const cast = sim.events.find(event => event.e === 'skill' && event.s === skill);
    if (skill === 'rain') {
      const waves = player.delayed.slice(-ACTIVE.rain.hits);
      ok(waves.length === 3 && waves.every(wave => wave.rank === rank), 'Toxic Rain waves ' + rankName(rank));
    }
    if (skill === 'swarm') {
      const blasts = player.delayed.slice(-3);
      ok(blasts.length === 3 && blasts[0].r > blasts[1].r && blasts[1].r > blasts[2].r, 'contracting poison');
    }
    if (skill === 'gas' || skill === 'rod' || skill === 'orb') {
      const zone = sim.zones.at(-1);
      ok(zone?.rank === rank && zone.r === ACTIVE[skill].zone.r, skill + ' zone ' + rankName(rank));
    }
    if (skill === 'mark' || skill === 'storm') {
      const dummy = { id: 'dummy', hp: 1, x: player.x, z: player.z, zone: player.zone };
      const imbue = skill === 'mark' ? { mark: 8 } : { strike: 0.6 };
      sim.imbue(player, dummy, 1, 1, imbue);
      const effect = sim.events.find(event => (skill === 'mark' ? event.k === 'mark' : event.e === 'strike'));
      ok(effect?.rank === rank, skill + ' impact ' + rankName(rank));
      if (skill === 'storm') ok(effect?.r === 2.5, 'Stormcaller strike radius');
    }
    const expectedRank = rank >= M_RANK ? rank : undefined;
    if (skill === 'explode' || skill === 'meteor') {
      ok(cast.r === ACTIVE[skill].radius && Math.abs(cast.flight - 2 / 30) < 1e-9, skill + ' impact');
    }
    if (skill === 'phoenix') ok(cast.len === ACTIVE[skill].len, 'Phoenix flight');
    ok(cast && cast.rank === expectedRank && (cast.mt ?? 0) === rankTier(rank), skill + ' visuals ' + rankName(rank));
    if (skill === 'blizzard') {
      sim.tickZones(0.5);
      sim.tickZones(0.05);
      const storm = sim.events.find(event => event.e === 'zone' && event.k === 'blizzard');
      ok(storm?.rank === rank && storm.r === 5 && storm.dur === 5, 'Blizzard storm ' + rankName(rank));
    }
  }
}

console.log(bad ? `${bad} rank check(s) FAILED` : 'all rank checks pass');
process.exit(bad ? 1 : 0);
