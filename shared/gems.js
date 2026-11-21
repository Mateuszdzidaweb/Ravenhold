// Skill gems and gem sockets (20 Nov 2026, the user: "take inspiration from Path of Exile 2 and add skill gems": an item
// that adds a socket to a skill, two sockets at most, and twelve gems that boost a skill or change how it is used, a big
// part of a character's build, dropping rarely from creatures and from chests, Rift Stones and dungeon bosses).
//   Gem Socket I / II  bag items (slot 'socket', stackable): used on a skill in the Skills window, I opens its first socket,
//                      II its second (MAX_SOCKETS). Sockets belong to the skill and stay when it is reset.
//   gems               bag items (slot 'gem', one a cell) in three grades (g 1-3, GRADES: I, II, III; the area's level
//                      decides, gemGrade), socketed into a skill's open socket; each kind once per skill; taken out freely.
//   gemMods(list)      a skill's socketed gems folded into one modifier object the Sim reads (p.G[s]) and the client's
//                      tooltips use. Where each is applied: shared/sim/combat.js (fire, damage, imbue, spawnZone).
// Drops: GEM_DROP and gemDrops (shared/items.js rollLoot, shared/chests.js, shared/sim/dungeons.js).
export const MAX_SOCKETS = 2, SOCKET_STACK = 50, GRADES = ['I', 'II', 'III'], GEM_VALUE = [120, 400, 1200];
const by = (a, b, c) => g => [a, b, c][Math.max(1, Math.min(3, g | 0)) - 1];
const pct = v => Math.round(v * 100);
// mods: the keys of a modifier object (NO_GEMS has the neutral values); desc: the effect at a grade, for tooltips
export const GEMS = {
  brutality:   { name: 'Brutality', col: '#ff5a4a', glow: 0xd82a1a, w: 12, mod: by(0.3, 0.45, 0.6), mods: g => ({ dmg: 1 + by(0.3, 0.45, 0.6)(g), mana: 1.15 }),
                 desc: g => `+${pct(by(0.3, 0.45, 0.6)(g))}% damage. Costs 15% more mana.` },
  haste:       { name: 'Haste', col: '#ffd04a', glow: 0xd8a010, w: 11, mods: g => ({ cd: 1 - by(0.3, 0.4, 0.5)(g), cast: 1 - by(0.12, 0.16, 0.2)(g) }),
                 desc: g => `Cooldown ${pct(by(0.3, 0.4, 0.5)(g))}% shorter. A skill with no cooldown is cast ${pct(by(0.12, 0.16, 0.2)(g))}% faster.` },
  thrift:      { name: 'Thrift', col: '#4ad8c8', glow: 0x18a898, w: 11, mods: g => ({ mana: 1 - by(0.4, 0.55, 0.7)(g), dmg: 0.9 }),
                 desc: g => `Costs ${pct(by(0.4, 0.55, 0.7)(g))}% less mana. Deals 10% less damage.` },
  reach:       { name: 'Reach', col: '#ffa040', glow: 0xd87010, w: 10, mods: g => ({ area: 1 + by(0.35, 0.5, 0.7)(g) }),
                 desc: g => `Area and reach +${pct(by(0.35, 0.5, 0.7)(g))}%: blast and zone radius, shard reach, a line's length.` },
  multiply:    { name: 'Multiply', col: '#b48cff', glow: 0x7a4cff, w: 7, mods: g => ({ proj: by(1, 1, 2)(g), twin: by(0.5, 0.65, 0.8)(g) }),
                 desc: g => `+${by(1, 1, 2)(g)} arrow, leap, wave or zap for skills that have them. A single shot fires a second arrow for ${pct(by(0.5, 0.65, 0.8)(g))}% of its damage.` },
  lingering:   { name: 'Lingering', col: '#8ed048', glow: 0x48a818, w: 9, mods: g => ({ status: 1 + by(0.5, 0.75, 1)(g), zoneDur: 1 + by(0.3, 0.45, 0.6)(g) }),
                 desc: g => `Its burns, poisons, chills, freezes, Shocks and marks last ${pct(by(0.5, 0.75, 1)(g))}% longer; its zones and buffs ${pct(by(0.3, 0.45, 0.6)(g))}% longer.` },
  executioner: { name: 'Executioner', col: '#c82a3a', glow: 0x90101a, w: 9, mods: g => ({ low: by(0.4, 0.6, 0.8)(g) }),
                 desc: g => `+${pct(by(0.4, 0.6, 0.8)(g))}% damage to enemies below 35% life.` },
  ambush:      { name: 'Ambush', col: '#a8c8ff', glow: 0x5080e0, w: 9, mods: g => ({ full: by(0.35, 0.5, 0.7)(g) }),
                 desc: g => `+${pct(by(0.35, 0.5, 0.7)(g))}% damage to enemies at full life.` },
  siphon:      { name: 'Siphon', col: '#ff6a9a', glow: 0xd0205a, w: 7, mods: g => ({ leech: by(1.5, 2, 3)(g) }),
                 desc: g => `Each hit heals ${by(1.5, 2, 3)(g)}% of your maximum life (a third of that from bosses and guardians).` },
  overcharge:  { name: 'Overcharge', col: '#5ad2ff', glow: 0x1890d8, w: 7, mods: g => ({ nth: by(4, 3, 2)(g) }),
                 desc: g => `Every ${['', '', '2nd', '3rd', '4th'][by(4, 3, 2)(g)]} cast deals double damage.` },
  echo:        { name: 'Echo', col: '#c8a8ff', glow: 0x8a60e0, w: 6, mods: g => ({ echo: by(0.25, 0.37, 0.5)(g) }),
                 desc: g => `${pct(by(0.25, 0.37, 0.5)(g))}% chance the skill casts again by itself a moment later, for free.` },
  frenzy:      { name: 'Frenzy', col: '#ff7a2a', glow: 0xd84a08, w: 8, mods: g => ({ frenzy: by(4, 5, 6)(g) }),
                 desc: g => `Each cast gives +${by(4, 5, 6)(g)}% attack speed for 4 s, stacking up to 5 times.` },
};
export const FRENZY = { dur: 4, max: 5 }, ECHO_DELAY = 0.35, LOW_LIFE = 0.35;
export const NO_GEMS = Object.freeze({ dmg: 1, mana: 1, cd: 1, cast: 1, area: 1, proj: 0, twin: 0, status: 1, zoneDur: 1, low: 0, full: 0, leech: 0, nth: 0, echo: 0, frenzy: 0 });
// a skill's socketed gems (an array with nulls) folded into one modifier object: multipliers multiply, the rest add
export function gemMods(list) {
  if (!list?.some(Boolean)) return NO_GEMS;
  const G = { ...NO_GEMS };
  for (const it of list) { const D = it && GEMS[gemId(it)]; if (!D) continue; const M = D.mods(it.g || 1);
    for (const [k, v] of Object.entries(M)) if (k === 'dmg' || k === 'mana' || k === 'cd' || k === 'cast' || k === 'area' || k === 'status' || k === 'zoneDur') G[k] *= v; else if (k === 'nth') G[k] = G[k] ? Math.min(G[k], v) : v; else G[k] += v; }
  return G;
}
export const gemId = it => it?.slot === 'gem' && it.base?.startsWith('gem_') ? it.base.slice(4) : null;
export const isGem = it => !!gemId(it) && !!GEMS[gemId(it)];
export const isSocketItem = it => it?.slot === 'socket' && (it.base === 'socket1' || it.base === 'socket2');
export const gemDesc = it => { const D = GEMS[gemId(it)]; return D ? D.desc(it.g || 1) : ''; };
export const gemGradeName = it => GRADES[Math.max(1, Math.min(3, it?.g | 0)) - 1];
let uidN = 0; const uid = () => 'g' + Date.now().toString(36) + (uidN++).toString(36);
export const genGem = (id, g = 1) => { const D = GEMS[id]; if (!D) return null; g = Math.max(1, Math.min(3, g | 0));
  return { uid: uid(), base: 'gem_' + id, slot: 'gem', cls: 'any', name: `${D.name} Gem`, rarity: g, lvl: 1, g, qty: 1, stats: {}, mods: {}, value: GEM_VALUE[g - 1] }; };
