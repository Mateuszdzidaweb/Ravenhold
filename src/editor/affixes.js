// /editor/affixes (dev servers only, like the map editor): which affixes each item type can roll. A grid of affixes ×
// item types, read from and saved to shared/maps/affixes.json through /editor/api/affixes and /save-affixes. What each
// affix does, its range and how often it comes up stay in code (AFFIXES in shared/items.js).
import { AFFIXES, BASES, RARITY, AFFIX_TYPES, LEGENDARIES } from '../../shared/items.js';
import { itemIconUrl } from '../../shared/item-icons.js';

const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEYS = Object.keys(AFFIXES);

const SHORT = {
  sword1: '1H Sword',
  sword2: '2H Sword',
  hammer: 'Hammer',
  bow: 'Bow',
  crossbow: 'Crossbow',
  shield: 'Shield',
  helmet: 'Helmet',
  body: 'Body',
  gloves: 'Gloves',
  boots: 'Boots',
  legs: 'Legs',
  amulet: 'Necklace',
  ring: 'Ring',
  belt: 'Belt',
};

const ORDER = [
  'bow',
  'crossbow',
  'sword1',
  'sword2',
  'hammer',
  'shield',
  'helmet',
  'body',
  'gloves',
  'boots',
  'legs',
  'amulet',
  'ring',
  'belt',
];

const TYPES = [
  ...ORDER.filter(t => AFFIX_TYPES.includes(t)),
  ...AFFIX_TYPES.filter(affixType => !ORDER.includes(affixType)),
];

const sub = t => {
  if (BASES['a_' + t]) return 'plate + leather';
  if (BASES[t].cls === 'archer') return 'archer';
  return BASES[t].cls === 'warrior' ? 'warrior' : 'both classes';
};

// swords, hammer, shield: archer-only affixes never roll there
const warriorOnly = t => BASES[t].cls === 'warrior' && !BASES['a_' + t];

