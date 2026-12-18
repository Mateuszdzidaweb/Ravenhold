import { beltCap, LEGENDARIES, SETS, SLOTS } from '../../shared/items.js';
import { ATTR, CLASSES, ELEMENTS } from '../../shared/skills.js';

const ELEMENT_ICON = { lightning: 'speed' };
const BONUS_ROWS = [
  ['ignDur', 'duration', 'Ignite duration', '%'],
  ['chillEff', 'frost', 'Chill effect', '%'],
  ['psnCap', 'poison', 'Poison stacks', ''],
  ['chains', 'speed', 'Lightning arcs', ''],
  ['statusDur', 'duration', 'Status duration', '%'],
];
const HIT_ROWS = [
  ['lifeOnHit', 'life', 'Life per hit'],
  ['manaOnHit', 'diamond', 'Mana per hit'],
  ['frzOnHit', 'frost', 'Chance to freeze'],
  ['ignOnHit', 'fire', 'Chance to ignite'],
  ['psnOnHit', 'poison', 'Chance to poison'],
  ['shockOnHit', 'speed', 'Chance to shock'],
];

function picture(path) {
  return `<img class="cs2-ic" src="${path}" alt="" draggable="false">`;
}

function symbol(name) {
  if (name === 'str') return picture('/models/items/icons/warrior/gloves_r0.png');
  if (name === 'armour') return picture('/models/items/icons/warrior/body_r0.png');
  if (name === 'belt') {
    return `<i class="cs2-pots">${picture('/img/potions/hp_1.webp')}${picture('/img/potions/mp_1.webp')}</i>`;
  }
  const paths = {
    dex: 'M3 21 17 7M6 18Q5 5 22 2Q20 18 6 18ZM11 13H17M14 10V6',
    int: 'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
    aim: 'M12 1V7M12 17V23M1 12H7M17 12H23M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M11 12H13',
  };
  if (paths[name]) {
    return `<svg class="cs2-ic" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"
      stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
  }
  return picture(`/img/stats/${name}.webp`);
}

function row(key, image, label, value) {
  return `<div class="cs2-r" data-st="${key}">${symbol(image)}<span>${label}</span><b>${value}</b></div>`;
}

function section(icon, title, content) {
  return `<section><h4>${symbol(icon)}${title}</h4>${content}</section>`;
}

function offence(stats, cls) {
  const rows = [
    row('aps', 'offence', 'Attacks / sec', stats.aps),
    row('as', 'speed', 'Attack speed', `+${stats.asBonus ?? 0}%`),
    row('crit', 'aim', 'Critical chance', `${stats.crit}%`),
    row('critMulti', 'star', 'Critical damage', `${stats.critMulti}%`),
    row('ms', 'stamina', 'Move speed', stats.ms),
  ];
  for (const [key, icon, label] of HIT_ROWS) {
    if (!stats[key]) continue;
    const isResource = key === 'lifeOnHit' || key === 'manaOnHit';
    rows.push(row(key, icon, label, isResource ? `+${stats[key]}` : `${stats[key]}%`));
  }
  return section(cls === 'archer' ? 'archer' : 'damage', 'Offence', rows.join(''));
}

function defence({ stats, equip }) {
  const resistance = element => {
    const effective = stats.res?.[element] || 0;
    const raw = stats.resRaw?.[element] || 0;
    return raw > effective ? `${effective}% <small>(${raw}%)</small>` : `${effective}%`;
  };
  const healing = beltCap(equip, 'hp_potion');
  const mana = beltCap(equip, 'mp_potion');
  return section('defence', 'Defence &amp; Utility', [
    row('block', 'defence', 'Block chance', `${stats.block}%`),
    row('res-frost', 'frost', 'Frost resistance', resistance('frost')),
    row('res-fire', 'fire', 'Fire resistance', resistance('fire')),
    row('mf', 'rarity', 'Item rarity', `+${stats.mf}%`),
    row('gf', 'gold', 'Gold found', `+${stats.gf}%`),
    row('belt', 'belt', 'Potion belt', `${healing} healing · ${mana} mana`),
  ].join(''));
}

function elements(stats) {
  const rows = [];
  const extras = [];
  for (const [key, element] of Object.entries(ELEMENTS)) {
    const image = ELEMENT_ICON[key] || key;
    rows.push(row('el-' + key, image, element.name, `+${stats.elDmg?.[key] || 0}%`));
    if (stats.elPen?.[key]) {
      extras.push(row('pen-' + key, image, element.name + ' penetration', stats.elPen[key] + '%'));
    }
    if (stats.elSkills?.[key]) {
      extras.push(row('skl-' + key, image, element.name + ' skills', '+' + stats.elSkills[key]));
    }
  }
  for (const [key, image, label, unit] of BONUS_ROWS) {
    if (stats[key]) extras.push(row(key, image, label, '+' + stats[key] + unit));
  }
  if (extras.length) rows.push('<hr>', ...extras);
  return section('diamond', 'Elemental Bonuses', rows.join(''));
}

function attributes(stats) {
  if (stats.str == null) return '';
  const rows = ['str', 'dex', 'int'].map(key => row('attr-' + key, key, ATTR[key].name, stats[key]));
  return section('attributes', 'Attributes', rows.join(''));
}

function specialItems(player, { art, esc }) {
  const items = [];
  for (const slot of SLOTS) {
    const item = player.equip?.[slot];
    const effect = LEGENDARIES[item?.leg];
    if (!effect) continue;
    items.push(`<div class="cs2-leg">
      <div class="cs2-pic">${art(item)}</div>
      <div class="cs2-lt"><b>${esc(effect.name)}</b><span>${esc(effect.desc)}</span></div>
      <button class="cs2-view" data-uid="${esc(item.uid)}">View item ›</button>
    </div>`);
  }
  for (const [id, count] of Object.entries(player.stats.sets || {})) {
    const set = SETS[id];
    if (!set) continue;
    const bonuses = Object.entries(set.text).map(([needed, text]) =>
      `<div class="cs2-sb${count >= +needed ? ' on' : ''}"><i>${needed}</i>${esc(text)}</div>`);
    items.push(`<div class="cs2-set">
      <div class="cs2-sh"><b style="color:${set.color}">${esc(set.name)}</b>
      <span>${count} / ${Object.keys(set.pieces).length} worn</span></div>${bonuses.join('')}</div>`);
  }
  return items.join('') || '<p class="cs2-none">Equip a Legendary or set piece to see its bonuses here.</p>';
}

function meter(key, label) {
  return `<div class="cs2-meter" data-st="${key}">${symbol(key)}<span>${label}</span>
    <i><u></u></i><b></b></div>`;
}

function updateMeter(panel, key, current, maximum) {
  const meter = panel.querySelector(`[data-st="${key}"]`);
  if (!meter) return;
  const label = `${current} / ${maximum}`;
  const value = meter.querySelector('b');
  if (value.textContent === label) return;
  value.textContent = label;
  const portion = maximum ? Math.min(1, Math.max(0, current / maximum)) : 0;
  meter.querySelector('u').style.transform = `scaleX(${portion})`;
}

export function updateVitals(panel, player) {
  const stats = player.stats;
  updateMeter(panel, 'life', player.hp ?? stats.maxHp, stats.maxHp);
  updateMeter(panel, 'stamina', Math.floor(player.st ?? stats.maxSt), stats.maxSt);
}

export function renderStats(panel, player, display) {
  const { stats, cls, level } = player;
  const name = display.name ? display.esc(display.name) + ' · ' : '';
  const markup = `
    <header class="cs2-head">
      ${display.crest}
      <div><h3>Character Stats</h3><small>${name}Level ${level} · ${CLASSES[cls].name}</small></div>
      <button class="cs2-x" aria-label="Close character stats">×</button>
    </header>
    <div class="cs2-body">
      ${meter('life', 'Life')}${meter('stamina', 'Stamina')}
      <div class="cs2-summary">
        ${row('armour', 'armour', 'Armour', stats.armor)}
        ${row('dmg', 'offence', 'Damage', stats.dmgMin + '–' + stats.dmgMax)}
      </div>
      <div class="cs2-grid">
        ${offence(stats, cls)}${defence(player)}${attributes(stats)}${elements(stats)}
      </div>
      ${section('star', 'Set &amp; Legendary', specialItems(player, display))}
      <div class="cs2-foot">ⓘ　 Hover over a stat for details</div>
    </div>`;
  if (panel._h !== markup) {
    panel._h = markup;
    panel.innerHTML = markup;
  }
  updateVitals(panel, player);
}
