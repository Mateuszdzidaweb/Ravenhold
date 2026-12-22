// Your life, mana and experience, your target, how long until you wake after dying, and how many are online.
import { setTarget, targetView } from '../game/input/selection.js';
import { onlineLabel } from '../game/server/channels.js';

const USUAL_MANA = 100; // until the server says
const XP_PER_LEVEL = 100; // the same

let game; // src/main.js's shared state

const byId = id => document.getElementById(id);

export function initStatusDisplay(sharedState) {
  game = sharedState;
}

// Every frame, once you are in the world.
export function updateStatusDisplay() {
  const vitals = readVitals();
  showVitals(vitals);
  game.ui.tickBar();
  game.ui.setVitals(vitals);
  showTarget();
  showDeath();
  byId('online').textContent = onlineLabel();
}

function readVitals() {
  const { me, ui } = game;
  const hasNoMana = me.mmp === 0; // Blood Magic: skills cost life
  const maxMp = me.mmp || USUAL_MANA;
  return {
    hp: me.hp,
    maxHp: me.mhp,
    mp: hasNoMana ? 0 : me.mp ?? maxMp,
    maxMp,
    level: me.lv,
    xp: me.xp,
    xpNeeded: me.xpn || me.lv * XP_PER_LEVEL,
    hpRestoring: ui.state.me?.hpp || 0,
    mpRestoring: ui.state.me?.mpp || 0,
  };
}

// The globes and the bar of the themes without src/ui/game-ui/vitals.js.
function showVitals({ hp, maxHp, mp, maxMp, level, xp, xpNeeded }) {
  byId('hpfill').style.height = fillPercent(hp, maxHp);
  byId('hptxt').textContent = `${Math.max(0, hp)} / ${maxHp}`;
  byId('mpfill').style.height = fillPercent(mp, maxMp);
  byId('mptxt').textContent = `${mp} / ${maxMp}`;
  byId('lvl').textContent = level;
  byId('xpfill').style.width = `${(xp / xpNeeded) * 100}%`;
  byId('xptxt').textContent = `${xp} / ${xpNeeded} xp`;
}

function fillPercent(amount, max) {
  return `${(Math.max(0, amount / max) * 100).toFixed(1)}%`;
}

function showTarget() {
  const target = targetView()?.d;
  const isAlive = Boolean(target) && target.hp > 0;
  if (target && !isAlive) setTarget(null);
  const name = target ? game.dname(target) : '';
  game.ui.setTarget(isAlive ? { name, lv: target.lv, hp: target.hp, mhp: target.mhp } : null);
  byId('targetbox').innerHTML = target
    ? `${game.esc(name)} · level ${target.lv}<br>${target.hp} / ${target.mhp}`
    : '';
}

function showDeath() {
  const { hp, dt: timeToWake } = game.me;
  byId('death').style.display = hp <= 0 ? 'flex' : 'none';
  byId('deathT').textContent = Math.max(0, Math.ceil(timeToWake));
}
