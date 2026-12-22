// The gems that count or change uses of a skill: Overcharge, Echo, Frenzy and Tempo. `use`: see skill-use.js. Part of
// the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { ECHO_DELAY, FRENZY, TEMPO } from '../../gems.js';
import { ACTIVE, aimOf } from '../../skills.js';

const OVERCHARGE = 2; // times the damage

export class UseGemsPart {
  // Returns whether an Overcharge gem doubled this use.
  workUseGems(use) {
    const { player, id, skill, gems } = use;
    const isOvercharged = gems.nth > 0 && isNthUse(player, id, gems.nth);
    if (isOvercharged) use.power *= OVERCHARGE;
    if (gems.echo) queueEcho(use);
    if (gems.frenzy) this.stackFrenzy(player, gems.frenzy);
    if (gems.tempoRamp && !skill.cd) use.power *= 1 + gems.tempoRamp * (this.countTempo(player, id) - 1);
    shortenCooldowns(player, id);
    return isOvercharged;
  }

  // Each use adds attack speed, up to a limit.
  stackFrenzy(player, attackSpeed) {
    const running = player.buffs.find(buff => buff.s === 'frenzy');
    if (running) {
      running.n = Math.min(FRENZY.max, running.n + 1);
      running.t = FRENZY.dur;
      running.stats.asPct = attackSpeed * running.n;
    } else {
      player.buffs.push({ s: 'frenzy', t: FRENZY.dur, n: 1, stats: { asPct: attackSpeed } });
    }
    this.recalc(player);
  }

  // Tempo on a skill without a cooldown: how many times in a row it has been used.
  countTempo(player, id) {
    player.tempo ||= {};
    const last = player.tempo[id];
    const isInARow = last && this.time - last.at <= TEMPO.window;
    const count = isInARow ? Math.min(TEMPO.max, last.n + 1) : 1;
    player.tempo[id] = { n: count, at: this.time };
    return count;
  }

  // The Echo gems' second uses, when their time comes.
  tickEcho(player, dt) {
    for (let index = player.echoQ.length - 1; index >= 0; index--) {
      const echo = player.echoQ[index];
      echo.t -= dt;
      if (echo.t > 0) continue;
      player.echoQ.splice(index, 1);
      if (player.hp > 0 && player.skills?.[echo.s]) this.fireEcho(player, echo);
    }
  }

  // The same skill at the same enemy or spot, if it is still there.
  fireEcho(player, echo) {
    const aim = aimOf(echo.s);
    const options = { free: true };
    if (aim === 'self') {
      this.fire(player, echo.s, null, null, options);
    } else if (aim === 'ground') {
      if (echo.x != null) this.fire(player, echo.s, null, { x: echo.x, z: echo.z }, options);
    } else {
      const target = this.ents.get(echo.tid);
      if (this.canHurt(player, target)) this.fire(player, echo.s, target, null, options);
    }
  }
}

function isNthUse(player, id, nth) {
  player.gemN ||= {};
  player.gemN[id] = (player.gemN[id] || 0) + 1;
  return player.gemN[id] % nth === 0;
}

function queueEcho({ player, id, skill, gems, target, spot }) {
  if (skill.kind === 'leap' || skill.kind === 'vault' || Math.random() >= gems.echo) return;
  player.echoQ ||= [];
  player.echoQ.push({ t: ECHO_DELAY, s: id, tid: target?.id, x: spot?.x, z: spot?.z });
}

// Tempo on a skill with a cooldown: using any other skill shortens it.
function shortenCooldowns(player, usedId) {
  for (const [id, gems] of Object.entries(player.G || {})) {
    if (id === usedId || !gems.tempoCd || !ACTIVE[id]?.cd || !(player.cds[id] > 0)) continue;
    player.cds[id] = Math.max(0, player.cds[id] - gems.tempoCd);
  }
}
