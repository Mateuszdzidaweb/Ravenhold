// What a skill's gems change together: one object with every key a gem can set, which the simulation and the tooltips
// read. Where each is used: shared/sim/combat/, skill-use.js first.
import { GEMS } from './all.js';
import { gemLive } from './in-play.js';
import { gemId } from './items.js';

// A skill without gems.
export const NO_GEMS = Object.freeze({
  dmg: 1,
  mana: 1,
  cd: 1,
  cast: 1,
  area: 1,
  proj: 0,
  twin: 0,
  status: 1,
  zoneDur: 1,
  low: 0,
  full: 0,
  leech: 0,
  nth: 0,
  echo: 0,
  frenzy: 0,
  sunder: 0,
  concussion: 0,
  aftershock: 0,
  widearc: 0,
  shockwave: 0,
  cyclone: 0,
  headsman: 0,
  headsmanMp: 0,
  trample: 0,
  trampleStun: 0,
  counter: 0,
  faultLen: 0,
  deepTremor: 0,
  magma: 0,
  impale: 0,
  cataclysm: 0,
  shape: null,
  len: 0,
  pierceRest: 0,
  cull: 0,
  waves: 0,
  share: 0,
  salvo: 0,
  chain: 0,
  chainShare: 0,
  charge: 0,
  blast: 0,
  blastR: 0,
  potency: 0,
  tempoCd: 0,
  tempoRamp: 0,
  tether: 0,
  mantle: 0,
  shower: 0,
  showerShare: 0,
  comet: 0,
  vortex: 0,
  miasma: 0,
  shatter: 0,
  wildfire: 0,
  overload: 0,
  rot: 0,
  cluster: 0,
  clusterShare: 0,
  singularity: 0,
  minefield: 0,
  mineShare: 0,
  beacon: 0,
  ret: 0,
  fuse: 0,
  ballista: 0,
  snare: 0,
  downpour: 0,
});

const MULTIPLIED = new Set(['dmg', 'mana', 'cd', 'cast', 'area', 'status', 'zoneDur']);

// Of these there is one a skill: the last gem's counts.
const REPLACED = new Set(['shape', 'len', 'pierceRest', 'waves', 'share', 'salvo', 'chainShare', 'blastR']);

// `gems`: a skill's sockets, null where one is empty.
export function gemMods(gems, skillId) {
  if (!gems?.some(Boolean)) return NO_GEMS;
  const total = { ...NO_GEMS };
  for (const gem of gems) {
    const id = gemId(gem);
    if (!gemLive(id)) continue;
    for (const [key, value] of Object.entries(GEMS[id].mods(gem.g || 1, skillId))) {
      total[key] = combine(key, total[key], value);
    }
  }
  return total;
}

function combine(key, before, value) {
  if (MULTIPLIED.has(key)) return before * value;
  if (REPLACED.has(key)) return value;
  // every 2nd cast is better than every 4th
  if (key === 'nth') return before ? Math.min(before, value) : value;
  return before + value;
}
