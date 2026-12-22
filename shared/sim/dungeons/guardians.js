// The glacier's three guardians. Each drops a Frost Rune, and the three runes open the Colossus Seal. How they fight is
// in ../bosses/. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { DUNGEONS } from '../../dungeon.js';
import { spotOf } from '../maths.js';
import { openGatesBy } from './gates.js';
import { getMembersInside, tellMembers } from './members.js';

export class GuardiansPart {
  // Someone picked a rune up: it counts for everyone in the copy.
  takeRune(player) {
    const copy = player.dg && this.dungeons.get(player.dg);
    if (!copy?.ob) return;
    const needed = DUNGEONS[copy.key].minis.length;
    copy.ob.runes = Math.min(needed, copy.ob.runes + 1);
    tellMembers(this, copy, { e: 'rune', n: copy.ob.runes, of: needed });
    getMembersInside(this, copy).forEach(member => this.dungeonProgress(member));
    if (copy.ob.runes >= needed) openGatesBy(this, copy, 'runes');
  }
}

export function spawnGuardians(sim, copy) {
  const level = copy.level + 1;
  for (const { id, kind, x, z, pillars } of DUNGEONS[copy.key].minis) {
    const spawn = { kind, x, z, lvl: [level, level], pack: `mini~${id}~${copy.id}` };
    const guardian = sim.spawnEnemy(spawn, copy.zone, copy.id);
    guardian.mini = id;
    guardian.home = { x, z };
    if (!pillars) continue;
    guardian.pillarSpots = pillars;
    guardian.pillars = pillars.map(spot => growPillar(sim, guardian, spot));
    guardian.shield = true;
  }
}

// The Crystal Matron's. Returns its id.
export function growPillar(sim, { level, zone, dg: copyId }, { x, z }) {
  const spawn = { kind: 'crystal_pillar', x, z, lvl: [level, level], pack: `pillar~${copyId}` };
  const pillar = sim.spawnEnemy(spawn, zone, copyId);
  pillar.minion = true;
  pillar.rot = 0;
  return pillar.id;
}

export function guardianDown(sim, copy, guardian) {
  const { minis: killed } = copy.ob;
  if (killed[guardian.mini]) return;
  killed[guardian.mini] = 1;
  shatterPillars(sim, guardian);
  const rune = { qi: 'Frost Rune', owner: copy.owner, dg: copy.id, rune: true };
  sim.dropLoot(copy.zone, guardian.x, guardian.z, rune);
  tellMembers(sim, copy, { e: 'minidown', name: guardian.name, ...spotOf(guardian) });
}

function shatterPillars(sim, guardian) {
  for (const id of guardian.pillars || []) {
    const pillar = sim.ents.get(id);
    if (pillar?.hp > 0) sim.damage(pillar, 1e9, null);
  }
  guardian.shield = false;
}
