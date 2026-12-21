// The buff bar at the top of the screen: an icon for each active buff; hovering one says what it gives and for how long.
// From me.buffs (the server's snapshot, sim.js): s, t left, d its full length, st what it gives, n stacks, from an
// ally's Beacon. One tile per buff, made when it starts and dropped when it ends; each snapshot only moves its clock
// and its text.
import { ACTIVE, STAT_LABEL } from '../../../shared/skills.js';
import { el, esc } from './dom.js';
import { GLYPHS, glyph, skillIcon } from './icons.js';
import { hideTip, placeTip, showTextTip } from './tips.js';
import { uiState } from './ui-state.js';

const ENDING_TIME = 3; // seconds left when a tile starts to blink

// buffs that aren't a skill's
const OTHER_BUFFS = {
  frenzy: {
    name: 'Frenzy',
    img: '/img/items/gem_frenzy.png',
    desc: 'A Frenzy gem: each hit of the skill stacks attack speed for a few seconds.',
  },
  ouro: { name: 'Ouroboros', icon: 'ring', desc: 'The serpent ring: your skills cost no mana while it lasts.' },
};

const buffBar = el('div');
const tiles = new Map(); // by the buff's name: { element, longest: the most seconds seen }
const hovered = { buff: null, event: null };

export function setUpBuffs() {
  buffBar.id = 'buffbar';
  document.body.appendChild(buffBar);
}

export function renderBuffs(list) {
  const buffs = Array.isArray(list) ? list : [];
  for (const buff of buffs) {
    if (!tiles.has(buff.s)) tiles.set(buff.s, makeTile(buff.s));
    updateTile(tiles.get(buff.s), buff);
  }
  for (const name of [...tiles.keys()]) {
    if (!buffs.some(buff => buff.s === name)) removeTile(name);
  }
}

function pictureHtml(name) {
  if (ACTIVE[name]) return skillIcon(name);
  const other = OTHER_BUFFS[name];
  return other?.img ? `<img src="${other.img}" alt="">` : glyph(GLYPHS[other?.icon] || GLYPHS.star);
}

function makeTile(name) {
  const element = el(
    'div',
    'bb2',
    `<div class="bb2-ic">${pictureHtml(
      name,
    )}</div><i class="bb2-sweep"></i><b class="bb2-n"></b><span class="bb2-t"></span>`,
  );
  element.addEventListener('pointerenter', event => {
    hovered.buff = name;
    hovered.event = event;
    const buff = uiState.me?.buffs?.find(other => other.s === name);
    if (buff) showTextTip(tipHtml(buff), event);
  });
  element.addEventListener('pointermove', event => {
    hovered.event = event;
    placeTip(event);
  });
  element.addEventListener('pointerleave', endHover);
  buffBar.appendChild(element);
  return { element, longest: 0 };
}

function endHover() {
  hovered.buff = null;
  hideTip();
}

function updateTile(tile, buff) {
  const { element } = tile;
  tile.longest = Math.max(tile.longest, buff.d || buff.t);
  const left = Math.max(0, buff.t);
  const share = tile.longest > 0 ? Math.min(1, left / tile.longest) : 1;
  element.style.setProperty('--left', (share * 360).toFixed(1) + 'deg');
  element.classList.toggle('ending', left < ENDING_TIME);
  element.querySelector('.bb2-t').textContent = left >= 10 ? Math.round(left) + 's' : left.toFixed(1) + 's';
  element.querySelector('.bb2-n').textContent = buff.n > 1 ? buff.n : '';
  // the tooltip's clock runs while it's open
  if (hovered.buff === buff.s) showTextTip(tipHtml(buff), hovered.event);
}

function removeTile(name) {
  tiles.get(name).element.remove();
  tiles.delete(name);
  if (hovered.buff === name) endHover();
}

function effectLines(buff) {
  const skill = ACTIVE[buff.s];
  const lines = Object.entries(buff.st || {})
    .filter(([, value]) => value)
    .map(([key, value]) => (STAT_LABEL[key] ? STAT_LABEL[key](value) : `${key} ${value > 0 ? '+' : ''}${value}`));
  if (skill?.leech) lines.push(`Hits heal you for ${Math.round(skill.leech * 100)}% of their damage`);
  if (skill?.ward) lines.push('A coat of ice over you');
  return lines;
}

function tipHtml(buff) {
  const source = ACTIVE[buff.s] || OTHER_BUFFS[buff.s];
  const left = Math.max(0, buff.t);
  const full = buff.d || tiles.get(buff.s)?.longest || left;
  const title = esc(source?.name || buff.s) + (buff.n > 1 ? ` ×${buff.n}` : '');
  const time = `${left.toFixed(1)} s left${full > left + 0.05 ? ` of ${full.toFixed(0)} s` : ''}`;
  const ally = buff.from ? " · from an ally's Beacon" : '';
  const effects = effectLines(buff).join('<br>');
  return `<div class="tskill"><div class="tn">${title}</div><div class="tr">${time}${ally}</div>
    ${effects ? `<div class="tsep"></div><div class="tb">${effects}</div>` : ''}${
    source?.desc ? `<div class="tsep"></div><div class="ta">${source.desc}</div>` : ''
  }</div>`;
}