export const SOCKETS = { socket1: { name: 'Gem Socket I', col: '#c8ccd4', glow: 0x8090a0, desc: "Opens a skill's first gem socket. Use it in the Skills window." }, socket2: { name: 'Gem Socket II', col: '#d8b060', glow: 0xa07820, desc: "Opens a skill's second gem socket (it needs the first). Use it in the Skills window." } };
export const genSocket = (n, qty = 1) => ({ uid: uid(), base: 'socket' + n, slot: 'socket', cls: 'any', name: SOCKETS['socket' + n].name, rarity: 0, lvl: 1, qty: Math.max(1, Math.min(qty | 0, SOCKET_STACK)), stats: {}, mods: {}, value: 0 });
export const pickGem = () => { let r = Math.random() * Object.values(GEMS).reduce((a, D) => a + D.w, 0); for (const [k, D] of Object.entries(GEMS)) if ((r -= D.w) <= 0) return k; return 'brutality'; };
// a dropped gem's grade: by the level it drops at, a step up (boost) from guardians and bosses
export function gemGrade(ilvl, boost = 0) {
  const r = Math.random(), g = ilvl < 12 ? 1 : ilvl < 25 ? (r < 0.35 ? 2 : 1) : r < 0.25 ? 3 : r < 0.7 ? 2 : 1;
  return Math.min(3, g + boost);
}
// what drops where: a gem's chance (bosses: always, and a second), the sockets' chances, a grade step up
export const GEM_DROP = {
  creature: { gem: 0.006, s1: 0.004, s2: 0 }, elite: { gem: 0.03, s1: 0.02, s2: 0.008 },
  wood: { gem: 0.04, s1: 0.03, s2: 0 }, iron: { gem: 0.1, s1: 0.08, s2: 0.02 },
  stone: { gem: 0.35, s1: 0.4, s2: 0.1 }, mini: { gem: 0.6, s1: 0.5, s2: 0.2, boost: 1 }, boss: { gem: 1, gem2: 0.35, s1: 1, s2: 0.5, boost: 1 },
};
export function gemDrops(kind, ilvl) {
  const T = GEM_DROP[kind]; if (!T) return []; const out = [];
  if (Math.random() < T.gem) out.push({ item: genGem(pickGem(), gemGrade(ilvl, T.boost || 0)) });
  if (T.gem2 && Math.random() < T.gem2) out.push({ item: genGem(pickGem(), gemGrade(ilvl, T.boost || 0)) });
  if (Math.random() < T.s1) out.push({ item: genSocket(1) });
  if (T.s2 && Math.random() < T.s2) out.push({ item: genSocket(2) });
  return out;
}
// A dev server's test stock (21 Nov 2026, the user: "add them to the NPC that sells potions for 10 gold so I can just buy
// what I want for testing"): on a RAVENHOLD_DEV=1 server Mira the Herbalist also sells both sockets and every gem in every
// grade, DEV_PRICE gold each, listed after her six bottles (shared/sim/items.js buy; the client lists them when the
// welcome message says dev). buyPrice (shared/items.js) is DEV_PRICE for gems and sockets: no real shop sells them.
export const DEV_PRICE = 10;
export const devStock = () => [genSocket(1), genSocket(2), ...Object.keys(GEMS).flatMap(id => [1, 2, 3].map(g => genGem(id, g)))];
