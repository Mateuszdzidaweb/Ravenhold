// npm run check:status — the statuses gear and lightning skills give: the chance-on-hit affixes (frzOnHit,
// ignOnHit, psnOnHit, shockOnHit), a Shock's stun and charged next hit, the frozen bonus and the ice breaking on a
// frozen kill. Headless, on a level-20 archer and plain creatures; prints a line per check and fails if any is wrong.
import { Sim } from '../shared/sim.js';
import { ACTIVE, PATH_LEVELS, TALENT } from '../shared/skills.js';
import { AFFIXES } from '../shared/items.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

const near = (a, b, tol = 0.001) => Math.abs(a - b) <= tol * Math.abs(b);
const sim = new Sim();
sim.scaleTo = () => {};
const paths = Object.fromEntries(PATH_LEVELS.map(pathLevel => [pathLevel, 'lightning']));

const p = sim.addPlayer('p1', 'T', 0, 'archer', {
  cls: 'archer',
  name: 'T',
  look: 0,
  level: 20,
  tree: 3,
  paths,
  skills: { power: 1, larrow: 10 },
});

p.mastery = [];
const tmpl = [...sim.ents.values()].find(entity => entity.kind !== 'player' && !entity.def.elite && !entity.def.boss);
for (const entity of sim.ents.values()) {
  if (entity.kind !== 'player') sim.ents.delete(entity.id);
}
let n = 0;

const foe = (o = {}) => {
  const e = {
    ...tmpl,
    id: 'f' + n++,
    hitQ: [],
    fx: null,
    path: [],
    x: p.x + 3,
    z: p.z,
    hp: 1e7,
    maxHp: 1e7,
    aggro: null,
    atkCd: 99,
    armor: 0,
    def: { ...tmpl.def, resist: null, ...o },
  };
  sim.ents.set(e.id, e);
  return e;
};

const clean = () => {
  for (const k of ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']) {
    p.S[k] = 0;
  }
  p.S.leg = null;
  p.S.statusDur = 0;
};

const hit = (t, amt = 100) => {
  const h0 = t.hp;
  sim.damage(t, amt, p, false, 'atk');
  return h0 - t.hp;
};

clean();

// the affixes exist, roll on offensive items only
for (const k of ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']) {
  ok(AFFIXES[k] && AFFIXES[k].pct, `affix ${k} exists`);
}

// frozen: TALENT.chill.frozenDmg more from every hit
{
  const t = foe();
  const base = hit(t);
  sim.freeze(t, 2, p);
  const fz = hit(t);
  ok(
    TALENT.chill.frozenDmg >= 50 && near(fz, base * (1 + TALENT.chill.frozenDmg / 100)),
    `a frozen enemy takes ${TALENT.chill.frozenDmg}% more`,
    `${base.toFixed(1)} -> ${fz.toFixed(1)}`,
  );
}

// a Shock: stuns, charges; the next hit is stronger and spends the charge; the one after has only the stack's bonus
{
  const t = foe();
  const base = hit(t);
  sim.events.length = 0;
  sim.shock(t, p, 1);
  ok(t.fx.stun > 0 && near(t.fx.stun, TALENT.shock.stun), 'a Shock stuns', `stun ${t.fx.stun}`);
  ok(
    t.fx.shock.next === true && sim.events.some(event => event.e === 'fx' && event.k === 'shock' && event.id === t.id),
    'a Shock charges the enemy and tells the client',
  );
  const a = hit(t);
  const b = hit(t);
  const stack = 1 + TALENT.shock.per / 100;
  ok(
    near(a, base * stack * (1 + TALENT.shock.next / 100)) && near(b, base * stack) && !t.fx.shock.next,
    `the next hit takes ${TALENT.shock.next}% more, once`,
    `${base.toFixed(1)} -> ${a.toFixed(1)} then ${b.toFixed(1)}`,
  );
  ok(
    sim.events.some(event => event.e === 'fx' && event.k === 'discharge' && event.id === t.id),
    'the charged hit tells the client (discharge)',
  );
  sim.shock(t, p, 1);
  ok(
    !t.fx.shock.next && t.fx.shock.n === 2,
    'a second Shock soon after stacks, but neither stuns nor charges (stun immunity)',
    `n ${t.fx.shock.n}`,
  );
  for (let index = 0; index < Math.ceil((TALENT.shock.stun + TALENT.stun.immune) / 0.05) + 2; index++) {
    sim.tickStatus(t, 0.05);
  }
  sim.shock(t, p, 1);
  ok(t.fx.shock.next && t.fx.stun > 0, 'once the immunity is over, a Shock stuns and charges again');
}

// an elite is stunned at most TALENT.stun.elite; something that doesn't move isn't stunned; a player is never stunned
// or charged by it
{
  const s = foe({ still: true });
  sim.shock(s, p, 1);
  ok(!(s.fx.stun > 0) && !s.fx.shock.next, 'nothing still is stunned or charged');
}

