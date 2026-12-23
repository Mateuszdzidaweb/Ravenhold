// Test commands for the creatures round the player.
import { isCreature } from '../combat/damage.js';
import { dist } from '../maths.js';

const ENORMOUS = 1e9; // damage
const MOST_IN_PACK = 8;
const EMPTY_ROUND = 45; // metres

export const creatureCommands = {
  // Kills every creature near the player: r (metres). Clears a camp, for its chest.
  killnear(sim, player, { r: reach }) {
    const isNear = entity => entity.zone === player.zone && dist(entity, player) < (+reach || 8);
    kill(sim, player, entity => isCreature(entity) && isNear(entity));
  },

  // Kills every creature in the player's dungeon copy but the boss.
  clear(sim, player) {
    kill(sim, player, entity => isInCopy(entity, player) && !entity.def?.boss && entity.kind !== 'player');
  },

  // Kills the boss of the player's dungeon copy.
  boss(sim, player) {
    kill(sim, player, entity => isInCopy(entity, player) && entity.def?.boss);
  },

  // Gathers the creatures nearest to x, z there, hard to kill, to film skills on (tools/film-skills.mjs): n, k (only
  // this kind), slow (their speed), alone (the others round there are gone until a restart).
  pack(sim, player, { x, z, n: count, k: kind, slow: speed, alone: isAlone }) {
    const middle = { x: +x, z: +z };
    const others = [...sim.ents.values()].filter(
      entity => isCreature(entity) && entity.zone === player.zone && !entity.def?.stone,
    );
    const pack = others
      .filter(entity => entity.hp > 0 && (!kind || entity.kind === kind))
      .sort((a, b) => dist(a, middle) - dist(b, middle))
      .slice(0, Math.min(+count || 3, MOST_IN_PACK));
    if (isAlone) {
      const leaving = others.filter(entity => !pack.includes(entity) && dist(entity, middle) < EMPTY_ROUND);
      for (const { id } of leaving) sim.ents.delete(id);
    }
    pack.forEach((creature, index) => {
      placeInPack(creature, index, middle, player);
      if (speed) creature.def = { ...creature.def, speed: +speed };
    });
  },
};

const isInCopy = (entity, { dg }) => Boolean(entity.dg) && entity.dg === dg;

function kill(sim, player, isMeant) {
  for (const entity of [...sim.ents.values()]) {
    if (entity.hp > 0 && isMeant(entity)) sim.damage(entity, ENORMOUS, player);
  }
}

// In a spiral out from the middle, going for the player.
function placeInPack(creature, index, middle, player) {
  const angle = index * 2.4;
  const distance = index ? 1.3 + 0.25 * index : 0;
  Object.assign(creature, {
    x: middle.x + Math.sin(angle) * distance,
    z: middle.z + Math.cos(angle) * distance,
    home: { ...middle },
    hp: 1e6,
    maxHp: 1e6,
    fx: null,
    path: [],
    state: 'idle',
    aggro: player.id,
    returning: false,
    atkCd: 1.5,
    sk: { cd: 99, cast: null }, // no skill of its own
  });
}
