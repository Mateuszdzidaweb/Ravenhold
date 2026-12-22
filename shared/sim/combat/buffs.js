// Skills that strengthen the player for a while. `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { dist } from '../common.js';

export class BuffsPart {
  raiseBuff(use) {
    const { player, id, gems } = use;
    const buff = buffOf(use);
    const maxLifeBefore = player.maxHp;
    replaceBuff(player, buff);
    this.recalc(player);
    // Shield Wall: its extra life comes filled.
    const extraLife = player.maxHp - maxLifeBefore;
    if (extraLife > 0) player.hp = Math.min(player.maxHp, player.hp + extraLife);
    if (gems.beacon) this.shareBuff(use, buff);
    else this.rally(player, id, buff);
  }

  // A Beacon gem gives the buff to every ally near: the players the caster can't hurt.
  shareBuff({ player, id, gems }, buff) {
    const isAlly = other =>
      other !== player &&
      other.kind === 'player' &&
      other.hp > 0 &&
      other.zone === player.zone &&
      !this.canHurt(player, other) &&
      dist(player, other) <= gems.beacon;
    const allies = [...this.ents.values()].filter(isAlly);
    for (const ally of allies) {
      replaceBuff(ally, { ...buff, stats: { ...buff.stats }, from: player.id });
      this.recalc(ally);
    }
    this.events.push({ e: 'beacon', id: player.id, s: id, r: gems.beacon, to: allies.map(ally => ally.id) });
  }
}

// `t` and `d`: the seconds left, and in all.
function buffOf({ id, skill, rank, gems }) {
  const strength = 1 + skill.per * (rank - 1);
  const stats = {};
  for (const [stat, value] of Object.entries(skill.buff)) {
    stats[stat] = Math.round(value * strength);
  }
  const duration = skill.dur * gems.zoneDur;
  return { s: id, t: duration, d: duration, stats, imb: skill.imbue, ward: skill.ward, leech: skill.leech };
}

function replaceBuff(player, buff) {
  player.buffs = player.buffs.filter(({ s }) => s !== buff.s);
  player.buffs.push(buff);
}