{
  const q = sim.addPlayer('p2', 'U', 0, 'archer', { cls: 'archer', name: 'U', look: 0, level: 20 });
  sim.shock(q, p, 1);
  ok(!(q.fx?.stun > 0) && !q.fx?.shock?.next && q.fx?.shock?.n === 1, 'a player takes the stack but no stun or charge');
  sim.ents.delete('p2');
}

// gear: each chance at 100% always applies its status, through procs on an ordinary hit
const proc = (k, test, what) => {
  clean();
  p.S[k] = 100;
  const t = foe();
  sim.procs(p, t, 100, 100, 'atk', false);
  ok(test(t), what);
  clean();
};

proc('frzOnHit', t => t.fx?.frz > 0, 'Freeze on Hit freezes');
proc('ignOnHit', t => t.fx?.ign, 'Ignite on Hit ignites');
proc('psnOnHit', t => t.fx?.psn?.length, 'Poison on Hit poisons');
proc('shockOnHit', t => t.fx?.shock?.next && t.fx.stun > 0, 'Shock on Hit shocks and stuns');

{
  clean();
  const t = foe();
  for (let index = 0; index < 200; index++) {
    sim.procs(p, t, 100, 100, 'atk', false);
  }
  ok(!t.fx || (!t.fx.frz && !t.fx.ign && !t.fx.psn && !t.fx.shock), 'no gear chances, no statuses from a plain hit');
}

// the lightning skills' chances (on the skill tables) and none on the rest
for (const s of ['larrow', 'rod', 'orb', 'storm', 'mark']) {
  ok(
    ACTIVE[s].imbue?.shock && ACTIVE[s].imbue.shockChance > 0 && ACTIVE[s].imbue.shockChance < 100,
    `${ACTIVE[s].name} has a chance to Shock`,
    `${ACTIVE[s].imbue?.shockChance}%`,
  );
}

{
  const t = foe();
  let hits = 0;
  for (let index = 0; index < 2000; index++) {
    t.fx = null;
    sim.imbue(p, t, 100, 100, ACTIVE.larrow.imbue, 1, 'larrow');
    if (t.fx?.shock) hits++;
  }
  ok(
    Math.abs((hits / 2000) * 100 - ACTIVE.larrow.imbue.shockChance) < 4,
    'Lightning Arrow shocks about as often as it says',
    `${(hits / 20).toFixed(1)}%`,
  );
}

// the warrior's ways: Fury burns, Earthbreaker Shocks, Bulwark stuns; each skill's chance as it says
{
  const rate = (im, test) => {
    const t = foe();
    let n = 0;
    for (let index = 0; index < 2000; index++) {
      t.fx = null;
      t.hp = t.maxHp;
      sim.imbue(p, t, 100, 100, im, 1, null);
      if (test(t)) n++;
    }
    sim.ents.delete(t.id);
    return n / 20;
  };
  for (const [k, test, what] of [
    ['cleave', t => t.fx?.ign, 'burns'],
    ['leap', t => t.fx?.ign, 'burns'],
    ['execute', t => t.fx?.ign, 'burns'],
    ['tremor', t => t.fx?.shock, 'Shocks'],
    ['spires', t => t.fx?.shock, 'Shocks'],
    ['titan', t => t.fx?.shock, 'Shocks'],
    ['wall', t => t.fx?.stun > 0, 'stuns'],
    ['riposte', t => t.fx?.stun > 0, 'stuns'],
  ]) {
    const imbue = ACTIVE[k].imbue;
    const want = imbue.ign ?? imbue.shockChance ?? imbue.stunChance ?? 100;
    const got = rate(imbue, test);
    ok(
      ACTIVE[k].cls === 'warrior' && Math.abs(got - want) < 4.5,
      `${ACTIVE[k].name} ${what} about ${want}% of the time`,
      `${got.toFixed(1)}%`,
    );
  }
}

{
  const t = foe();
  sim.imbue(p, t, 100, 100, { stun: 0.5, stunChance: 100 }, 1, null);
  ok(
    t.fx.stun > 0 && t.fx.stunImm <= 0.5 + TALENT.stun.chanceImm + 1e-9,
    'a chance-stun leaves only a short immunity (Shield Bash still lands after it)',
    `imm ${t.fx.stunImm}`,
  );
}

// killed while frozen: the ice breaks (an icebreak event where it stood); killed unfrozen: nothing
{
  const t = foe();
  t.hp = 50;
  sim.freeze(t, 2, p);
  sim.events.length = 0;
  hit(t, 500);
  ok(
    t.hp <= 0 && sim.events.some(event => event.e === 'icebreak' && event.id === t.id),
    'a frozen kill breaks the ice',
  );
}

{
  const t = foe();
  t.hp = 50;
  sim.events.length = 0;
  hit(t, 500);
  ok(t.hp <= 0 && !sim.events.some(event => event.e === 'icebreak'), 'an unfrozen kill does not');
}

console.log(bad ? `${bad} check(s) failed` : 'all status checks pass');
process.exit(bad ? 1 : 0);