const GROUPS = [
  ['Life and defence', ['life', 'mana', 'armor', 'frostRes', 'fireRes', 'regen', 'manaRegen', 'block']],
  ['Offence', ['flatDmg', 'dmgPct', 'asPct', 'crit', 'critMulti', 'lifeOnHit', 'manaOnHit']],
  ['Status chances (any skill)', ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']],
  ['Movement and stamina', ['msPct', 'stamina', 'stRegen', 'stRegenPct']],
  ['Attributes', ['str', 'dex', 'int', 'allAttr']],
  ['Loot', ['mf', 'gf']],
  ['Potions', ['hpPots', 'mpPots']],
  ['Archer elements (archer-only)', KEYS.filter(key => AFFIXES[key].el)],
];

const grouped = new Set(GROUPS.flatMap(group => group[1]));
const rest = KEYS.filter(key => !grouped.has(key));
if (rest.length) GROUPS.push(['Other', rest]);

let saved = {};
let cur = {};
let note = '';
let busy = false;
const has = (P, t, k) => P[t]?.includes(k);
const changes = () => TYPES.reduce((n, t) => n + KEYS.filter(key => has(saved, t, key) !== has(cur, t, key)).length, 0);

function intro() {
  const cnt = r => {
    const [a, b] = RARITY[r].affixes;
    return a === b ? a : `${a}–${b}`;
  };
  $(
    '#intro',
  ).innerHTML = `Tick which affixes each item type can roll. Every item picks its affixes at random from its type's list, with no repeats:
    <b>Normal ${cnt(0)}</b>, <b>Rare ${cnt(1)}</b>, <b>Unique ${cnt(
    2,
  )}</b> (plus its name's bonus, if its type has that affix), <b>Legendary ${cnt(3)}</b>
    (a hand-made Legendary: its own 2 + 2 random). An item can never roll more than its list holds.
    Archer armour (leather) uses its plate type's list. Saving writes <b>shared/maps/affixes.json</b>; items found from then on use the new lists, items already found keep theirs.`;
}

function meta(k) {
  const affix = AFFIXES[k];
  const p = [
    `level 1: ${affix.r[0] === affix.r[1] ? affix.r[0] : affix.r[0] + '–' + affix.r[1]}${affix.pct ? '%' : ''}`,
  ];
  if (affix.g) p.push(`+${Math.round(affix.g * 1000) / 10}% per level`);
  if ((affix.w ?? 1) !== 1) p.push(`${affix.w < 1 ? 'rarer' : 'commoner'} (weight ${affix.w})`);
  return p.join(' · ');
}

function build() {
  const head = `<thead><tr><th class="aff">Affix</th>${TYPES.map(
    (type, index) => `<th data-col="${index}"><div class="ty">
    <img src="${itemIconUrl(
      type,
      9,
      1,
      BASES[type].cls === 'warrior' && !BASES['a_' + type] ? 'warrior' : 'archer',
    )}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'noimg'}))">
    <b>${SHORT[type] || esc(BASES[type].label)}</b><small>${sub(
      type,
    )}</small><span class="n" data-n="${type}"></span></div></th>`,
  ).join('')}</tr></thead>`;
  const rows = GROUPS.map(
    ([name, keys]) =>
      `<tr class="grp" data-grp="${esc(name)}"><th>${esc(name)}</th><td colspan="${TYPES.length}"></td></tr>` +
      keys
        .filter(key => AFFIXES[key])
        .map(key => {
          const affix = AFFIXES[key];
          const tags = affix.cls
            ? `<span class="tag ${affix.el ? 'el-' + affix.el : ''}">${affix.el || affix.cls}${
                affix.cls ? ' · archer only' : ''
              }</span>`
            : '';
          return `<tr data-k="${key}" data-txt="${esc(
            (affix.label('#') + ' ' + key + ' ' + (affix.el || '')).toLowerCase(),
          )}"><th><span class="lb">${esc(affix.label('#'))}</span>${tags}<span class="meta">${esc(
            meta(key),
          )}</span></th>${TYPES.map(
            (type, index) =>
              `<td class="c${
                affix.cls === 'archer' && warriorOnly(type) ? ' dead' : ''
              }" data-t="${type}" data-col="${index}" title="${esc(SHORT[type] || type)}: ${esc(
                affix.label('#'),
              )}"><span>✓</span></td>`,
          ).join('')}</tr>`;
        })
        .join(''),
  ).join('');
  $('#grid').innerHTML = head + '<tbody>' + rows + '</tbody>';
}

function paint() {
  for (const element of document.querySelectorAll('#grid td.c')) {
    const t = element.dataset.t;
    const k = element.parentElement.dataset.k;
    const a = has(saved, t, k);
    const b = has(cur, t, k);
    element.classList.toggle('on', a && b);
    element.classList.toggle('add', !a && b);
    element.classList.toggle('del', a && !b);
  }
  for (const element of document.querySelectorAll('[data-n]')) {
    const n = (cur[element.dataset.n] || []).filter(
      k => !(AFFIXES[k]?.cls === 'archer' && warriorOnly(element.dataset.n)),
    ).length;
    element.textContent = `${n} affix${n === 1 ? '' : 'es'}`;
    element.className = 'n' + (n === 0 ? ' zero' : n < RARITY[3].affixes[1] ? ' low' : '');
  }
  filter();
  notes();
  const n = changes();
  $('#save').disabled = busy || !n;
  $('#revert').disabled = busy || !n;
  if (!busy) status(n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'Saved', n ? 'dirty' : '');
}

function filter() {
  const q = $('#search').value.trim().toLowerCase();
  const only = $('#onlyChanged').checked;
  let grpRow = null;
  let any = false;
  const close = () => {
    if (grpRow) grpRow.classList.toggle('hide', !any);
  };
  for (const element of document.querySelectorAll('#grid tbody tr')) {
    if (element.classList.contains('grp')) {
      close();
      grpRow = element;
      any = false;
      continue;
    }
    const k = element.dataset.k;
    const changed = TYPES.some(type => has(saved, type, k) !== has(cur, type, k));
    const show = (!q || element.dataset.txt.includes(q)) && (!only || changed);
    element.classList.toggle('hide', !show);
    any ||= show;
  }
  close();
}

function notes() {
  const out = [];
  for (const type of TYPES) {
    const L = cur[type] || [];
    const name = SHORT[type] || BASES[type].label;
    const live = L.filter(k => !(AFFIXES[k]?.cls === 'archer' && warriorOnly(type)));
    if (!live.length) {
      out.push(['bad', `${name}: no affixes, so every ${name.toLowerCase()} drops with none, at any rarity.`]);
    } else if (live.length < RARITY[3].affixes[1]) {
      out.push([
        '',
        `${name}: ${live.length} affix${live.length === 1 ? '' : 'es'}, so ${
          live.length < RARITY[2].affixes[1] ? 'Uniques and ' : ''
        }Legendaries roll at most ${live.length}${live.length < RARITY[1].affixes[1] ? ' (Rares too)' : ''}.`,
      ]);
    }
    const dead = L.filter(k => AFFIXES[k]?.cls === 'archer' && warriorOnly(type));
    if (dead.length) {
      out.push([
        '',
        `${name}: ${dead.map(k => AFFIXES[k].label('#')).join(', ')} never roll${
          dead.length === 1 ? 's' : ''
        } (archer-only, and ${name.toLowerCase()}s are warrior items).`,
      ]);
    }
    for (const [id, legendary] of Object.entries(LEGENDARIES)) {
      if ((legendary.bases || [legendary.base]).includes(type)) {
        for (const key of Object.keys(legendary.fixed || {})) {
          if (!L.includes(key)) {
            out.push([
              '',
              `${name}: ${legendary.name} still has its fixed ${AFFIXES[key].label(
                '#',
              )} (hand-made Legendaries keep their own bonuses).`,
            ]);
          }
        }
      }
    }
  }
  $('#wcount').textContent = out.length ? `(${out.length})` : '';
  $('#warns').innerHTML = out.length
    ? out.map(([c, s]) => `<div class="${c}">${esc(s)}</div>`).join('')
    : '<div class="ok">Every item type has enough affixes for every rarity.</div>';
}

const status = (s, cls = '') => {
  const element = $('#status');
  element.textContent = s;
  element.className = cls;
};

const clone = P => Object.fromEntries(Object.entries(P).map(([t, l]) => [t, [...l]]));

async function load() {
  const response = await fetch('/editor/api/affixes');
  if (!response.ok) throw new Error('could not load the affix lists');
  const f = await response.json();
  note = f.note;
  saved = clone(f.pools);
  for (const type of TYPES) {
    saved[type] ||= [];
  }
  cur = clone(saved);
}

async function save() {
  if (busy || !changes()) return;
  busy = true;
  status('Saving…');
  paint();
  const pools = Object.fromEntries(TYPES.map(type => [type, KEYS.filter(key => has(cur, type, key))]));
  try {
    const response = await fetch('/editor/api/save-affixes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note, pools }),
    });
    const j = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error((j.errors || ['save failed']).join('; '));
    saved = clone(pools);
    busy = false;
    paint();
    status(`Saved (backup ${j.backup})`);
    // the dev server reloads this page when the file changes
    try {
      sessionStorage.setItem('affx-saved', j.backup);
    } catch {}
  } catch (error) {
    busy = false;
    paint();
    status(error.message, 'err');
  }
}

$('#grid').addEventListener('click', event => {
  const element = event.target.closest('td.c');
  if (!element || busy) return;
  const t = element.dataset.t;
  const k = element.parentElement.dataset.k;
  const L = cur[t];
  const i = L.indexOf(k);
  if (i >= 0) L.splice(i, 1);
  else L.push(k);
  paint();
});

// highlight the column under the pointer
let hc = null;

$('#grid').addEventListener('mouseover', event => {
  const c = event.target.closest('[data-col]')?.dataset.col ?? null;
  if (c === hc) return;
  hc = c;
  for (const element of document.querySelectorAll('#grid .hcol')) {
    element.classList.remove('hcol');
  }
  if (c != null) {
    for (const element of document.querySelectorAll(`#grid [data-col="${c}"]`)) {
      element.classList.add('hcol');
    }
  }
});

$('#grid').addEventListener('mouseleave', () => {
  hc = null;
  for (const element of document.querySelectorAll('#grid .hcol')) {
    element.classList.remove('hcol');
  }
});

$('#search').addEventListener('input', filter);
$('#onlyChanged').addEventListener('change', filter);
$('#save').addEventListener('click', save);

$('#revert').addEventListener('click', () => {
  cur = clone(saved);
  paint();
});

addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    save();
  }
});

addEventListener('beforeunload', event => {
  if (changes()) {
    event.preventDefault();
    event.returnValue = '';
  }
});

intro();
build();

load()
  .then(() => {
    paint();
    let b = null;
    try {
      b = sessionStorage.getItem('affx-saved');
      sessionStorage.removeItem('affx-saved');
    } catch {}
    if (b && !changes()) status(`Saved (backup ${b})`);
  })
  .catch(error => status(error.message, 'err'));
