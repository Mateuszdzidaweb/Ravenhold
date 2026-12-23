// Every active skill, by id. In the paths' files a skill has:
//   path            the level it is picked at
//   kind            single (needs an enemy), cone, multishot, barrage and pierce (arrows at an enemy), selfAoe,
//                   groundAoe (at a spot), fissure (a crack towards an enemy), charge, leap, vault, zone (stays on the
//                   ground), orb, or buff
//   mana, cd        its cost, and its cooldown in seconds; without one it is used at attack speed
//   mult, per       its damage in weapon damages at power 1, and more for each step of power (ranks.js)
//   windup, delay   seconds before the blow falls, and before what falls from the sky lands
//   radius, range, reach, len, width   metres;  cone: half the fan's angle;  rPer: more radius for each step of power
//   arrows, hits, splash, pulses, gap, share   how a hit is split; the shares are of the hit
//   imbue           what each hit does to the enemy, chances in percent: `imbue` in shared/sim/combat/on-hit.js
//   stun, snare, execute, leech   what else a hit does
//   buff, dur       the stats it gives (../stats/text.js), and for how long; `per` makes them stronger by that share
//   zone, after     what it leaves on the ground: k its kind, r metres, dur and tick seconds
//   erupt, shocks, wave   the ground bursts again; how fast Spire Wave's spikes run out, in metres a second
// Its class, element (`el`), level (`req`) and place in the tree (`tier`, `col`) are added here.
import { FIRE } from './archer/fire.js';
import { FROST } from './archer/frost.js';
import { LIGHTNING } from './archer/lightning.js';
import { POISON } from './archer/poison.js';
import { PATH_LEVELS, pathEls } from './paths.js';
import { HEAVY_STRIKE, POWER_SHOT } from './roots.js';
import { BULWARK } from './warrior/bulwark.js';
import { EARTHBREAKER } from './warrior/earthbreaker.js';
import { FURY } from './warrior/fury.js';

export const ACTIVE = Object.fromEntries([
  ['heavy', rootSkill('warrior', HEAVY_STRIKE)],
  ...pathSkills('warrior', 'bulwark', BULWARK),
  ...pathSkills('warrior', 'fury', FURY),
  ...pathSkills('warrior', 'quake', EARTHBREAKER),
  ['power', rootSkill('archer', POWER_SHOT)],
  ...archerSkills(),
]);

function rootSkill(cls, skill) {
  return { cls, ...skill, req: 1, tier: 0, col: 0 };
}

function pathSkills(cls, path, skills) {
  return Object.entries(skills).map(([id, skill]) => {
    const place = { req: skill.path, tier: PATH_LEVELS.indexOf(skill.path) + 1, col: pathEls(cls).indexOf(path) };
    return [id, { cls, el: path, ...skill, ...place }];
  });
}

// Level by level, the elements side by side.
function archerSkills() {
  const skills = [
    ...pathSkills('archer', 'fire', FIRE),
    ...pathSkills('archer', 'lightning', LIGHTNING),
    ...pathSkills('archer', 'poison', POISON),
    ...pathSkills('archer', 'frost', FROST),
  ];
  return skills.sort(([, a], [, b]) => a.path - b.path);
}

// Where it is aimed: at a spot on the ground, at yourself or at an enemy. The page sends it and the server expects it.
export function aimOf(id) {
  const kind = ACTIVE[id]?.kind;
  if (['groundAoe', 'leap', 'zone', 'vault'].includes(kind)) return 'ground';
  return ['selfAoe', 'buff'].includes(kind) ? 'self' : 'enemy';
}
