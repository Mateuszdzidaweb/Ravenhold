// Life, mana, level and experience on the bottom bar, and the target beside it. The game calls these every frame; the
// page is touched only when something changed.
import { esc } from './dom.js';
import { bar } from './hotbar.js';
import { hud } from './hud.js';

const LOW_LIFE = 0.3; // share of life

let shownVitals = '';
let shownTarget = '';
let myLevel = 1;

const potions = { hp: { left: 0, total: 0 }, mp: { left: 0, total: 0 } };

// `hpRestoring` and `mpRestoring`: what a potion is still giving back. `maxMp` is 0 with Blood Magic.
export function setVitals(vitals) {
  if (!hud) return;
  const key = Object.values(vitals).join();
  if (key === shownVitals) return;
  shownVitals = key;
  const { hp, maxHp, mp, maxMp, level, xp, xpNeeded, hpRestoring, mpRestoring } = vitals;
  myLevel = level;
  const life = hud.querySelector('.hb-life');
  const mana = hud.querySelector('.hb-mana');
  showPotion(potions.hp, hpRestoring, life, bar.q);
  showPotion(potions.mp, mpRestoring, mana, bar.e);
  showResource(life, Math.max(0, (hp / maxHp) * 100), (hpRestoring / maxHp) * 100);
  showResource(mana, maxMp > 0 ? Math.max(0, (mp / maxMp) * 100) : 0, (mpRestoring / maxMp) * 100);
  life.querySelector('.v').textContent = `${Math.max(0, hp)} / ${maxHp}`;
  mana.querySelector('.v').textContent = `${mp} / ${maxMp}`;
  showExperience(level, xp, xpNeeded);
  hud.classList.toggle('low', hp / maxHp < LOW_LIFE);
}

// A potion at work: a lighter band on the bar flows towards the fill, the fill's edge glows, and the potion's button
// drains a small bar. The bar flashes when you drink. All CSS, switched on only while a potion works.
function showPotion(potion, left, resource, slot) {
  const justDrunk = left > potion.left + 0.5;
  if (justDrunk) {
    potion.total = left;
    resource.classList.remove('quaff');
    void resource.offsetWidth;
    resource.classList.add('quaff');
  }
  potion.left = left;
  resource.classList.toggle('restoring', left > 0);
  const share = potion.total > 0 ? Math.min(1, left / potion.total).toFixed(3) : 0;
  slot.querySelector('.restore').style.transform = `scaleX(${share})`;
}

// a bar's fill, and the band ahead of it for what a potion will still restore (both in percent)
function showResource(resource, filled, restoring) {
  const band = resource.querySelector('.pend');
  band.style.left = filled + '%';
  band.style.width = Math.min(100 - filled, restoring) + '%';
  resource.querySelector('.fill').style.width = filled + '%';
}

function showExperience(level, xp, xpNeeded) {
  const line = hud.querySelector('.hb-xp');
  line.querySelector('.lv').textContent = 'Level ' + level;
  line.querySelector('.fill').style.width = Math.min(100, (xp / xpNeeded) * 100) + '%';
  line.querySelector('.xt').textContent = `${xp.toLocaleString('en-US')} / ${xpNeeded.toLocaleString('en-US')} XP`;
}

// How a target's level compares with yours: grey far below (little experience), orange and red above; the same gaps as
// the experience rules (XP_GAP, shared/sim/party.js).
function levelClass(level) {
  if (level - myLevel > 5) return 'lv-skull';
  if (level - myLevel >= 3) return 'lv-hard';
  return myLevel - level > 5 ? 'lv-low' : '';
}

export function setTarget(target) {
  if (!hud) return;
  const key = target ? [target.name, target.lv, target.hp, target.mhp, myLevel].join() : '';
  if (key === shownTarget) return;
  shownTarget = key;
  hud.querySelector('.hb-target').innerHTML = target ? targetHtml(target) : '';
}

function targetHtml({ name, lv: level, hp, mhp: maxHp }) {
  const percent = Math.max(0, (hp / maxHp) * 100);
  return `<div class="n">${esc(name)} <small class="${levelClass(
    level,
  )}">· level ${level}</small></div><div class="hb-thp"><div style="width:${percent}%"></div><span>${Math.max(
    0,
    hp,
  )} / ${maxHp}</span></div>`;
}
