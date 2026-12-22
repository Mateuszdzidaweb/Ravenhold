// A player presses a skill's key: can they pay for it, and what do they aim it at? Some skills go off at once
// (fire.js); for the others the player first walks into reach (tickPlayer in shared/sim.js). Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { ACTIVE, aimOf } from '../../skills.js';

const SEEK_BEYOND = 2; // metres past its reach a skill used without a target looks for one
const FISSURE_REACH = 0.7; // of its length

export class CastingPart {
  // `message`: { s: the skill, id: an enemy, x, z: a spot }, from the client.
  cast(player, message) {
    const id = message.s;
    const skill = ACTIVE[id];
    if (!skill || !player.skills[id] || player.cds[id] > 0) return;
    if (!this.canPay(player, skill)) {
      this.events.push({ e: 'nomana', id: player.id });
      return;
    }
    dropOrders(player);
    const aim = aimOf(id);
    if (aim === 'self') this.fire(player, id, null, null);
    else if (aim === 'ground') this.castAtGround(player, id, message);
    else this.castAtEnemy(player, id, message);
  }

  // Blood Magic (passive tree) pays in life, but never the last of it.
  canPay(player, skill) {
    if (this.serpent(player)) return true;
    const cost = skill.mana * (player.S.manaCost ?? 1);
    return player.S.bloodMagic ? player.hp > cost : player.mp >= cost;
  }

  castAtGround(player, id, message) {
    const skill = ACTIVE[id];
    // A Mantle gem's Blizzard: round the archer, wherever they aimed.
    if (skill.kind === 'zone' && player.G?.[id]?.mantle) {
      this.fire(player, id, null, { x: player.x, z: player.z });
      return;
    }
    const spot = this.aimedSpot(player, skill, message);
    if (!spot) {
      this.denyTarget(player);
    } else if (skill.kind === 'vault') {
      this.fire(player, id, null, withinReach(player, spot, skill.range));
    } else {
      player.skill = id;
      player.skillPos = spot;
    }
  }

  // Without a spot, where their enemy stands.
  aimedSpot(player, skill, message) {
    const x = Number(message.x);
    const z = Number(message.z);
    if (Number.isFinite(x) && Number.isFinite(z)) return { x, z };
    const enemy = this.aimedEnemy(player, message, skill.range);
    return enemy && { x: enemy.x, z: enemy.z };
  }

  castAtEnemy(player, id, message) {
    const enemy = this.aimedEnemy(player, message, this.skillRange(player, id));
    if (!enemy) {
      this.denyTarget(player);
      return;
    }
    player.skill = id;
    player.target = enemy.id;
    player.repathT = 0;
  }

  // The one they chose or fought last, else the nearest that is fighting.
  aimedEnemy(player, message, range) {
    const chosen = this.ents.get(message.id || player.lastTarget);
    return this.canHurt(player, chosen) ? chosen : this.nearestFoe(player, range + SEEK_BEYOND);
  }

  denyTarget(player) {
    this.events.push({ e: 'deny', id: player.id, msg: 'No target' });
  }

  // How near the player walks before using it.
  skillRange(player, id) {
    const skill = ACTIVE[id];
    if (aimOf(id) === 'ground' || skill.kind === 'charge') return skill.range;
    if (skill.kind === 'fissure') return skill.len * FISSURE_REACH;
    return player.S.range;
  }
}

function dropOrders(player) {
  player.target = null;
  player.skill = null;
  player.skillPos = null;
  player.portal = null;
  player.pickup = null;
}

function withinReach(player, spot, range) {
  const dx = spot.x - player.x;
  const dz = spot.z - player.z;
  const share = Math.min(1, range / (Math.hypot(dx, dz) || 1));
  return { x: player.x + dx * share, z: player.z + dz * share };
}
